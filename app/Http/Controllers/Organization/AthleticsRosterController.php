<?php

namespace App\Http\Controllers\Organization;

use App\Events\CompetitionUpdated;
use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\SportTeamMember;
use App\Support\AthleticsResultNormalizer;
use App\Support\AthleticsStandingsCalculator;
use App\Support\CspcIntramuralsRules;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AthleticsRosterController extends Controller
{
    /**
     * Freeze the participating roster of one category (or every category that has athletes) before its games start.
     */
    public function lock(Request $request, Event $event, SportEvent $sportEvent): RedirectResponse
    {
        $this->authorizeRosterLock($event, $sportEvent);

        $validated = $request->validate([
            'discipline' => ['nullable', 'string', Rule::in(CspcIntramuralsRules::divisionsForSport($sportEvent->sport_type))],
        ]);
        $discipline = $validated['discipline'] ?? null;

        $entries = $this->entriesByDiscipline($sportEvent);
        $locked = $sportEvent->lockedDisciplineTimes();
        $now = now()->toIso8601String();

        if ($discipline !== null) {
            if (isset($locked[$discipline])) {
                return back()->with('toast_success', "{$discipline} is already locked.");
            }

            $this->assertCanLock($discipline, $entries[$discipline] ?? []);
            $locked[$discipline] = $now;
            $message = CspcIntramuralsRules::isCombatWeightSport($sportEvent->sport_type)
                ? "{$discipline} roster locked. You can now generate its bracket."
                : "{$discipline} roster locked. You can now record its results.";
        } else {
            $newlyLocked = [];
            $problems = [];

            foreach ($entries as $name => $teams) {
                if (isset($locked[$name]) || ! $this->hasParticipants($name, $teams)) {
                    continue;
                }

                try {
                    $this->assertCanLock($name, $teams);
                    $newlyLocked[] = $name;
                } catch (ValidationException $exception) {
                    $problems[] = $exception->errors()['roster'][0];
                }
            }

            if ($problems !== []) {
                throw ValidationException::withMessages(['roster' => implode(' ', $problems)]);
            }

            if ($newlyLocked === []) {
                throw ValidationException::withMessages([
                    'roster' => 'No category has athletes waiting to be locked.',
                ]);
            }

            foreach ($newlyLocked as $name) {
                $locked[$name] = $now;
            }
            $message = count($newlyLocked).' categories locked.';
        }

        $sportEvent->update(['locked_disciplines' => $locked]);
        app(OrganizationContext::class)->stamp($event);
        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', $message);
    }

    /**
     * Reopen one category, only while it has no recorded results.
     */
    public function unlock(Request $request, Event $event, SportEvent $sportEvent): RedirectResponse
    {
        $this->authorizeRosterLock($event, $sportEvent);

        $validated = $request->validate([
            'discipline' => ['required', 'string', Rule::in(CspcIntramuralsRules::divisionsForSport($sportEvent->sport_type))],
        ]);
        $discipline = $validated['discipline'];

        $isWeightClass = CspcIntramuralsRules::isCombatWeightSport($sportEvent->sport_type);
        $hasProgress = $isWeightClass
            ? $this->weightClassHasProgress($sportEvent, $discipline)
            : $sportEvent->athleticsResults()->where('discipline', $discipline)->exists();

        if ($hasProgress) {
            throw ValidationException::withMessages([
                'roster' => $isWeightClass
                    ? "{$discipline} already has scored matches, so its roster can no longer be unlocked."
                    : "{$discipline} already has recorded results, so its roster can no longer be unlocked.",
            ]);
        }

        if ($isWeightClass) {
            $this->weightClassMatches($sportEvent, $discipline)->each->delete();
        }

        $locked = $sportEvent->lockedDisciplineTimes();
        unset($locked[$discipline]);

        $sportEvent->update(['locked_disciplines' => $locked === [] ? null : $locked]);
        app(OrganizationContext::class)->stamp($event);
        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', "{$discipline} roster unlocked.");
    }

    private function authorizeRosterLock(Event $event, SportEvent $sportEvent): void
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);

        if ($sportEvent->event_id !== $event->id) {
            abort(404);
        }

        $event->abortIfConcluded();

        if (
            $event->competition_ruleset !== Event::RULESET_CSPC_INTRAMURALS_2025
            || ! CspcIntramuralsRules::usesRosterLock($sportEvent->sport_type)
        ) {
            abort(404);
        }
    }

    /**
     * Non-withdrawn entry teams grouped by their category.
     *
     * @return array<string, list<SportTeam>>
     */
    private function entriesByDiscipline(SportEvent $sportEvent): array
    {
        $entries = [];

        $sportEvent->teams()
            ->where('qualification_status', '!=', SportTeam::QUALIFICATION_DISQUALIFIED)
            ->with('memberships.student')
            ->get()
            ->each(function (SportTeam $team) use (&$entries): void {
                $discipline = SportEvent::disciplineOfTeamName($team->name);
                if ($discipline !== null) {
                    $entries[$discipline][] = $team;
                }
            });

        return $entries;
    }

    /**
     * @param  list<SportTeam>  $teams
     */
    private function hasParticipants(string $discipline, array $teams): bool
    {
        if (CspcIntramuralsRules::isRelayDiscipline($discipline)) {
            return $teams !== [];
        }

        return $this->namedAthleteCount($teams) > 0;
    }

    /**
     * @param  list<SportTeam>  $teams
     */
    private function assertCanLock(string $discipline, array $teams): void
    {
        if (! $this->hasParticipants($discipline, $teams)) {
            throw ValidationException::withMessages([
                'roster' => CspcIntramuralsRules::isRelayDiscipline($discipline)
                    ? "Add at least one relay team to {$discipline} before locking it."
                    : "Add at least one named athlete to {$discipline} before locking it.",
            ]);
        }

        if (CspcIntramuralsRules::isRelayDiscipline($discipline)) {
            return;
        }

        if ($this->isWeightClass($discipline)) {
            $this->assertOneEntryPerDepartment($discipline, $teams);

            return;
        }

        $max = AthleticsResultNormalizer::MAX_ATHLETES_PER_DEPARTMENT_PER_EVENT;
        $perDepartment = [];
        foreach ($teams as $team) {
            $department = AthleticsStandingsCalculator::departmentKey($team);
            $perDepartment[$department] = ($perDepartment[$department] ?? 0) + $this->namedAthleteCount([$team]);
        }

        $errors = [];
        foreach ($perDepartment as $department => $count) {
            if ($count > $max) {
                $errors[] = "{$department} has {$count} athletes in {$discipline}; the limit is {$max}.";
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages(['roster' => implode(' ', $errors)]);
        }
    }

    private function isWeightClass(string $category): bool
    {
        return in_array($category, CspcIntramuralsRules::allWeightDivisions(), true);
    }

    /**
     * Combat sports allow a single named entry per department in each weight class.
     *
     * @param  list<SportTeam>  $teams
     */
    private function assertOneEntryPerDepartment(string $weightClass, array $teams): void
    {
        $max = CspcIntramuralsRules::MAX_COMBAT_ENTRIES_PER_DEPARTMENT_PER_WEIGHT_CLASS;
        $perDepartment = [];
        foreach ($teams as $team) {
            if ($this->namedAthleteCount([$team]) === 0) {
                continue;
            }

            $department = AthleticsStandingsCalculator::departmentKey($team);
            $perDepartment[$department] = ($perDepartment[$department] ?? 0) + 1;
        }

        $errors = [];
        foreach ($perDepartment as $department => $count) {
            if ($count > $max) {
                $errors[] = "{$department} has {$count} entries in {$weightClass}; the limit is {$max}.";
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages(['roster' => implode(' ', $errors)]);
        }
    }

    /**
     * Whether a generated weight-class bracket already has fought matches that unlocking would discard.
     */
    private function weightClassHasProgress(SportEvent $sportEvent, string $weightClass): bool
    {
        return $this->weightClassMatches($sportEvent, $weightClass)->contains(function (SportMatch $match): bool {
            $isGeneratedBye = $match->status === SportMatch::STATUS_COMPLETED
                && $match->result_type === SportMatch::RESULT_BYE
                && $match->home_score === null
                && $match->away_score === null;

            return ! $isGeneratedBye
                && ($match->status !== SportMatch::STATUS_SCHEDULED
                    || $match->home_score !== null
                    || $match->away_score !== null);
        });
    }

    /**
     * @return Collection<int, SportMatch>
     */
    private function weightClassMatches(SportEvent $sportEvent, string $weightClass): Collection
    {
        return $sportEvent->matches()->get()->filter(
            fn (SportMatch $match): bool => ($match->score_details['division'] ?? null) === $weightClass
                || str_starts_with((string) $match->bracket_key, "{$weightClass}-"),
        );
    }

    /**
     * @param  list<SportTeam>  $teams
     */
    private function namedAthleteCount(array $teams): int
    {
        $count = 0;
        foreach ($teams as $team) {
            $count += $team->memberships->filter(
                fn (SportTeamMember $member): bool => $this->isNamed($member),
            )->count();
        }

        return $count;
    }

    private function isNamed(SportTeamMember $member): bool
    {
        $name = trim((string) ($member->name ?: $member->student?->name));

        return $name !== '' && strtoupper($name) !== 'TBD';
    }
}
