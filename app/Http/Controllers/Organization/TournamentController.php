<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Http\Resources\SportEventResource;
use App\Http\Resources\SportMatchResource;
use App\Http\Resources\SportTeamResource;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Support\SportFixtureGenerator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

class TournamentController extends Controller
{
    /**
     * List sports for an event, or jump straight into the only sport.
     */
    public function index(Request $request, Event $event): Response|RedirectResponse
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');

        Gate::forUser($organization)->authorize('update', $event);

        $event->load(['sportEvents' => fn ($query) => $query->withCount(['teams', 'matches'])])
            ->loadCount(['registrations', 'attendances']);

        if ($event->sportEvents->isEmpty()) {
            abort(404, 'This event does not have a sports tournament.');
        }

        if ($event->sportEvents->count() === 1) {
            return redirect()->route('organization.events.tournament.show', [
                $event,
                $event->sportEvents->first(),
            ]);
        }

        return Inertia::render('organization/events/tournament-sports', [
            'event' => new EventResource($event),
            'sports' => SportEventResource::collection($event->sportEvents),
        ]);
    }

    /**
     * Show the tournament workspace for one sport under an event.
     */
    public function show(Request $request, Event $event, SportEvent $sportEvent): Response
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');

        Gate::forUser($organization)->authorize('update', $event);
        $this->ensureSportBelongsToEvent($event, $sportEvent);

        $event->load(['sportEvents', 'culturalEvents'])
            ->loadCount(['registrations', 'attendances']);

        $teams = $sportEvent->teams()
            ->withCount('students')
            ->with('students')
            ->orderByRaw('seed is null')
            ->orderBy('seed')
            ->orderBy('id')
            ->get();

        $matches = $sportEvent->matches()
            ->with(['homeTeam', 'awayTeam'])
            ->orderBy('round')
            ->orderBy('id')
            ->get();

        return Inertia::render('organization/events/tournament', [
            'event' => new EventResource($event),
            'sportEvent' => new SportEventResource($sportEvent),
            'sports' => SportEventResource::collection($event->sportEvents),
            'teams' => SportTeamResource::collection($teams),
            'matches' => SportMatchResource::collection($matches),
            'standings' => $this->standings($teams, $matches, $sportEvent->bracket_format),
            'matchStatuses' => SportMatch::STATUSES,
            'canGenerateFixtures' => in_array($sportEvent->bracket_format, ['round_robin', 'single_elimination'], true)
                && $teams->count() >= 2,
        ]);
    }

    /**
     * Generate fixtures from the sport event bracket format.
     */
    public function generateFixtures(
        Request $request,
        Event $event,
        SportEvent $sportEvent,
        SportFixtureGenerator $generator,
    ): RedirectResponse {
        /** @var Organization $organization */
        $organization = $request->user('organization');

        Gate::forUser($organization)->authorize('update', $event);
        $this->ensureSportBelongsToEvent($event, $sportEvent);

        $validated = $request->validate([
            'replace' => ['sometimes', 'boolean'],
        ]);

        try {
            $generator->generate($sportEvent, (bool) ($validated['replace'] ?? false));
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages([
                'fixtures' => $exception->getMessage(),
            ]);
        }

        return back()->with('toast_success', 'Fixtures generated.');
    }

    private function ensureSportBelongsToEvent(Event $event, SportEvent $sportEvent): void
    {
        if ($sportEvent->event_id !== $event->id) {
            abort(404);
        }
    }

    /**
     * @param  Collection<int, SportTeam>  $teams
     * @param  Collection<int, SportMatch>  $matches
     * @return list<array<string, mixed>>
     */
    private function standings($teams, $matches, ?string $bracketFormat): array
    {
        if ($bracketFormat !== 'round_robin') {
            return [];
        }

        $table = [];

        foreach ($teams as $team) {
            $table[$team->id] = [
                'team_id' => $team->id,
                'team_name' => $team->name,
                'played' => 0,
                'wins' => 0,
                'losses' => 0,
                'draws' => 0,
                'points_for' => 0,
                'points_against' => 0,
                'point_diff' => 0,
                'points' => 0,
            ];
        }

        foreach ($matches as $match) {
            if ($match->status !== SportMatch::STATUS_COMPLETED) {
                continue;
            }

            if ($match->home_team_id === null || $match->away_team_id === null) {
                continue;
            }

            if (! isset($table[$match->home_team_id], $table[$match->away_team_id])) {
                continue;
            }

            $homeScore = (int) ($match->home_score ?? 0);
            $awayScore = (int) ($match->away_score ?? 0);

            $table[$match->home_team_id]['played']++;
            $table[$match->away_team_id]['played']++;
            $table[$match->home_team_id]['points_for'] += $homeScore;
            $table[$match->home_team_id]['points_against'] += $awayScore;
            $table[$match->away_team_id]['points_for'] += $awayScore;
            $table[$match->away_team_id]['points_against'] += $homeScore;

            if ($homeScore === $awayScore) {
                $table[$match->home_team_id]['draws']++;
                $table[$match->away_team_id]['draws']++;
                $table[$match->home_team_id]['points']++;
                $table[$match->away_team_id]['points']++;
            } elseif ($homeScore > $awayScore) {
                $table[$match->home_team_id]['wins']++;
                $table[$match->away_team_id]['losses']++;
                $table[$match->home_team_id]['points'] += 3;
            } else {
                $table[$match->away_team_id]['wins']++;
                $table[$match->home_team_id]['losses']++;
                $table[$match->away_team_id]['points'] += 3;
            }
        }

        foreach ($table as &$row) {
            $row['point_diff'] = $row['points_for'] - $row['points_against'];
        }
        unset($row);

        return collect($table)
            ->sortBy([
                ['points', 'desc'],
                ['point_diff', 'desc'],
                ['points_for', 'desc'],
                ['team_name', 'asc'],
            ])
            ->values()
            ->all();
    }
}
