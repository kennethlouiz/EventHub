<?php

namespace App\Support;

use App\Models\AthleticsResult;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use Illuminate\Support\Collection;

/**
 * Present league, playoff, division, and athletics outcomes as ranking sections.
 * Sections distinguish empty, provisional, and final data; tied elimination bands
 * carry a place range instead of inventing individual positions.
 */
class SportRankingsCalculator
{
    public function __construct(
        private readonly SportStandingsCalculator $standings,
        private readonly SportByeResolver $byes,
        private readonly SportFixtureDraw $draw,
    ) {}

    /**
     * Prefer subpoint divisions when supplied, then finalized-qualification playoffs,
     * then elimination placements, otherwise league standings. This is a read model:
     * status labels do not finalize qualification or mutate match/champion state.
     *
     * @param  Collection<int, SportTeam>  $teams
     * @param  Collection<int, SportMatch>  $matches
     * @param  list<array<string, mixed>>  $roundRobinStandings
     * @param  array<string, mixed>|null  $subpoints
     * @return array{sections: list<array<string, mixed>>}
     */
    public function calculate(
        SportEvent $sport,
        Collection $teams,
        Collection $matches,
        array $roundRobinStandings,
        ?array $subpoints,
    ): array {
        if ($subpoints !== null) {
            return ['sections' => $this->subpointSections($sport, $teams, $matches, $subpoints)];
        }

        if ($sport->hasPlayoffs() && $sport->qualification_finalized_at !== null) {
            return ['sections' => [$this->playoffSection($teams, $matches, $roundRobinStandings)]];
        }

        if (in_array($sport->bracket_format, ['single_elimination', 'double_elimination'], true)) {
            return ['sections' => [$this->bracketSection('overall', 'Placements', $teams, $matches)]];
        }

        $roundRobin = $sport->bracket_format === 'round_robin';
        $rows = $roundRobin ? $roundRobinStandings : $this->standings->calculate(
            $teams,
            $matches,
            $sport->win_points,
            $sport->draw_points,
            $sport->loss_points,
            $sport->tie_breakers,
        );
        $hasResults = collect($rows)->contains(fn (array $row): bool => $row['played'] > 0);
        $leagueMatches = $matches->whereIn('phase', [SportMatch::PHASE_MAIN, SportMatch::PHASE_ROUND_ROBIN])
            ->where('status', '!=', SportMatch::STATUS_CANCELLED);
        $final = ! $sport->hasPlayoffs()
            && ($roundRobin || $sport->event->hasConcluded())
            && $leagueMatches->every(fn (SportMatch $match): bool => $match->status === SportMatch::STATUS_COMPLETED);

        return ['sections' => [$this->section(
            'overall',
            $roundRobin ? 'Round-robin standings' : 'Match standings',
            $hasResults ? $this->pointsRows($rows) : [],
            $final,
            'Points',
        )]];
    }

    /**
     * @param  Collection<int, SportTeam>  $teams
     * @param  Collection<int, SportMatch>  $matches
     * @param  list<array<string, mixed>>  $standings
     * @return array<string, mixed>
     */
    private function playoffSection(Collection $teams, Collection $matches, array $standings): array
    {
        $qualifiers = $teams->filter(fn (SportTeam $team): bool => $team->seed !== null
            || $team->qualification_status === SportTeam::QUALIFICATION_QUALIFIED);
        $qualifiedIds = $qualifiers->pluck('id')->all();
        $playoffs = $this->bracketSection('overall', 'Playoff placements', $qualifiers, $matches);
        $leaguePoints = collect($standings)->pluck('points', 'team_id');
        $placed = collect($playoffs['rows'])->pluck('id');
        $undecided = $qualifiers->sortBy('seed')->reject(fn (SportTeam $team): bool => $placed->contains($team->id))
            ->map(fn (SportTeam $team): array => $this->teamRow($team, note: 'Awaiting playoff placement'));
        $qualifierRows = collect($playoffs['rows'])->concat($undecided)
            ->map(fn (array $row): array => [...$row, 'metric' => $leaguePoints->get($row['id'])]);
        $nonQualifiers = collect($standings)->reject(fn (array $row): bool => in_array($row['team_id'], $qualifiedIds, true))->values()->all();

        return $this->section(
            'overall',
            'Playoff placements',
            $qualifierRows->concat($this->pointsRows($nonQualifiers, count($qualifiedIds) + 1, 'Did not qualify'))->values()->all(),
            $playoffs['status'] === 'final' && $undecided->isEmpty(),
            'League points',
        );
    }

    /**
     * @param  list<array<string, mixed>>  $standings
     * @return list<array<string, mixed>>
     */
    private function pointsRows(array $standings, ?int $position = null, ?string $note = null): array
    {
        $rows = [];
        foreach (collect($standings)->groupBy('rank') as $rank => $group) {
            $start = $position ?? (int) $rank;
            $end = $start + $group->count() - 1;
            foreach ($group as $row) {
                $rows[] = [
                    'id' => $row['team_id'],
                    'participant' => $row['team_name'],
                    'department' => $row['department'],
                    'logo_url' => $row['logo_url'] ?? null,
                    'place' => $start,
                    'place_end' => $end,
                    'metric' => $row['points'],
                    'note' => $note ?? $row['played'].' played',
                ];
            }
            if ($position !== null) {
                $position = $end + 1;
            }
        }

        return $rows;
    }

    /**
     * Derive terminal and eliminated-stage placements, leaving unresolved feeds unplaced.
     * Entrant IDs select models through Eloquent collection only(); a plain support
     * collection must instead be keyed by team ID to preserve that lookup behavior.
     *
     * @param  Collection<int, SportTeam>  $teams
     * @param  Collection<int, SportMatch>  $matches
     * @return array<string, mixed>
     */
    private function bracketSection(string $key, string $label, Collection $teams, Collection $matches, bool $athletes = false): array
    {
        $bracket = $matches->filter(fn (SportMatch $match): bool => $match->isPlayoff());
        $entrantIds = $bracket->flatMap(fn (SportMatch $match): array => [$match->home_team_id, $match->away_team_id])
            ->filter()->unique();
        $entrants = $teams->only($entrantIds->all())->keyBy('id');
        $outcomes = $bracket->filter(function (SportMatch $match) use ($entrants): bool {
            $winner = $match->winnerTeamId();
            $loser = $match->loserTeamId();

            return $match->result_type !== SportMatch::RESULT_BYE
                && $winner !== null && $loser !== null && $winner !== $loser
                && $entrants->has([$winner, $loser]);
        })->keyBy('id');

        $final = $this->decidingMatch($bracket);
        if ($outcomes->isEmpty() && $final?->winnerTeamId() === null) {
            return $this->section($key, $label, [], false);
        }

        $byeSlots = $this->byes->byeSlots($bracket);
        $thirdPlace = $bracket->where('phase', SportMatch::PHASE_THIRD_PLACE)->first();
        $places = [];
        foreach ([1 => $final, 3 => $thirdPlace] as $rank => $match) {
            if ($match === null) {
                continue;
            }
            if ($outcomes->has($match->id)) {
                $places[$match->winnerTeamId()] = ['place' => $rank, 'end' => $rank, 'note' => $rank === 1 ? 'Champion' : 'Third place'];
                $places[$match->loserTeamId()] = ['place' => $rank + 1, 'end' => $rank + 1, 'note' => $rank === 1 ? 'Runner-up' : 'Fourth place'];
            } elseif ($match->result_type === SportMatch::RESULT_BYE) {
                $winner = $match->winnerTeamId();
                if ($winner !== null && $entrants->has($winner)) {
                    $places[$winner] = ['place' => $rank, 'end' => $rank, 'note' => $rank === 1 ? 'Champion' : 'Third place'];
                }
            }
        }

        $doubleElimination = $bracket->whereIn('phase', [
            SportMatch::PHASE_LOSERS_BRACKET, SportMatch::PHASE_GRAND_FINAL, SportMatch::PHASE_GRAND_FINAL_RESET,
        ])->isNotEmpty();
        $eliminationPhase = $doubleElimination ? SportMatch::PHASE_LOSERS_BRACKET : SportMatch::PHASE_WINNERS_BRACKET;
        $stages = $bracket->where('phase', $eliminationPhase)
            ->filter(fn (SportMatch $match): bool => $match->id !== $final?->id && $match->loser_to_match_id === null)
            ->groupBy('round')->sortKeys();
        $remaining = $entrants->count();
        $earlierStagesSettled = true;

        foreach ($stages as $round => $stage) {
            $settled = $stage->every(fn (SportMatch $match): bool => $outcomes->has($match->id) || isset($byeSlots[$match->id]));
            $losers = $stage->filter(fn (SportMatch $match): bool => $outcomes->has($match->id))
                ->map->loserTeamId()->unique()->reject(fn (int $teamId): bool => isset($places[$teamId]));
            $end = $earlierStagesSettled && $settled ? $remaining : null;
            $start = $end === null ? null : $end - $losers->count() + 1;

            foreach ($losers as $teamId) {
                $places[$teamId] = [
                    'place' => $start,
                    'end' => $end,
                    'note' => $doubleElimination ? "Eliminated in losers bracket round {$round}" : "Eliminated in round {$round}",
                ];
            }

            $remaining -= $losers->count();
            $earlierStagesSettled = $earlierStagesSettled && $settled;
        }

        $thirdPlaceIds = $thirdPlace === null ? [] : [$thirdPlace->home_team_id, $thirdPlace->away_team_id];
        $rows = $entrants->map(function (SportTeam $team) use ($places, $athletes, $thirdPlaceIds): array {
            $placement = $places[$team->id] ?? [
                'place' => null,
                'end' => null,
                'note' => in_array($team->id, $thirdPlaceIds, true) ? 'Awaiting third-place result' : 'Awaiting placement',
            ];

            return $this->teamRow($team, $placement['place'], $placement['end'], $placement['note'], $athletes);
        })->sortBy(fn (array $row): int => $row['place'] ?? PHP_INT_MAX)->values();

        return $this->section($key, $label, $rows->all(), $rows->every(fn (array $row): bool => $row['place'] !== null));
    }

    /**
     * @param  Collection<int, SportMatch>  $matches
     */
    private function decidingMatch(Collection $matches): ?SportMatch
    {
        $latest = $matches->sortByDesc(fn (SportMatch $match): array => [(int) $match->round, $match->id]);

        $grandFinal = $latest->where('status', '!=', SportMatch::STATUS_CANCELLED)->firstWhere('phase', SportMatch::PHASE_GRAND_FINAL_RESET)
            ?? $latest->firstWhere('phase', SportMatch::PHASE_GRAND_FINAL);
        if ($grandFinal !== null) {
            return $grandFinal;
        }

        $winners = $latest->where('phase', SportMatch::PHASE_WINNERS_BRACKET);
        $terminalMatches = $winners->where('round', $winners->max('round'))->whereNull('winner_to_match_id');

        return $terminalMatches->count() === 1 ? $terminalMatches->first() : null;
    }

    /**
     * @param  Collection<int, SportTeam>  $teams
     * @param  Collection<int, SportMatch>  $matches
     * @param  array<string, mixed>  $subpoints
     * @return list<array<string, mixed>>
     */
    private function subpointSections(SportEvent $sport, Collection $teams, Collection $matches, array $subpoints): array
    {
        $athletics = (bool) ($subpoints['is_athletics'] ?? false);
        $sections = [];
        $incomplete = (bool) ($subpoints['is_partial'] ?? false);
        foreach ($subpoints['divisions'] as $division) {
            if ($athletics) {
                $sections[] = $this->athleticsSection($division, $subpoints['division_results'][$division]['placings']);

                continue;
            }
            $divisionMatches = $this->draw->matchesInDivision($matches, $division);
            $section = $this->bracketSection($division, $division, $teams, $divisionMatches, athletes: true);
            $sections[] = $section;
            $incomplete = $incomplete || ($section['status'] !== 'final'
                && ($divisionMatches->isNotEmpty() || $this->draw->participants($teams, $division)->count() >= 2));
        }

        $departments = collect($subpoints['department_totals'])->where('competed', true);
        $incomplete = $incomplete || $departments->contains('playoff_required', true);
        $hasResults = collect($sections)->contains(fn (array $section): bool => $section['status'] !== 'empty');
        $ties = $departments->countBy('rank');
        $rows = $hasResults ? $departments->map(fn (array $row): array => [
            'id' => $row['team_id'],
            'participant' => $row['team_name'],
            'department' => $row['department_code'],
            'logo_url' => $teams->firstWhere('id', $row['team_id'])?->effectiveLogoUrl(),
            'place' => $row['rank'],
            'place_end' => $row['rank'] + $ties[$row['rank']] - 1,
            'metric' => $row['subpoints'],
            'note' => $row['playoff_required'] ? 'Tie-break required' : null,
        ])->values()->all() : [];

        return [$this->section('overall', 'Overall', $rows, ! $incomplete, 'Sub-points'), ...$sections];
    }

    /**
     * @param  list<array<string, mixed>>  $placings
     * @return array<string, mixed>
     */
    private function athleticsSection(string $division, array $placings): array
    {
        $rows = array_map(fn (array $row): array => [
            'id' => $row['result_id'],
            'participant' => $row['athlete'] ?: $row['team_name'],
            'department' => $row['department_code'],
            'logo_url' => $row['logo_url'] ?? null,
            'place' => $row['place'],
            'place_end' => $row['place'],
            'metric' => $row['mark'],
            'note' => match ($row['status']) {
                AthleticsResult::STATUS_DID_NOT_FINISH => 'Did not finish',
                AthleticsResult::STATUS_DID_NOT_START => 'Did not start',
                AthleticsResult::STATUS_NO_MARK => 'No mark',
                default => null,
            },
        ], $placings);
        $metricLabel = CspcIntramuralsRules::ATHLETICS_DISCIPLINES[$division] === 'time' ? 'Time (s)' : 'Distance (m)';

        return $this->section($division, $division, $rows, true, $metricLabel);
    }

    /**
     * @return array<string, mixed>
     */
    private function teamRow(SportTeam $team, ?int $place = null, ?int $end = null, ?string $note = null, bool $athletes = false): array
    {
        $name = $athletes ? $team->memberships
            ->map(fn ($member): ?string => $member->name ?: $member->student?->name)
            ->first(fn (?string $name): bool => filled($name) && strtoupper(trim($name)) !== 'TBD') : null;

        return [
            'id' => $team->id,
            'participant' => $name ?? $team->name,
            'department' => $team->competitionTeam?->name ?? $team->department,
            'logo_url' => $team->effectiveLogoUrl(),
            'place' => $place,
            'place_end' => $end,
            'metric' => null,
            'note' => $note,
        ];
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @return array<string, mixed>
     */
    private function section(string $key, string $label, array $rows, bool $final, ?string $metricLabel = null): array
    {
        return [
            'key' => $key,
            'label' => $label,
            'status' => $rows === [] ? 'empty' : ($final ? 'final' : 'provisional'),
            'metric_label' => $metricLabel,
            'rows' => $rows,
        ];
    }
}
