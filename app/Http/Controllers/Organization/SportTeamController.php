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
        $team = $sportEvent->teams()->create([
            ...$attributes,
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
        $team->update($this->participantAttributes($event, $sportEvent, $validated));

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
        $team->delete();

        return back()->with('toast_success', $sportEvent->format === 'individual'
            ? 'Individual removed.'
            : 'Team removed.');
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
