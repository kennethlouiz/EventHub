<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Http\Resources\SportTeamResource;
use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Support\AppDateTime;
use App\Support\CspcIntramuralsRules;
use App\Support\DepartmentStandingsCalculator;
use App\Support\LiveSportScore;
use App\Support\SportRankingsCalculator;
use App\Support\SportStandingsCalculator;
use App\Support\SwissTournamentService;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class SportController extends Controller
{
    /**
     * List sports and cultural competitions with live match data for students.
     */
    public function index(
        Request $request,
        SportStandingsCalculator $standingsCalculator,
        DepartmentStandingsCalculator $deptCalculator,
        SportRankingsCalculator $rankingsCalculator,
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
            'homeTeam.competitionTeam',
            'awayTeam.competitionTeam',
            'sportEvent.event.organization',
            'sportEvent.event.collaborators',
        ];

        $liveMatches = SportMatch::query()
            ->whereIn('sport_event_id', $sportEventIds)
            ->where('status', SportMatch::STATUS_IN_PROGRESS)
            ->whereHas('sportEvent.event', fn ($query) => $query->where('status', 'ongoing'))
            ->with($matchRelations)
            ->orderBy('scheduled_at')
            ->limit(12)
            ->get();

        $upcomingMatches = SportMatch::query()
            ->whereIn('sport_event_id', $sportEventIds)
            ->where('status', SportMatch::STATUS_SCHEDULED)
            ->whereHas('sportEvent.event', fn ($query) => $query->whereIn('status', ['published', 'ongoing']))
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
                'champion.competitionTeam',
                'teams' => fn ($query) => $query
                    ->with(['memberships.student', 'competitionTeam'])
                    ->orderBy('name'),
                'matches' => fn ($query) => $query
                    ->with(['homeTeam.competitionTeam', 'awayTeam.competitionTeam'])
                    ->inTournamentOrder(),
            ])
            ->orderBy('sport_type')
            ->get();

        $tournamentModels->filter(fn (SportEvent $sportEvent): bool => $this->usesSubpointRankings($sportEvent)
            && CspcIntramuralsRules::isAthletics($sportEvent->sport_type))
            ->load(['athleticsResults.team.competitionTeam', 'athleticsResults.member.student']);

        $tournaments = $tournamentModels
            ->map(fn (SportEvent $sportEvent): array => $this->tournamentPayload($sportEvent, $standingsCalculator, $deptCalculator, $rankingsCalculator))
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
        $selectedEventId = filter_var($request->query('event'), FILTER_VALIDATE_INT);

        return Inertia::render('student/sports', [
            'events' => EventResource::collection($events),
            'initialEventId' => $selectedEventId !== false && $events->contains($selectedEventId) ? $selectedEventId : null,
            'liveMatches' => $this->matchPayloads($liveMatches),
            'upcomingMatches' => $this->matchPayloads($upcomingMatches),
            'recentMatches' => $this->matchPayloads($recentMatches),
            'tournaments' => $tournaments,
            'eventStats' => $this->eventStats($tournamentModels),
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
     * Student-facing status: matches left unfinished after their event ended are "unscored", never "live".
     */
    private function displayStatus(SportMatch $match, ?Event $event): string
    {
        $eventEnded = in_array($event?->status, ['completed', 'cancelled'], true);

        if ($match->status === SportMatch::STATUS_IN_PROGRESS) {
            return $eventEnded ? 'unscored' : 'live';
        }

        if ($match->status === SportMatch::STATUS_SCHEDULED && $eventEnded && $match->home_team_id && $match->away_team_id) {
            return 'unscored';
        }

        return $match->status;
    }

    /**
     * @param  Collection<int, SportEvent>  $tournamentModels
     * @return array<int, array{teams_count: int, matches_total: int, matches_completed: int, champions: list<string>}>
     */
    private function eventStats(Collection $tournamentModels): array
    {
        $stats = [];

        foreach ($tournamentModels->groupBy('event_id') as $eventId => $sportEvents) {
            $matches = $sportEvents->flatMap(fn (SportEvent $sportEvent) => $sportEvent->matches);

            $stats[(int) $eventId] = [
                'teams_count' => (int) $sportEvents->sum(fn (SportEvent $sportEvent) => $sportEvent->teams->count()),
                'matches_total' => $matches->count(),
                'matches_completed' => $matches->where('status', SportMatch::STATUS_COMPLETED)->count(),
                'champions' => $sportEvents
                    ->map(fn (SportEvent $sportEvent) => $sportEvent->champion?->name)
                    ->filter()
                    ->values()
                    ->all(),
            ];
        }

        return $stats;
    }

    /**
     * @return array<string, mixed>
     */
    private function matchPayload(SportMatch $match): array
    {
        $sportEvent = $match->sportEvent;
        $event = $sportEvent?->event;
        $liveScore = app(LiveSportScore::class)->get($match);

        return [
            'id' => $match->id,
            'round' => (int) $match->round,
            'phase' => $match->phase,
            'scheduled_at' => AppDateTime::toAppString($match->scheduled_at),
            'venue' => $match->venue,
            'status' => $match->status,
            'display_status' => $this->displayStatus($match, $event),
            'home_score' => $liveScore['home_score'] ?? $match->home_score,
            'away_score' => $liveScore['away_score'] ?? $match->away_score,
            'score_display' => $liveScore['score_display'] ?? $match->scoreDisplay(),
            'division' => $match->score_details['division'] ?? $match->score_details['discipline'] ?? null,
            'result_type' => $match->result_type,
            'awarded_winner_team_id' => $match->awarded_winner_team_id,
            'bracket_key' => $match->bracket_key,
            'winner_to_match_id' => $match->winner_to_match_id,
            'winner_to_slot' => $match->winner_to_slot,
            'loser_to_match_id' => $match->loser_to_match_id,
            'loser_to_slot' => $match->loser_to_slot,
            'loser_slot_vacated' => $match->loserSlotVacated(),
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
        DepartmentStandingsCalculator $deptCalculator,
        SportRankingsCalculator $rankingsCalculator,
    ): array {
        $event = $sportEvent->event;
        $teams = $sportEvent->teams->sortBy('id')->values();
        $matches = $sportEvent->matches;
        $matches->each(fn (SportMatch $match): SportMatch => $match->setRelation('sportEvent', $sportEvent));

        $standings = $sportEvent->bracket_format === 'round_robin'
            ? $standingsCalculator->calculate(
                $teams,
                $matches,
                $sportEvent->win_points,
                $sportEvent->draw_points,
                $sportEvent->loss_points,
                $sportEvent->tie_breakers,
            )
            : [];
        $subpoints = $this->usesSubpointRankings($sportEvent) ? $deptCalculator->calculateSubpointStandings($sportEvent) : null;
        $usesAthleticsResults = $subpoints !== null && CspcIntramuralsRules::isAthletics($sportEvent->sport_type);

        return [
            'id' => $sportEvent->id,
            'event_id' => $sportEvent->event_id,
            'sport_type' => $sportEvent->sport_type,
            ...CspcIntramuralsRules::placementPointsData($sportEvent->sport_type, $sportEvent->placement_points),
            'format' => $sportEvent->format,
            'bracket_format' => $sportEvent->bracket_format,
            'bracket_divisions' => $usesAthleticsResults ? [] : ($subpoints['divisions'] ?? []),
            'uses_athletics_results' => $usesAthleticsResults,
            'is_swiss' => $sportEvent->isSwiss(),
            'swiss' => $sportEvent->isSwiss() && $sportEvent->swissTournament ? app(SwissTournamentService::class)->summary($sportEvent->swissTournament, false) : null,
            'workspace_url' => $sportEvent->isSwiss() ? route('student.events.tournament.swiss.show', [$sportEvent->event_id, $sportEvent->id]) : null,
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
            'matches' => $this->matchPayloads($matches),
            'standings' => $standings,
            'sportRankings' => $sportEvent->isSwiss() ? null : $rankingsCalculator->calculate($sportEvent, $teams, $matches, $standings, $subpoints),
        ];
    }

    private function usesSubpointRankings(SportEvent $sportEvent): bool
    {
        return $sportEvent->event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025
            && CspcIntramuralsRules::isSubpointSport($sportEvent->sport_type);
    }
}
