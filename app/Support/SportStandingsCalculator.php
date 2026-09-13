<?php

namespace App\Support;

use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use Illuminate\Support\Collection;

class SportStandingsCalculator
{
    /**
     * @param  Collection<int, SportTeam>  $participants
     * @param  Collection<int, SportMatch>  $matches
     * @param  list<string>|null  $tieBreakers
     * @return list<array<string, mixed>>
     */
    public function calculate(
        Collection $participants,
        Collection $matches,
        int $winPoints = 3,
        int $drawPoints = 1,
        int $lossPoints = 0,
        ?array $tieBreakers = null,
    ): array {
        $table = $this->baseTable($participants);
        $eligibleMatches = $matches->filter(
            fn (SportMatch $match): bool => $match->status === SportMatch::STATUS_COMPLETED
                && in_array($match->phase, [
                    SportMatch::PHASE_MAIN,
                    SportMatch::PHASE_ROUND_ROBIN,
                ], true)
                && $match->home_team_id !== null
                && $match->away_team_id !== null
                && isset($table[$match->home_team_id], $table[$match->away_team_id]),
        );

        foreach ($eligibleMatches as $match) {
            $this->applyMatch($table, $match, $winPoints, $drawPoints, $lossPoints);
        }

        foreach ($table as &$row) {
            $row['point_diff'] = $row['points_for'] - $row['points_against'];
        }
        unset($row);

        $tieBreakers ??= SportEvent::TIE_BREAKERS;
        $orderedGroups = collect($table)
            ->groupBy(fn ($row) => (string) $row['points'])
            ->sortKeysUsing(fn ($a, $b) => ((float) $b) <=> ((float) $a))
            ->flatMap(fn (Collection $group) => $this->resolveGroup(
                $group->values(),
                $eligibleMatches,
                $tieBreakers,
                $winPoints,
                $drawPoints,
                $lossPoints,
            ))
            ->values();
        $position = 1;
        $tieNumber = 0;
        $result = [];

        foreach ($orderedGroups as $resolvedGroup) {
            /** @var Collection<int, array<string, mixed>> $rows */
            $rows = $resolvedGroup['rows'];
            $unresolved = $resolvedGroup['unresolved'] && $rows->count() > 1;
            $tieGroup = $unresolved ? 'tie-'.(++$tieNumber) : null;

            foreach ($rows as $offset => $row) {
                unset($row['_order']);
                $result[] = [
                    'rank' => $unresolved ? $position : $position + $offset,
                    ...$row,
                    'tie_group' => $tieGroup,
                    'is_tied' => $unresolved,
                ];
            }

            $position += $rows->count();
        }

        return $result;
    }

    /**
     * @param  Collection<int, SportTeam>  $participants
     * @return array<int, array<string, mixed>>
     */
    private function baseTable(Collection $participants): array
    {
        $table = [];

        foreach ($participants as $order => $participant) {
            $table[$participant->id] = [
                'team_id' => $participant->id,
                'team_name' => $participant->name,
                'logo_url' => PublicStoragePath::toUrl($participant->logo_path),
                'department' => $participant->department,
                'qualification_status' => $participant->qualification_status,
                'seed' => $participant->seed,
                'played' => 0,
                'wins' => 0,
                'losses' => 0,
                'draws' => 0,
                'points_for' => 0,
                'points_against' => 0,
                'point_diff' => 0,
                'points' => 0,
                '_order' => $order,
            ];
        }

        return $table;
    }

    /**
     * @param  array<int, array<string, mixed>>  $table
     */
    private function applyMatch(
        array &$table,
        SportMatch $match,
        int $winPoints,
        int $drawPoints,
        int $lossPoints,
    ): void {
        $homeScore = (int) ($match->home_score ?? 0);
        $awayScore = (int) ($match->away_score ?? 0);
        $home = &$table[$match->home_team_id];
        $away = &$table[$match->away_team_id];

        $details = $match->score_details;
        $boards = (is_array($details) && ! empty($details['boards'])) ? $details['boards'] : null;

        if ($boards) {
            $homeBoardWins = 0;
            $awayBoardWins = 0;
            $homeDrawPts = 0.0;
            $awayDrawPts = 0.0;

            foreach ($boards as $board) {
                $res = $board['result'] ?? 'pending';
                if ($res === '1-0') {
                    $homeBoardWins++;
                } elseif ($res === '0-1') {
                    $awayBoardWins++;
                } elseif ($res === '0.5-0.5') {
                    $homeDrawPts += 0.5;
                    $awayDrawPts += 0.5;
                }
            }

            $home['played']++;
            $away['played']++;
            $home['wins'] += $homeBoardWins;
            $home['losses'] += $awayBoardWins;
            $home['draws'] += $homeDrawPts;
            $away['wins'] += $awayBoardWins;
            $away['losses'] += $homeBoardWins;
            $away['draws'] += $awayDrawPts;

            $homeTotalPts = $homeBoardWins + $homeDrawPts;
            $awayTotalPts = $awayBoardWins + $awayDrawPts;

            $home['points_for'] += $homeTotalPts;
            $home['points_against'] += $awayTotalPts;
            $away['points_for'] += $awayTotalPts;
            $away['points_against'] += $homeTotalPts;

            $home['points'] += $homeTotalPts;
            $away['points'] += $awayTotalPts;

            unset($home, $away);

            return;
        }

        $homeScore = (int) ($match->home_score ?? 0);
        $awayScore = (int) ($match->away_score ?? 0);

        $home['played']++;
        $away['played']++;
        $home['points_for'] += $homeScore;
        $home['points_against'] += $awayScore;
        $away['points_for'] += $awayScore;
        $away['points_against'] += $homeScore;
        $winnerId = $match->winnerTeamId();

        if ($winnerId === null) {
            $home['draws']++;
            $away['draws']++;
            $home['points'] += $drawPoints;
            $away['points'] += $drawPoints;
        } elseif ($winnerId === $match->home_team_id) {
            $home['wins']++;
            $away['losses']++;
            $home['points'] += $winPoints;
            $away['points'] += $lossPoints;
        } else {
            $away['wins']++;
            $home['losses']++;
            $away['points'] += $winPoints;
            $home['points'] += $lossPoints;
        }

        unset($home, $away);
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $group
     * @param  Collection<int, SportMatch>  $matches
     * @param  list<string>  $tieBreakers
     * @return Collection<int, array{rows: Collection<int, array<string, mixed>>, unresolved: bool}>
     */
    private function resolveGroup(
        Collection $group,
        Collection $matches,
        array $tieBreakers,
        int $winPoints,
        int $drawPoints,
        int $lossPoints,
    ): Collection {
        if ($group->count() <= 1) {
            return collect([['rows' => $group, 'unresolved' => false]]);
        }

        foreach ($tieBreakers as $breakerIndex => $breaker) {
            if ($breaker === 'organizer_decision') {
                break;
            }

            $metrics = $breaker === 'head_to_head'
                ? $this->headToHeadMetrics(
                    $group->pluck('team_id')->all(),
                    $matches,
                    $winPoints,
                    $drawPoints,
                    $lossPoints,
                )
                : $group->mapWithKeys(
                    fn (array $row): array => [$row['team_id'] => $row[$breaker] ?? 0],
                )->all();
            $partitions = $group
                ->groupBy(fn (array $row): string => $this->metricKey($metrics[$row['team_id']] ?? 0))
                ->sortByDesc(fn (Collection $rows, string $key) => $this->metricSortValue($key))
                ->values();

            if ($partitions->count() === 1) {
                continue;
            }

            $remainingBreakers = array_slice($tieBreakers, $breakerIndex + 1);

            return $partitions->flatMap(fn (Collection $partition) => $this->resolveGroup(
                $partition->sortBy('_order')->values(),
                $matches,
                $remainingBreakers,
                $winPoints,
                $drawPoints,
                $lossPoints,
            ));
        }

        return collect([[
            'rows' => $group->sortBy('_order')->values(),
            'unresolved' => true,
        ]]);
    }

    /**
     * @param  list<int>  $teamIds
     * @param  Collection<int, SportMatch>  $matches
     * @return array<int, array{int, int, int}>
     */
    private function headToHeadMetrics(
        array $teamIds,
        Collection $matches,
        int $winPoints,
        int $drawPoints,
        int $lossPoints,
    ): array {
        $metrics = collect($teamIds)->mapWithKeys(
            fn (int $teamId): array => [$teamId => [0, 0, 0]],
        )->all();

        foreach ($matches as $match) {
            if (
                ! in_array($match->home_team_id, $teamIds, true)
                || ! in_array($match->away_team_id, $teamIds, true)
            ) {
                continue;
            }

            $homeScore = (int) ($match->home_score ?? 0);
            $awayScore = (int) ($match->away_score ?? 0);
            $winnerId = $match->winnerTeamId();
            $homePoints = $winnerId === null ? $drawPoints : ($winnerId === $match->home_team_id ? $winPoints : $lossPoints);
            $awayPoints = $winnerId === null ? $drawPoints : ($winnerId === $match->away_team_id ? $winPoints : $lossPoints);
            $metrics[$match->home_team_id][0] += $homePoints;
            $metrics[$match->home_team_id][1] += $homeScore - $awayScore;
            $metrics[$match->home_team_id][2] += $homeScore;
            $metrics[$match->away_team_id][0] += $awayPoints;
            $metrics[$match->away_team_id][1] += $awayScore - $homeScore;
            $metrics[$match->away_team_id][2] += $awayScore;
        }

        return $metrics;
    }

    private function metricKey(int|float|array $metric): string
    {
        return is_array($metric) ? implode(':', $metric) : (string) $metric;
    }

    /**
     * Convert scalar or tuple keys into a lexicographically sortable value.
     */
    private function metricSortValue(string $key): string
    {
        return collect(explode(':', $key))
            ->map(fn (string $value): string => sprintf('%012d', (int) round(((float) $value) * 10) + 1_000_000))
            ->implode(':');
    }
}
