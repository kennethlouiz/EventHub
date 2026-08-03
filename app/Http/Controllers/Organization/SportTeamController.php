<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreSportTeamRequest;
use App\Http\Requests\Organization\UpdateSportTeamRequest;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportTeam;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class SportTeamController extends Controller
{
    public function store(StoreSportTeamRequest $request, Event $event, SportEvent $sportEvent): RedirectResponse
    {
        $this->authorizeSport($request, $event, $sportEvent);

        $validated = $request->validated();
        $team = $sportEvent->teams()->create([
            'name' => $validated['name'],
            'department' => $validated['department'] ?? null,
            'seed' => $validated['seed'] ?? null,
        ]);

        if (array_key_exists('member_ids', $validated)) {
            $team->students()->sync($validated['member_ids'] ?? []);
        }

        return back()->with('toast_success', 'Team added.');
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
        $team->update([
            'name' => $validated['name'],
            'department' => $validated['department'] ?? null,
            'seed' => $validated['seed'] ?? null,
        ]);

        if (array_key_exists('member_ids', $validated)) {
            $team->students()->sync($validated['member_ids'] ?? []);
        }

        return back()->with('toast_success', 'Team updated.');
    }

    public function destroy(Request $request, Event $event, SportEvent $sportEvent, SportTeam $team): RedirectResponse
    {
        $this->authorizeSport($request, $event, $sportEvent);
        $this->ensureTeamBelongsToSport($sportEvent, $team);
        $team->delete();

        return back()->with('toast_success', 'Team removed.');
    }

    private function authorizeSport(Request $request, Event $event, SportEvent $sportEvent): void
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');
        Gate::forUser($organization)->authorize('update', $event);

        if ($sportEvent->event_id !== $event->id) {
            abort(404);
        }
    }

    private function ensureTeamBelongsToSport(SportEvent $sportEvent, SportTeam $team): void
    {
        if ($team->sport_event_id !== $sportEvent->id) {
            abort(404);
        }
    }
}
