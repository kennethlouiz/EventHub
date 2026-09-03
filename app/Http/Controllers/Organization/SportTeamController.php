<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreSportTeamRequest;
use App\Http\Requests\Organization\UpdateSportTeamRequest;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportTeam;
use App\Models\Student;
use App\Support\Departments;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class SportTeamController extends Controller
{
    public function store(StoreSportTeamRequest $request, Event $event, SportEvent $sportEvent): RedirectResponse
    {
        $this->authorizeSport($request, $event, $sportEvent);

        $validated = $request->validated();
        $attributes = $this->participantAttributes($event, $sportEvent, $validated);

        $logoPath = null;
        if ($request->hasFile('logo')) {
            $logoPath = $request->file('logo')->store('team-logos', 'public');
        }

        $team = $sportEvent->teams()->create([
            ...$attributes,
            'logo_path' => $logoPath,
            'seed' => null,
        ]);

        if ($sportEvent->format === 'individual') {
            $team->students()->sync([$validated['student_id']]);
        } else {
            $team->students()->sync($validated['student_ids'] ?? []);
        }

        app(OrganizationContext::class)->stamp($team);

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

        $validated = $request->validated();

        $logoPath = $team->logo_path;
        if ($request->boolean('remove_logo')) {
            $logoPath = null;
        } elseif ($request->hasFile('logo')) {
            $logoPath = $request->file('logo')->store('team-logos', 'public');
        }

        $team->update([
            ...$this->participantAttributes($event, $sportEvent, $validated),
            'logo_path' => $logoPath,
        ]);

        if ($sportEvent->format === 'individual') {
            $team->students()->sync([$validated['student_id']]);
        } else {
            $team->students()->sync($validated['student_ids'] ?? []);
        }

        app(OrganizationContext::class)->stamp($team);

        return back()->with('toast_success', $sportEvent->format === 'individual'
            ? 'Individual updated.'
            : 'Team updated.');
    }

    public function destroy(Request $request, Event $event, SportEvent $sportEvent, SportTeam $team): RedirectResponse
    {
        $this->authorizeSport($request, $event, $sportEvent);
        $this->ensureTeamBelongsToSport($sportEvent, $team);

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

        $team->delete();

        return back()->with('toast_success', $sportEvent->format === 'individual'
            ? 'Individual removed.'
            : 'Team removed.');
    }

    public function withdraw(Request $request, Event $event, SportEvent $sportEvent, SportTeam $team): RedirectResponse
    {
        $this->authorizeSport($request, $event, $sportEvent);
        $this->ensureTeamBelongsToSport($sportEvent, $team);

        $team->update([
            'qualification_state' => 'disqualified',
        ]);

        $pendingMatches = $sportEvent->matches()
            ->where(function ($query) use ($team) {
                $query->where('home_team_id', $team->id)
                    ->orWhere('away_team_id', $team->id);
            })
            ->whereIn('status', ['scheduled', 'in_progress'])
            ->get();

        foreach ($pendingMatches as $match) {
            $opponentId = $match->home_team_id === $team->id ? $match->away_team_id : $match->home_team_id;

            $match->update([
                'status' => 'completed',
                'result_type' => 'forfeit',
                'winner_team_id' => $opponentId,
                'home_score' => $match->home_team_id === $team->id ? 0 : 1,
                'away_score' => $match->away_team_id === $team->id ? 0 : 1,
            ]);
        }

        return back()->with('toast_success', $sportEvent->format === 'individual'
            ? 'Individual marked as withdrawn.'
            : 'Team marked as withdrawn.');
    }

    private function authorizeSport(Request $request, Event $event, SportEvent $sportEvent): void
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);

        if ($sportEvent->event_id !== $event->id) {
            abort(404);
        }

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
        if ($sportEvent->format === 'individual') {
            /** @var Student $student */
            $student = Student::query()->findOrFail($validated['student_id']);

            return [
                'name' => $student->name,
                'department' => Departments::resolveCode($student->department),
            ];
        }

        $eligibleDepartments = $event->allowed_departments ?: Departments::CODES;

        return [
            'name' => trim($validated['name']),
            'department' => count($eligibleDepartments) === 1
                ? $eligibleDepartments[0]
                : ($validated['department'] ?? null),
        ];
    }
}
