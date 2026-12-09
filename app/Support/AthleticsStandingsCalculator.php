<?php

namespace App\Support;

use App\Models\AthleticsResult;
use App\Models\SportEvent;
use App\Models\SportTeam;
use Illuminate\Support\Collection;

/**
 * CSPC athletics standings calculated from the application's per-athlete results.
 *
 * Every athlete or relay team that competes earns sub-points for its department
 * (Proposal Page 13). Departments are ranked by total sub-points, men and women being
 * separate sport events, and ties for a general-points position call for a playoff.
 */
class AthleticsStandingsCalculator
{
    /**
     * Aggregate per-discipline subpoints into one representative row per department.
     * Missing core disciplines mark totals partial. A playoff place orders only
     * departments otherwise tied on total subpoints; unresolved top-three ties are
     * flagged for a playoff rather than silently resolved by representative team ID.
     * This calculation loads relationships but does not persist ranks or points.
     *
     * @return array{
     *     is_subpoint_sport: bool,
     *     is_athletics: bool,
     *     sport_type: string,
     *     tier_points: array<string, int>,
     *     divisions: list<string>,
     *     recorded_disciplines: list<string>,
     *     missing_core_disciplines: list<string>,
     *     is_partial: bool,
     *     division_results: array<string, array{
     *         first_team_id: int|null,
     *         second_team_id: int|null,
     *         third_team_id: int|null,
     *         points: array<int, int>,
     *         placings: list<array<string, mixed>>
     *     }>,
     *     department_totals: list<array<string, mixed>>,
     *     placements: array<int, int>
     * }
     */
    public function calculate(SportEvent $sportEvent): array
    {
        $sportEvent->loadMissing(['teams.competitionTeam', 'athleticsResults.team.competitionTeam', 'athleticsResults.member.student']);

        $disciplines = array_keys(CspcIntramuralsRules::ATHLETICS_DISCIPLINES);
        $departments = $this->departmentRows($sportEvent->teams);
        $divisionResults = [];

        $scored = $sportEvent->athleticsResults
            ->filter(fn (AthleticsResult $result): bool => array_key_exists($result->discipline, CspcIntramuralsRules::ATHLETICS_DISCIPLINES))
            ->groupBy('discipline');

        foreach ($disciplines as $discipline) {
            $divisionResults[$discipline] = [
                'first_team_id' => null,
                'second_team_id' => null,
                'third_team_id' => null,
                'points' => [],
                'placings' => [],
            ];

            foreach ($scored->get($discipline, collect())->sortBy(fn (AthleticsResult $r): int => $r->place ?? PHP_INT_MAX) as $result) {
                $key = $this->departmentKey($result->team);
                if (! isset($departments[$key])) {
                    continue;
                }

                $points = CspcIntramuralsRules::athleticsSubpoints($discipline, $result->place, $result->status);
                $representativeId = $departments[$key]['team_id'];
                $department = &$departments[$key];

                if ($result->hasCompeted()) {
                    $department['competed'] = true;
                }
                $department['subpoints'] += $points;
                $department['division_points'][$discipline] = ($department['division_points'][$discipline] ?? 0) + $points;
                $divisionResults[$discipline]['points'][$representativeId] = ($divisionResults[$discipline]['points'][$representativeId] ?? 0) + $points;

                if ($result->status === AthleticsResult::STATUS_FINISHED) {
                    match ($result->place) {
                        1 => $this->award($department, $divisionResults[$discipline], 'gold', 'first_team_id', $representativeId),
                        2 => $this->award($department, $divisionResults[$discipline], 'silver', 'second_team_id', $representativeId),
                        3 => $this->award($department, $divisionResults[$discipline], 'bronze', 'third_team_id', $representativeId),
                        default => null,
                    };
                }
                unset($department);

                $divisionResults[$discipline]['placings'][] = [
                    'result_id' => $result->id,
                    'place' => $result->place,
                    'status' => $result->status,
                    'mark' => $result->mark,
                    'athlete' => $result->member?->name ?: $result->member?->student?->name,
                    'department_code' => $departments[$key]['department_code'],
                    'team_name' => $departments[$key]['team_name'],
                    'logo_url' => $result->team->effectiveLogoUrl(),
                    'points' => $points,
                ];
            }
        }

        $playoffPlaces = $this->playoffPlaces($sportEvent);
        $ranked = $this->rank($sportEvent, $departments, $playoffPlaces);

        $recorded = $scored->keys()->values()->all();
        $recorded = array_values(array_filter($disciplines, fn (string $d): bool => in_array($d, $recorded, true)));
        $missingCore = array_values(array_diff(CspcIntramuralsRules::athleticsCoreDisciplines(), $recorded));

        $placements = [];
        foreach ($ranked as $row) {
            if ($row['competed']) {
                $placements[$row['team_id']] = $row['rank'];
            }
        }

        return [
            'is_subpoint_sport' => true,
            'is_athletics' => true,
            'sport_type' => $sportEvent->sport_type,
            'tier_points' => CspcIntramuralsRules::generalPointsTable($sportEvent->sport_type, $sportEvent->placement_points),
            'divisions' => $disciplines,
            'recorded_disciplines' => $recorded,
            'missing_core_disciplines' => $missingCore,
            'is_partial' => $missingCore !== [],
            'division_results' => $divisionResults,
            'department_totals' => $ranked,
            'placements' => $placements,
        ];
    }

    /**
     * Departments are one row per college, even though each college can hold several discipline entries.
     */
    public static function departmentKey(SportTeam $team): string
    {
        if ($team->competition_team_id && ($team->competitionTeam ?? null)) {
            $code = $team->competitionTeam->code ?: ($team->competitionTeam->department ?: $team->competitionTeam->name);

            return Departments::resolveCode($code) ?? strtoupper(trim($code));
        }

        $department = trim((string) $team->department);
        if ($department !== '') {
            return Departments::resolveCode($department) ?? strtoupper($department);
        }

        return strtoupper(trim((string) preg_replace('/\s*\([^)]*\)\s*$/', '', $team->name)));
    }

    /**
     * @param  Collection<int, SportTeam>  $teams
     * @return array<string, array<string, mixed>>
     */
    private function departmentRows(Collection $teams): array
    {
        $rows = [];

        foreach ($teams->sortBy('id') as $team) {
            $key = $this->departmentKey($team);
            if (isset($rows[$key])) {
                continue;
            }

            $label = ($team->competition_team_id && ($team->competitionTeam ?? null))
                ? $team->competitionTeam->name
                : Departments::label($key);

            $rows[$key] = [
                'team_id' => $team->id,
                'team_name' => $label,
                'department_code' => $key,
                'department_name' => $label,
                'subpoints' => 0,
                'rank' => 0,
                'general_points' => 0,
                'division_points' => [],
                'gold' => 0,
                'silver' => 0,
                'bronze' => 0,
                'competed' => false,
                'is_tied' => false,
                'playoff_required' => false,
                'playoff_place' => null,
            ];
        }

        return $rows;
    }

    /**
     * @param  array<string, mixed>  $department
     * @param  array<string, mixed>  $divisionResult
     */
    private function award(array &$department, array &$divisionResult, string $medal, string $podiumKey, int $teamId): void
    {
        $department[$medal]++;
        $divisionResult[$podiumKey] ??= $teamId;
    }

    /**
     * Best playoff place per department; a playoff only orders departments that are otherwise tied.
     *
     * @return array<string, int>
     */
    private function playoffPlaces(SportEvent $sportEvent): array
    {
        $places = [];

        $sportEvent->athleticsResults
            ->where('discipline', CspcIntramuralsRules::ATHLETICS_PLAYOFF)
            ->where('status', AthleticsResult::STATUS_FINISHED)
            ->whereNotNull('place')
            ->each(function (AthleticsResult $result) use (&$places): void {
                $key = $this->departmentKey($result->team);
                $places[$key] = min($places[$key] ?? PHP_INT_MAX, $result->place);
            });

        return $places;
    }

    /**
     * @param  array<string, array<string, mixed>>  $departments
     * @param  array<string, int>  $playoffPlaces
     * @return list<array<string, mixed>>
     */
    private function rank(SportEvent $sportEvent, array $departments, array $playoffPlaces): array
    {
        $competed = collect($departments)
            ->where('competed', true)
            ->map(function (array $row) use ($playoffPlaces): array {
                $row['playoff_place'] = $playoffPlaces[$row['department_code']] ?? null;

                return $row;
            })
            ->sort(fn (array $a, array $b): int => [$b['subpoints'], $a['playoff_place'] ?? PHP_INT_MAX, $a['team_id']]
                <=> [$a['subpoints'], $b['playoff_place'] ?? PHP_INT_MAX, $b['team_id']])
            ->values();

        $ranked = [];
        $previousKey = null;
        $previousRank = 0;

        foreach ($competed as $index => $row) {
            $key = $row['subpoints'].'|'.($row['playoff_place'] ?? 'none');
            $row['rank'] = $key === $previousKey ? $previousRank : $index + 1;
            $previousKey = $key;
            $previousRank = $row['rank'];
            $ranked[] = $row;
        }

        $rankCounts = array_count_values(array_column($ranked, 'rank'));
        foreach ($ranked as &$row) {
            $row['is_tied'] = $rankCounts[$row['rank']] > 1;
            $row['playoff_required'] = $row['is_tied'] && $row['rank'] <= 3;
            $row['general_points'] = CspcIntramuralsRules::getGeneralPoints($sportEvent->sport_type, $row['rank'], $sportEvent->placement_points);
        }
        unset($row);

        $withoutResults = collect($departments)
            ->where('competed', false)
            ->sortBy('team_name')
            ->map(function (array $row) use ($competed): array {
                $row['rank'] = $competed->count() + 1;

                return $row;
            })
            ->values()
            ->all();

        return [...$ranked, ...$withoutResults];
    }
}
