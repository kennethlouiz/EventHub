<?php

namespace App\Http\Controllers\Organization;

use App\Events\CompetitionUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreSportTeamRequest;
use App\Http\Requests\Organization\UpdateSportTeamRequest;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\Student;
use App\Services\CompetitionRosterAttendanceService;
use App\Support\CspcIntramuralsRules;
use App\Support\DeclaredTeamRosterService;
use App\Support\Departments;
use App\Support\OrganizationContext;
use App\Support\SportFixtureGenerator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class SportTeamController extends Controller
{
    public function store(StoreSportTeamRequest $request, Event $event, SportEvent $sportEvent): RedirectResponse
    {
        $this->authorizeSport($request, $event, $sportEvent);

        if ($sportEvent->isDisciplineLocked(SportEvent::disciplineOfTeamName((string) $request->input('name')))) {
            return $this->rosterLockedResponse();
        }

        $validated = $request->validated();
        $attributes = $this->participantAttributes($event, $sportEvent, $validated);

        $logoPath = null;
        if ($request->hasFile('logo')) {
            $logoPath = $request->file('logo')->store('team-logos', 'public');
        }

        $competitionTeamId = $validated['competition_team_id'] ?? null;
        if (! $competitionTeamId && $sportEvent->format !== 'individual') {
            $compTeam = $event->competitionTeams()->where('name', $attributes['name'])->first();
            if ($compTeam) {
                $competitionTeamId = $compTeam->id;
            }
        }

        $team = $sportEvent->teams()->create([
            ...$attributes,
            'competition_team_id' => $competitionTeamId,
            'logo_path' => $logoPath,
            'seed' => null,
        ]);

        $this->syncTeamMembers($team, $sportEvent, $validated, $attributes);

        app(OrganizationContext::class)->stamp($team);

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', $sportEvent->format === 'individual'
            ? 'Individual added.'
            : 'Team added.');
    }

    public function update(
        UpdateSportTeamRequest $request,
        Event $event,
        SportEvent $sportEvent,
        SportTeam $team,
    ): RedirectResponse {
        $this->authorizeSport($request, $event, $sportEvent);
        $this->ensureTeamBelongsToSport($sportEvent, $team);

        if (
            $sportEvent->isDisciplineLocked(SportEvent::disciplineOfTeamName($team->name))
            || $sportEvent->isDisciplineLocked(SportEvent::disciplineOfTeamName((string) $request->input('name')))
        ) {
            return $this->rosterLockedResponse();
        }

        $validated = $request->validated();

        $logoPath = $team->logo_path;
        if ($request->boolean('remove_logo')) {
            $logoPath = null;
        } elseif ($request->hasFile('logo')) {
            $logoPath = $request->file('logo')->store('team-logos', 'public');
        }

        $attributes = $this->participantAttributes($event, $sportEvent, $validated);

        $competitionTeamId = array_key_exists('competition_team_id', $validated)
            ? $validated['competition_team_id']
            : $team->competition_team_id;

        $team->update([
            ...$attributes,
            'competition_team_id' => $competitionTeamId,
            'logo_path' => $logoPath,
        ]);

        $this->syncTeamMembers($team, $sportEvent, $validated, $attributes);

        app(OrganizationContext::class)->stamp($team);

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', $sportEvent->format === 'individual'
            ? 'Individual updated.'
            : 'Team updated.');
    }

    public function destroy(Request $request, Event $event, SportEvent $sportEvent, SportTeam $team): RedirectResponse
    {
        $this->authorizeSport($request, $event, $sportEvent);
        $this->ensureTeamBelongsToSport($sportEvent, $team);

        if ($sportEvent->isDisciplineLocked(SportEvent::disciplineOfTeamName($team->name))) {
            return $this->rosterLockedResponse();
        }

        // Block team deletion if matches exist to prevent corrupting bracket match history
        $hasMatches = $sportEvent->matches()
            ->where(function ($query) use ($team) {
                $query->where('home_team_id', $team->id)
                    ->orWhere('away_team_id', $team->id);
            })
            ->exists();

        if ($hasMatches) {
            return back()->with('toast_error', 'Cannot delete '.($sportEvent->format === 'individual' ? 'an individual' : 'a team').' with active or completed tournament matches. Use Withdraw / Disqualify instead.');
        }

        $studentIds = $team->memberships()
            ->whereNotNull('student_id')
            ->pluck('student_id')
            ->map(fn ($id): int => (int) $id)
            ->all();

        $team->delete();
        app(CompetitionRosterAttendanceService::class)
            ->revokeIfNoLongerRostered($event, $studentIds);

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', $sportEvent->format === 'individual'
            ? 'Individual removed.'
            : 'Team removed.');
    }

    public function withdraw(Request $request, Event $event, SportEvent $sportEvent, SportTeam $team): RedirectResponse
    {
        $this->authorizeSport($request, $event, $sportEvent);
        $this->ensureTeamBelongsToSport($sportEvent, $team);

        DB::transaction(function () use ($sportEvent, $team): void {
            $sport = SportEvent::query()->lockForUpdate()->findOrFail($sportEvent->id);

            $team->update([
                'qualification_status' => SportTeam::QUALIFICATION_DISQUALIFIED,
            ]);

            $pendingMatches = $sport->matches()
                ->where(function ($query) use ($team) {
                    $query->where('home_team_id', $team->id)
                        ->orWhere('away_team_id', $team->id);
                })
                ->whereIn('status', [SportMatch::STATUS_SCHEDULED, SportMatch::STATUS_IN_PROGRESS])
                ->lockForUpdate()
                ->get();

            foreach ($pendingMatches as $match) {
                $opponentId = $match->home_team_id === $team->id ? $match->away_team_id : $match->home_team_id;

                if ($opponentId === null) {
                    continue;
                }

                $match->update([
                    'status' => SportMatch::STATUS_COMPLETED,
                    'result_type' => SportMatch::RESULT_FORFEIT,
                    'awarded_winner_team_id' => $opponentId,
                    'home_score' => null,
                    'away_score' => null,
                ]);

                app(SportFixtureGenerator::class)->advanceWinner($match);
            }
        });

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', $sportEvent->format === 'individual'
            ? 'Individual marked as withdrawn.'
            : 'Team marked as withdrawn.');
    }

    private function rosterLockedResponse(): RedirectResponse
    {
        return back()->with('toast_error', 'This category\'s roster is locked. Unlock it before adding, editing or removing participants.');
    }

    private function authorizeSport(Request $request, Event $event, SportEvent $sportEvent): void
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);

        if ($sportEvent->event_id !== $event->id) {
            abort(404);
        }

        abort_if($sportEvent->isSwiss(), 403, 'Use the Campus Swiss Players view.');
        $event->abortIfConcluded();
    }

    private function ensureTeamBelongsToSport(SportEvent $sportEvent, SportTeam $team): void
    {
        if ($team->sport_event_id !== $sportEvent->id) {
            abort(404);
        }
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array{name: string, department: string|null}
     */
    private function participantAttributes(Event $event, SportEvent $sportEvent, array $validated): array
    {
        $eligibleDepartments = $event->allowed_departments ?: Departments::CODES;
        $singleDepartment = count($eligibleDepartments) === 1 ? $eligibleDepartments[0] : null;

        if ($sportEvent->format === 'individual') {
            $studentId = ! empty($validated['student_id']) ? (int) $validated['student_id'] : null;

            if ($studentId) {
                /** @var Student $student */
                $student = Student::query()->findOrFail($studentId);

                return [
                    'name' => trim((string) ($validated['name'] ?? '')) ?: $student->name,
                    'department' => $validated['department']
                        ?? Departments::resolveCode($student->department)
                        ?? $singleDepartment,
                ];
            }

            return [
                'name' => trim((string) $validated['name']),
                'department' => $singleDepartment ?? ($validated['department'] ?? null),
            ];
        }

        return [
            'name' => trim($validated['name']),
            'department' => $singleDepartment ?? ($validated['department'] ?? null),
        ];
    }

    /**
     * @param  array<string, mixed>  $validated
     * @param  array{name: string, department: string|null}  $attributes
     */
    private function syncTeamMembers(SportTeam $team, SportEvent $sportEvent, array $validated, array $attributes): void
    {
        $previousStudentIds = $team->memberships()
            ->whereNotNull('student_id')
            ->pluck('student_id')
            ->map(fn ($id): int => (int) $id)
            ->all();
        $previousLineup = $team->memberships()->get();

        $team->memberships()->delete();

        if ($sportEvent->format === 'individual') {
            $studentId = ! empty($validated['student_id']) ? (int) $validated['student_id'] : null;
            if ($studentId) {
                $team->memberships()->create([
                    'student_id' => $studentId,
                    'name' => null,
                ]);
            } elseif (! empty($attributes['name'])) {
                $rawName = $attributes['name'];
                $cleanMemberName = preg_replace('/\s*\([^)]+\)$/', '', $rawName);
                $team->memberships()->create([
                    'student_id' => null,
                    'name' => $cleanMemberName ?: $rawName,
                ]);
            } else {
                $team->memberships()->create([
                    'student_id' => null,
                    'name' => 'TBD',
                ]);
            }
        } else {
            $playerLineup = is_array($validated['player_lineup'] ?? null)
                ? $validated['player_lineup']
                : [];

            if ($playerLineup !== []) {
                foreach ($playerLineup as $slot) {
                    if (! is_array($slot)) {
                        continue;
                    }

                    $slotStudentId = ! empty($slot['student_id']) ? (int) $slot['student_id'] : null;
                    $slotName = trim((string) ($slot['name'] ?? ''));
                    $slotRole = is_string($slot['lineup_role'] ?? null) && $slot['lineup_role'] !== ''
                        ? $slot['lineup_role']
                        : null;

                    if ($slotStudentId !== null) {
                        $team->memberships()->create([
                            'student_id' => $slotStudentId,
                            'name' => null,
                            'lineup_role' => $slotRole,
                        ]);
                    } elseif ($slotName !== '' && strtoupper($slotName) !== 'TBD') {
                        $team->memberships()->create([
                            'student_id' => null,
                            'name' => $slotName,
                            'lineup_role' => $slotRole,
                        ]);
                    } elseif ($slotRole !== null && CspcIntramuralsRules::isChessTeamEvent($sportEvent->sport_type, $sportEvent->format)) {
                        $team->memberships()->create([
                            'student_id' => null,
                            'name' => 'TBD',
                            'lineup_role' => $slotRole,
                        ]);
                    }
                }
            } else {
                $studentIds = (array) ($validated['student_ids'] ?? []);
                $playerNames = (array) ($validated['player_names'] ?? []);

                foreach ($studentIds as $studentId) {
                    if ($studentId) {
                        $team->memberships()->create([
                            'student_id' => (int) $studentId,
                            'name' => null,
                        ]);
                    }
                }

                foreach ($playerNames as $playerName) {
                    $trimmed = trim((string) $playerName);
                    if ($trimmed !== '' && strtoupper($trimmed) !== 'TBD') {
                        $team->memberships()->create([
                            'student_id' => null,
                            'name' => $trimmed,
                        ]);
                    }
                }
            }

            $isSdsTie = CspcIntramuralsRules::isSdsTeamTie($sportEvent->sport_type);
            $isChessTeam = CspcIntramuralsRules::isChessTeamEvent($sportEvent->sport_type, $sportEvent->format);

            if ($isSdsTie) {
                DeclaredTeamRosterService::assignBadmintonLineup($team, $previousLineup);
            } elseif ($isChessTeam) {
                DeclaredTeamRosterService::assignChessBoardLineup($team, $previousLineup);
            }

            // In team competitions, ensure the roster maintains minimum slots using TBD placeholders
            $event = $sportEvent->event ?? Event::find($sportEvent->event_id);
            if (
                ! $isSdsTie
                && ! $isChessTeam
                && $event
                && ($event->competitionTeams()->exists() || $event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025)
            ) {
                $limits = CspcIntramuralsRules::getSportParticipantLimits($sportEvent->sport_type);
                $minPlayers = max(1, (int) ($limits['min_players'] ?? 5));
                $currentCount = $team->memberships()->count();
                if ($currentCount < $minPlayers) {
                    $needed = $minPlayers - $currentCount;
                    for ($i = 0; $i < $needed; $i++) {
                        $team->memberships()->create([
                            'student_id' => null,
                            'name' => 'TBD',
                        ]);
                    }
                }
            }
        }

        $currentStudentIds = $team->memberships()
            ->whereNotNull('student_id')
            ->pluck('student_id')
            ->map(fn ($id): int => (int) $id)
            ->all();
        $attendance = app(CompetitionRosterAttendanceService::class);
        $event = $sportEvent->event()->firstOrFail();

        $attendance->markPresent(
            $event,
            array_values(array_diff($currentStudentIds, $previousStudentIds)),
        );
        $attendance->revokeIfNoLongerRostered(
            $event,
            array_values(array_diff($previousStudentIds, $currentStudentIds)),
        );
    }
}
