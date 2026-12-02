<?php

namespace App\Http\Controllers;

use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\SwissTournament;
use App\Support\AppDateTime;
use App\Support\CspcIntramuralsRules;
use App\Support\Departments;
use App\Support\DepartmentStandingsCalculator;
use App\Support\SportRankingsCalculator;
use App\Support\SportScoring\SportScoringEngine;
use App\Support\SportStandingsCalculator;
use App\Support\SwissTournamentService;
use Illuminate\Support\Arr;
use Inertia\Inertia;
use Inertia\Response;

class PublicCompetitionResultsController extends Controller
{
    public function __construct(
        private SportStandingsCalculator $standings,
        private SportRankingsCalculator $rankings,
        private DepartmentStandingsCalculator $departments,
        private SwissTournamentService $swiss,
    ) {}

    public function __invoke(Event $event): Response
    {
        abort_unless($event->hasPublicCompetitionResults(), 404);

        $event->load([
            'organization:id,name',
            'sportEvents' => fn ($query) => $query->orderBy('sport_type'),
            'sportEvents.swissTournament',
            'culturalEvents' => fn ($query) => $query->orderBy('cultural_type'),
            'culturalEvents.swissTournament',
            'culturalEvents.entries' => fn ($query) => $query
                ->orderByRaw($query->getQuery()->getGrammar()->wrap('rank').' is null')
                ->orderBy('rank')
                ->orderBy('id'),
            'culturalEvents.entries.competitionTeam',
        ]);
        $sports = $event->sportEvents->reject(fn (SportEvent $sport): bool => $sport->isSwiss());
        $sports->load([
            'teams.competitionTeam',
            'champion.competitionTeam',
            'matches' => fn ($query) => $query->inTournamentOrder(),
            'matches.homeTeam.competitionTeam',
            'matches.awayTeam.competitionTeam',
        ]);

        $categories = $event->sportEvents
            ->map(fn (SportEvent $sport): array => $this->sport($sport->setRelation('event', $event)))
            ->concat($event->culturalEvents->map($this->cultural(...)))
            ->values()->all();

        return Inertia::render('public/competition-results', [
            'event' => [
                'title' => $event->title,
                'organization' => $event->organization?->name,
                'status' => $event->hasConcluded() ? 'completed' : $event->status,
            ],
            'categories' => $categories,
        ]);
    }

    /** @return array<string, mixed> */
    private function sport(SportEvent $sport): array
    {
        $category = ['key' => 'sport-'.$sport->id, 'name' => $sport->sport_type];

        if ($sport->isSwiss()) {
            return [...$category, ...$this->swissResults($sport->swissTournament)];
        }

        $matches = $sport->matches;
        $matches->each(fn (SportMatch $match): SportMatch => $match->setRelation('sportEvent', $sport));
        $teams = $sport->teams->sortBy('id')->values();
        $standings = $sport->bracket_format === 'round_robin'
            ? $this->standings->calculate($teams, $matches, $sport->win_points, $sport->draw_points, $sport->loss_points, $sport->tie_breakers)
            : [];
        $subpoints = $sport->event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025 && CspcIntramuralsRules::isSubpointSport($sport->sport_type)
            ? $this->departments->calculateSubpointStandings($sport)
            : null;
        $rankings = $this->rankings->calculate($sport, $teams, $matches, $standings, $subpoints);

        return [
            ...$category,
            'kind' => 'sport',
            'champion' => $sport->champion?->name,
            'matches' => $matches->map($this->matchResult(...))->all(),
            'rankings' => $rankings,
        ];
    }

    /** @return array<string, mixed> */
    private function matchResult(SportMatch $match): array
    {
        $completed = $match->status === SportMatch::STATUS_COMPLETED;
        $boardPoints = $completed ? SportScoringEngine::chessBoardPoints($match->score_details) : null;

        return [
            'id' => $match->id,
            'round' => $match->round,
            'phase' => $match->phase,
            'division' => $match->score_details['division'] ?? $match->score_details['discipline'] ?? null,
            'scheduled_at' => AppDateTime::toAppString($match->scheduled_at),
            'venue' => $match->venue,
            'status' => $match->status === SportMatch::STATUS_IN_PROGRESS ? SportMatch::STATUS_SCHEDULED : $match->status,
            'result_type' => $match->result_type,
            'home_team_id' => $match->home_team_id,
            'away_team_id' => $match->away_team_id,
            'home_team' => $this->team($match->homeTeam),
            'away_team' => $this->team($match->awayTeam),
            'home_score' => $completed ? ($boardPoints['home'] ?? $match->home_score) : null,
            'away_score' => $completed ? ($boardPoints['away'] ?? $match->away_score) : null,
            'score_display' => $completed ? $match->scoreDisplay() : null,
            'winner_team_id' => $match->winnerTeamId(),
            'winner_to_match_id' => $match->winner_to_match_id,
            'winner_to_slot' => $match->winner_to_slot,
            'loser_to_match_id' => $match->loser_to_match_id,
            'loser_to_slot' => $match->loser_to_slot,
            'loser_slot_vacated' => $match->loserSlotVacated(),
        ];
    }

    /** @return array{name: string, logo_url: ?string, seed: ?int}|null */
    private function team(?SportTeam $team): ?array
    {
        return $team === null ? null : [
            'name' => $team->name,
            'logo_url' => $team->effectiveLogoUrl(),
            'seed' => $team->seed,
        ];
    }

    /** @return array<string, mixed> */
    private function cultural(CulturalEvent $contest): array
    {
        $category = ['key' => 'cultural-'.$contest->id, 'name' => $contest->cultural_type];

        if ($contest->isSwiss()) {
            return [...$category, ...$this->swissResults($contest->swissTournament)];
        }

        return [
            ...$category,
            'kind' => 'cultural',
            'placements' => $contest->isFinalized() ? $contest->entries->map(fn (CulturalEntry $entry): array => [
                'rank' => $entry->rank,
                'result_label' => $entry->resultLabel($contest),
                'name' => $entry->contestant_name,
                'team' => $entry->competitionTeam?->name ?? ($entry->department ? Departments::label($entry->department) : null),
                'points' => $entry->resultPoints($contest),
            ])->all() : [],
        ];
    }

    /** @return array<string, mixed> */
    private function swissResults(?SwissTournament $tournament): array
    {
        $results = $tournament === null ? [] : $this->swiss->view($tournament, false);

        return [
            'kind' => 'swiss',
            'standings' => array_map(fn (array $row): array => Arr::only($row, ['rank', 'name', 'department', 'points', 'buchholz', 'sonneborn_berger']), $results['standings'] ?? []),
            'rounds' => array_map(fn (array $round): array => [
                'number' => $round['number'],
                'pairings' => array_map(fn (array $pairing): array => Arr::only($pairing, ['board', 'white_name', 'black_name', 'bye_name', 'result']), $round['pairings']),
            ], $results['rounds'] ?? []),
        ];
    }
}
