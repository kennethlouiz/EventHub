<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Http\Resources\SportTeamResource;
use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Support\AppDateTime;
use App\Support\DepartmentStandingsCalculator;
use App\Support\SportStandingsCalculator;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class SportController extends Controller
{
    /**
     * List sports and cultural competitions with live match data for students.
     */
    public function index(
        SportStandingsCalculator $standingsCalculator,
        DepartmentStandingsCalculator $deptCalculator,
    ): Response {
        Event::syncLifecycleStatuses();

        $events = Event::query()
            ->whereIn('status', ['published', 'ongoing', 'completed'])
            ->where(function ($query): void {
                $query->whereHas('sportEvents')
                    ->orWhereHas('culturalEvents');
            })
            ->with(['organization', 'collaborators', 'sportEvents', 'culturalEvents.entries'])
            ->orderBy('start_datetime')
            ->get();

        $sportEventIds = $events
            ->flatMap(fn (Event $event) => $event->sportEvents->pluck('id'))
            ->unique()
            ->values();

        $matchRelations = [
            'homeTeam',
            'awayTeam',
            'sportEvent.event.organization',
            'sportEvent.event.collaborators',
        ];

        $liveMatches = SportMatch::query()
            ->whereIn('sport_event_id', $sportEventIds)
            ->where('status', SportMatch::STATUS_IN_PROGRESS)
            ->with($matchRelations)
            ->orderBy('scheduled_at')
            ->limit(12)
            ->get();

        $upcomingMatches = SportMatch::query()
            ->whereIn('sport_event_id', $sportEventIds)
            ->where('status', SportMatch::STATUS_SCHEDULED)
            ->with($matchRelations)
            ->orderBy('scheduled_at')
            ->limit(12)
            ->get();

        $recentMatches = SportMatch::query()
            ->whereIn('sport_event_id', $sportEventIds)
            ->where('status', SportMatch::STATUS_COMPLETED)
            ->with($matchRelations)
            ->latest('updated_at')
            ->limit(12)
            ->get();

        $tournamentModels = SportEvent::query()
            ->whereIn('id', $sportEventIds)
            ->with([
                'event.organization',
                'event.collaborators',
                'champion',
                'teams' => fn ($query) => $query
                    ->with('memberships.student')
                    ->orderBy('name'),
                'matches' => fn ($query) => $query
                    ->with(['homeTeam', 'awayTeam'])
                    ->orderBy('round')
                    ->orderByRaw("
                        CASE phase
                            WHEN 'round_robin' THEN 1
                            WHEN 'main' THEN 1
                            WHEN 'winners_bracket' THEN 2
                            WHEN 'losers_bracket' THEN 3
                            WHEN 'third_place' THEN 4
                            WHEN 'grand_final' THEN 5
                            WHEN 'grand_final_reset' THEN 6
                            ELSE 99
                        END ASC
                    ")
                    ->orderBy('scheduled_at')
                    ->orderBy('id'),
            ])
            ->orderBy('sport_type')
            ->get();

        $tournaments = $tournamentModels
            ->map(fn (SportEvent $sportEvent) => $this->tournamentPayload($sportEvent, $standingsCalculator))
            ->values()
            ->all();

        // Calculate overall department standings per multi-sport event and overall global tally
        $overallStandingsByEvent = [];

        foreach ($events as $event) {
            $calc = $deptCalculator->calculateForEvent($event);
            if ($calc !== null && count($calc['departments']) > 1) {
                $overallStandingsByEvent[$event->id] = $calc;
            }
        }

        $culturalStandingsByEvent = [];

        foreach ($events as $event) {
            if ($event->culturalEvents->isNotEmpty()) {
                $culturalStandingsByEvent[$event->id] = $deptCalculator->calculateCulturalForEvent($event);
            }
        }

        $globalDepartmentStandings = $deptCalculator->calculateForSportEvents(
            $tournamentModels,
            null,
            'Overall Department Standings'
        );

        $hasGlobalStandings = count($globalDepartmentStandings['departments'] ?? []) > 1;

        return Inertia::render('student/sports', [
            'events' => EventResource::collection($events),
            'liveMatches' => $this->matchPayloads($liveMatches),
            'upcomingMatches' => $this->matchPayloads($upcomingMatches),
            'recentMatches' => $this->matchPayloads($recentMatches),
            'tournaments' => $tournaments,
            'overallDepartmentStandings' => $hasGlobalStandings ? $globalDepartmentStandings : null,
            'overallStandingsByEvent' => $overallStandingsByEvent,
            'culturalStandingsByEvent' => $culturalStandingsByEvent,
        ]);
    }

    /**
     * @param  Collection<int, SportMatch>  $matches
     * @return list<array<string, mixed>>
     */
    private function matchPayloads(Collection $matches): array
    {
        return $matches
            ->map(fn (SportMatch $match) => $this->matchPayload($match))
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function matchPayload(SportMatch $match): array
    {
        $sportEvent = $match->sportEvent;
        $event = $sportEvent?->event;

        return [
            'id' => $match->id,
            'round' => (int) $match->round,
            'phase' => $match->phase,
            'scheduled_at' => AppDateTime::toAppString($match->scheduled_at),
            'venue' => $match->venue,
            'status' => $match->status,
            'home_score' => $match->home_score,
            'away_score' => $match->away_score,
            'result_type' => $match->result_type,
            'awarded_winner_team_id' => $match->awarded_winner_team_id,
            'bracket_key' => $match->bracket_key,
            'winner_to_match_id' => $match->winner_to_match_id,
            'winner_to_slot' => $match->winner_to_slot,
            'loser_to_match_id' => $match->loser_to_match_id,
            'loser_to_slot' => $match->loser_to_slot,
            'home_team_id' => $match->home_team_id,
            'away_team_id' => $match->away_team_id,
            'home_team' => $match->homeTeam
                ? (new SportTeamResource($match->homeTeam))->resolve()
                : null,
            'away_team' => $match->awayTeam
                ? (new SportTeamResource($match->awayTeam))->resolve()
                : null,
            'winner_team_id' => $match->winnerTeamId(),
            'tournament_id' => $sportEvent?->id,
            'sport_type' => $sportEvent?->sport_type,
            'event_id' => $event?->id,
            'event_title' => $event?->title,
            'organization_name' => $event?->organization?->name,
            'display_venue' => $match->venue ?: ($sportEvent?->sport_venue ?: $event?->venue),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function tournamentPayload(
        SportEvent $sportEvent,
        SportStandingsCalculator $standingsCalculator,
    ): array {
        $event = $sportEvent->event;

        return [
            'id' => $sportEvent->id,
            'event_id' => $sportEvent->event_id,
            'sport_type' => $sportEvent->sport_type,
            'format' => $sportEvent->format,
            'bracket_format' => $sportEvent->bracket_format,
            'allow_draws' => $sportEvent->allow_draws,
            'win_points' => $sportEvent->win_points,
            'draw_points' => $sportEvent->draw_points,
            'loss_points' => $sportEvent->loss_points,
            'tie_breakers' => $sportEvent->tie_breakers,
            'playoff_format' => $sportEvent->playoff_format,
            'playoff_qualifiers' => $sportEvent->playoff_qualifiers,
            'qualification_finalized_at' => optional($sportEvent->qualification_finalized_at)->toIso8601String(),
            'champion_team_id' => $sportEvent->champion_team_id,
            'champion' => $sportEvent->champion
                ? (new SportTeamResource($sportEvent->champion))->resolve()
                : null,
            'sport_venue' => $sportEvent->sport_venue,
            'match_duration_minutes' => $sportEvent->match_duration_minutes,
            'minimum_rest_minutes' => $sportEvent->minimum_rest_minutes,
            'event' => [
                'id' => $event?->id,
                'title' => $event?->title,
                'status' => $event?->status,
                'organization_name' => $event?->organization?->name,
            ],
            'teams' => SportTeamResource::collection($sportEvent->teams)->resolve(),
            'matches' => $sportEvent->matches
                ->map(fn (SportMatch $match) => $this->matchPayload($match))
                ->values()
                ->all(),
            'standings' => $sportEvent->bracket_format === 'round_robin'
                ? $standingsCalculator->calculate(
                    $sportEvent->teams,
                    $sportEvent->matches,
                    $sportEvent->win_points,
                    $sportEvent->draw_points,
                    $sportEvent->loss_points,
                    $sportEvent->tie_breakers,
                )
                : [],
        ];
    }
}
