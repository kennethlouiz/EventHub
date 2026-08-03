<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreSportMatchRequest;
use App\Http\Requests\Organization\UpdateSportMatchRequest;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Support\SportFixtureGenerator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class SportMatchController extends Controller
{
    public function store(StoreSportMatchRequest $request, Event $event, SportEvent $sportEvent): RedirectResponse
    {
        $this->authorizeSport($request, $event, $sportEvent);

        $validated = $request->validated();

        $sportEvent->matches()->create([
            'home_team_id' => $validated['home_team_id'] ?? null,
            'away_team_id' => $validated['away_team_id'] ?? null,
            'round' => $validated['round'] ?? 1,
            'scheduled_at' => $validated['scheduled_at'] ?? null,
            'venue' => $validated['venue'] ?? null,
            'status' => $validated['status'] ?? SportMatch::STATUS_SCHEDULED,
            'home_score' => $validated['home_score'] ?? null,
            'away_score' => $validated['away_score'] ?? null,
        ]);

        return back()->with('toast_success', 'Match scheduled.');
    }

    public function update(
        UpdateSportMatchRequest $request,
        Event $event,
        SportEvent $sportEvent,
        SportMatch $match,
        SportFixtureGenerator $generator,
    ): RedirectResponse {
        $this->authorizeSport($request, $event, $sportEvent);
        $this->ensureMatchBelongsToSport($sportEvent, $match);

        $validated = $request->validated();
        $wasCompleted = $match->status === SportMatch::STATUS_COMPLETED;

        $match->update([
            'home_team_id' => array_key_exists('home_team_id', $validated) ? $validated['home_team_id'] : $match->home_team_id,
            'away_team_id' => array_key_exists('away_team_id', $validated) ? $validated['away_team_id'] : $match->away_team_id,
            'round' => $validated['round'] ?? $match->round,
            'scheduled_at' => array_key_exists('scheduled_at', $validated) ? $validated['scheduled_at'] : $match->scheduled_at,
            'venue' => array_key_exists('venue', $validated) ? $validated['venue'] : $match->venue,
            'status' => $validated['status'] ?? $match->status,
            'home_score' => array_key_exists('home_score', $validated) ? $validated['home_score'] : $match->home_score,
            'away_score' => array_key_exists('away_score', $validated) ? $validated['away_score'] : $match->away_score,
        ]);

        $match->refresh();

        if (
            ! $wasCompleted
            && $match->status === SportMatch::STATUS_COMPLETED
            && $match->winnerTeamId() !== null
        ) {
            $generator->advanceWinner($match);
        }

        return back()->with('toast_success', 'Match updated.');
    }

    public function destroy(Request $request, Event $event, SportEvent $sportEvent, SportMatch $match): RedirectResponse
    {
        $this->authorizeSport($request, $event, $sportEvent);
        $this->ensureMatchBelongsToSport($sportEvent, $match);
        $match->delete();

        return back()->with('toast_success', 'Match removed.');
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

    private function ensureMatchBelongsToSport(SportEvent $sportEvent, SportMatch $match): void
    {
        if ($match->sport_event_id !== $sportEvent->id) {
            abort(404);
        }
    }
}
