<?php

namespace App\Support;

use App\Models\CompetitionTeam;
use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use Illuminate\Support\Collection;

/**
 * Aggregate sport and cultural outcomes into declared-team/department tally payloads.
 * CSPC rules use general placement awards and subpoint sports; the generic path
 * combines league points with champion placement awards. Calculations load data
 * but do not finalize contests or persist rankings. Swiss sports are excluded.
 */
class DepartmentStandingsCalculator
{
    /**
     * Preset color themes and accents for departments.
     */
    public const DEPARTMENT_THEMES = [
        'CHS' => [
            'gradient' => 'from-purple-900/90 via-purple-700 to-indigo-900',
            'border_color' => 'border-purple-500/60',
            'bg_color' => 'bg-purple-900/40',
            'text_color' => 'text-purple-300',
            'accent_color' => '#a855f7',
        ],
        'CTHBM' => [
            'gradient' => 'from-emerald-900/90 via-emerald-700 to-teal-900',
            'border_color' => 'border-emerald-500/60',
            'bg_color' => 'bg-emerald-900/40',
            'text_color' => 'text-emerald-300',
            'accent_color' => '#22c55e',
        ],
        'CCS' => [
            'gradient' => 'from-amber-900/90 via-amber-600 to-yellow-800',
            'border_color' => 'border-amber-500/60',
            'bg_color' => 'bg-amber-900/40',
            'text_color' => 'text-amber-300',
            'accent_color' => '#eab308',
        ],
        'CAS' => [
            'gradient' => 'from-rose-900/90 via-red-700 to-rose-950',
            'border_color' => 'border-rose-500/60',
            'bg_color' => 'bg-rose-900/40',
            'text_color' => 'text-rose-300',
            'accent_color' => '#f43f5e',
        ],
        'CTDE' => [
            'gradient' => 'from-blue-900/90 via-blue-700 to-sky-950',
            'border_color' => 'border-blue-500/60',
            'bg_color' => 'bg-blue-900/40',
            'text_color' => 'text-blue-300',
            'accent_color' => '#3b82f6',
        ],
        'BUHI' => [
            'gradient' => 'from-pink-900/90 via-pink-700 to-fuchsia-950',
            'border_color' => 'border-pink-500/60',
            'bg_color' => 'bg-pink-900/40',
            'text_color' => 'text-pink-300',
            'accent_color' => '#ec4899',
        ],
        'CEA' => [
            'gradient' => 'from-slate-900/95 via-gray-800 to-zinc-950',
            'border_color' => 'border-slate-500/60',
            'bg_color' => 'bg-slate-900/40',
            'text_color' => 'text-slate-300',
            'accent_color' => '#64748b',
        ],
    ];

    /**
     * Fallback themes for custom teams (e.g. intra-department sportsfests).
     */
    public const GENERIC_THEMES = [
        [
            'gradient' => 'from-indigo-900/90 via-indigo-700 to-blue-950',
            'border_color' => 'border-indigo-500/60',
            'bg_color' => 'bg-indigo-900/40',
            'text_color' => 'text-indigo-300',
            'accent_color' => '#6366f1',
        ],
        [
            'gradient' => 'from-cyan-900/90 via-teal-700 to-blue-950',
            'border_color' => 'border-cyan-500/60',
            'bg_color' => 'bg-cyan-900/40',
            'text_color' => 'text-cyan-300',
            'accent_color' => '#06b6d4',
        ],
        [
            'gradient' => 'from-orange-900/90 via-amber-700 to-red-950',
            'border_color' => 'border-orange-500/60',
            'bg_color' => 'bg-orange-900/40',
            'text_color' => 'text-orange-300',
            'accent_color' => '#f97316',
        ],
        [
            'gradient' => 'from-violet-900/90 via-purple-700 to-fuchsia-950',
            'border_color' => 'border-violet-500/60',
            'bg_color' => 'bg-violet-900/40',
            'text_color' => 'text-violet-300',
            'accent_color' => '#8b5cf6',
        ],
        [
            'gradient' => 'from-emerald-900/90 via-teal-700 to-slate-950',
            'border_color' => 'border-emerald-500/60',
            'bg_color' => 'bg-emerald-900/40',
            'text_color' => 'text-emerald-300',
            'accent_color' => '#10b981',
        ],
    ];

    public function __construct(
        private readonly SportStandingsCalculator $sportCalculator = new SportStandingsCalculator,
        private readonly AthleticsStandingsCalculator $athleticsCalculator = new AthleticsStandingsCalculator,
    ) {}

    /**
     * Check if Overall Tally should be enabled for this event.
     */
    public function shouldShowOverallTally(Event $event): bool
    {
        $sportCount = $event->sportEvents()->where(fn ($query) => $query->whereNull('bracket_format')->orWhere('bracket_format', '!=', 'swiss'))->count();
        if (
            $event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025
            && ($sportCount > 0 || $event->culturalEvents()->exists())
        ) {
            return true;
        }

        $allowedDepartments = $event->allowed_departments ?? [];
        $isMultiDepartment = empty($allowedDepartments) || count($allowedDepartments) > 1;

        // Show overall tally if multiple departments are involved OR if it is a multi-sport competition
        if ($isMultiDepartment && $sportCount >= 1) {
            return true;
        }

        if ($sportCount > 1) {
            return true;
        }

        return false;
    }

    /**
     * Calculate overall department standings for an Event.
     *
     * @return array{
     *     event_id: int,
     *     event_title: string,
     *     is_intramurals: bool,
     *     last_updated: string,
     *     total_sports: int,
     *     departments: list<array<string, mixed>>
     * }|null
     */
    public function calculateForEvent(Event $event): ?array
    {
        if (! $this->shouldShowOverallTally($event)) {
            return null;
        }

        if ($event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025) {
            return $this->calculateOfficialIntramurals($event);
        }

        $event->loadMissing([
            'sportEvents.teams.competitionTeam',
            'sportEvents.matches.homeTeam',
            'sportEvents.matches.awayTeam',
            'sportEvents.champion',
        ]);

        $allowedDepartments = $event->allowed_departments ?? [];
        $isIntramurals = empty($allowedDepartments) || count($allowedDepartments) > 1;
        $scoringMode = $event->overall_scoring_mode === Event::SCORING_MODE_MEDALS
            ? Event::SCORING_MODE_MEDALS
            : Event::SCORING_MODE_PLACEMENT;

        $result = $this->calculateForSportEvents(
            $event->sportEvents,
            $event->id,
            $event->title,
            $isIntramurals,
            $scoringMode,
        );

        if (count($result['departments']) < 2) {
            return null;
        }

        return $result;
    }

    /**
     * Resolve the corresponding declared team for a sport team if available.
     *
     * @param  Collection<int, CompetitionTeam>  $declaredTeams
     */
    public function resolveDeclaredTeamForSportTeam(SportTeam $team, Collection $declaredTeams): ?CompetitionTeam
    {
        if ($declaredTeams->isEmpty()) {
            return null;
        }

        if ($team->competition_team_id !== null) {
            $found = $declaredTeams->firstWhere('id', $team->competition_team_id);
            if ($found) {
                return $found;
            }
        }

        if ($team->relationLoaded('competitionTeam') && $team->competitionTeam) {
            return $team->competitionTeam;
        }

        $cleanName = strtoupper(trim((string) preg_replace('/\s*\([^)]*\)\s*$/', '', $team->name)));
        $foundByName = $declaredTeams->first(fn (CompetitionTeam $dt): bool => strtoupper(trim($dt->name)) === $cleanName);
        if ($foundByName) {
            return $foundByName;
        }

        if (! empty($team->department)) {
            $deptClean = strtoupper(trim((string) $team->department));
            $foundByCode = $declaredTeams->first(fn (CompetitionTeam $dt): bool => ($dt->code !== null && strtoupper(trim($dt->code)) === $deptClean)
                || ($dt->department !== null && strtoupper(trim($dt->department)) === $deptClean)
            );
            if ($foundByCode) {
                return $foundByCode;
            }
        }

        return null;
    }

    /**
     * Resolve the corresponding declared team for a cultural contest entry if available.
     *
     * @param  Collection<int, CompetitionTeam>  $declaredTeams
     */
    public function resolveDeclaredTeamForCulturalEntry(CulturalEntry $entry, Collection $declaredTeams): ?CompetitionTeam
    {
        if ($declaredTeams->isEmpty()) {
            return null;
        }

        if ($entry->competition_team_id !== null) {
            $found = $declaredTeams->firstWhere('id', $entry->competition_team_id);
            if ($found) {
                return $found;
            }
        }

        if ($entry->relationLoaded('competitionTeam') && $entry->competitionTeam) {
            return $entry->competitionTeam;
        }

        $deptClean = strtoupper(trim((string) $entry->department));
        if ($deptClean !== '') {
            $foundByCode = $declaredTeams->first(fn (CompetitionTeam $dt): bool => ($dt->code !== null && strtoupper(trim($dt->code)) === $deptClean)
                || ($dt->department !== null && strtoupper(trim($dt->department)) === $deptClean)
                || strtoupper(trim($dt->name)) === $deptClean
            );
            if ($foundByCode) {
                return $foundByCode;
            }
        }

        if (! empty($entry->contestant_name)) {
            $contestantClean = strtoupper(trim((string) $entry->contestant_name));
            $foundByName = $declaredTeams->first(fn (CompetitionTeam $dt): bool => strtoupper(trim($dt->name)) === $contestantClean);
            if ($foundByName) {
                return $foundByName;
            }
        }

        return null;
    }

    /**
     * Calculate the CSPC tally from general placement points, ordered by points or medals.
     * Declared-team identity takes precedence over historical department/name fallbacks.
     * Unfinished sport/cultural categories mark the tally partial; athletics also
     * reports missing core disciplines. Display ranks here are sequential, unlike
     * the shared-rank cultural-only/subpoint calculators.
     *
     * @return array<string, mixed>
     */
    private function calculateOfficialIntramurals(Event $event): array
    {
        $event->loadMissing([
            'competitionTeams',
            'sportEvents.teams.competitionTeam',
            'sportEvents.matches',
            'sportEvents.athleticsResults.team.competitionTeam',
            'culturalEvents.entries.competitionTeam',
        ]);

        $declaredTeams = $event->competitionTeams ?? collect();
        $hasDeclaredTeams = $declaredTeams->isNotEmpty();

        /** @var array<string, array<string, mixed>> $departmentRows */
        $departmentRows = [];
        $athleticsPartial = false;

        if ($hasDeclaredTeams) {
            foreach ($declaredTeams->sortBy('id')->values() as $index => $declaredTeam) {
                $code = $declaredTeam->code ?: ($declaredTeam->department ?: $declaredTeam->name);
                $key = "declared_{$declaredTeam->id}";
                $departmentRows[$key] = $this->createOfficialDepartmentRow(
                    $code,
                    $declaredTeam->name,
                    $declaredTeam->logo_path,
                    $index,
                    $declaredTeam->color,
                );
            }
        }

        foreach ($event->sportEvents as $sportEvent) {
            if ($sportEvent->isSwiss()) {
                continue;
            }
            if (CspcIntramuralsRules::isAthletics($sportEvent->sport_type)) {
                $standings = $this->athleticsCalculator->calculate($sportEvent);
                $athleticsPartial = $athleticsPartial || $standings['is_partial'];

                foreach ($standings['department_totals'] as $total) {
                    $team = $sportEvent->teams->firstWhere('id', $total['team_id'] ?? null);
                    $declaredTeam = $team ? $this->resolveDeclaredTeamForSportTeam($team, $declaredTeams) : null;
                    $rowKey = $declaredTeam ? "declared_{$declaredTeam->id}" : $total['department_code'];

                    $departmentCode = $declaredTeam ? ($declaredTeam->code ?: ($declaredTeam->department ?: $declaredTeam->name)) : $total['department_code'];
                    $teamName = $declaredTeam ? $declaredTeam->name : Departments::label($departmentCode);

                    $departmentRows[$rowKey] ??= $this->createOfficialDepartmentRow(
                        $departmentCode,
                        $teamName,
                        $declaredTeam?->logo_path ?? $team?->logo_path,
                        count($departmentRows),
                        $declaredTeam?->color,
                    );
                    $rank = $total['competed'] ? $total['rank'] : null;

                    $departmentRows[$rowKey]['placement_points'] += $total['general_points'];
                    $departmentRows[$rowKey]['sports_breakdown'][] = [
                        'sport_event_id' => $sportEvent->id,
                        'sport_type' => $sportEvent->sport_type,
                        'team_name' => $total['team_name'],
                        'rank' => $rank,
                        'played' => 0,
                        'wins' => 0,
                        'points' => $total['general_points'],
                    ];
                    $this->incrementMedal($departmentRows[$rowKey], $rank);
                }

                continue;
            }

            if (CspcIntramuralsRules::isCombatWeightSport($sportEvent->sport_type)) {
                $combatFinalized = $this->sportPlacementsAreFinalized($sportEvent);

                foreach ($this->calculateSubpointStandings($sportEvent)['department_totals'] as $total) {
                    $team = $sportEvent->teams->firstWhere('id', $total['team_id'] ?? null);
                    $declaredTeam = $team ? $this->resolveDeclaredTeamForSportTeam($team, $declaredTeams) : null;
                    $rowKey = $declaredTeam ? "declared_{$declaredTeam->id}" : $total['department_code'];

                    $departmentCode = $declaredTeam ? ($declaredTeam->code ?: ($declaredTeam->department ?: $declaredTeam->name)) : $total['department_code'];
                    $teamName = $declaredTeam ? $declaredTeam->name : Departments::label($departmentCode);

                    $departmentRows[$rowKey] ??= $this->createOfficialDepartmentRow(
                        $departmentCode,
                        $teamName,
                        $declaredTeam?->logo_path ?? $team?->logo_path,
                        count($departmentRows),
                        $declaredTeam?->color,
                    );
                    $rank = $total['competed'] ? $total['rank'] : null;
                    $points = $combatFinalized && $total['competed'] ? $total['general_points'] : 0;

                    $departmentRows[$rowKey]['placement_points'] += $points;
                    $departmentRows[$rowKey]['sports_breakdown'][] = [
                        'sport_event_id' => $sportEvent->id,
                        'sport_type' => $sportEvent->sport_type,
                        'team_name' => $total['team_name'],
                        'rank' => $combatFinalized ? $rank : null,
                        'played' => 0,
                        'wins' => 0,
                        'points' => $points,
                    ];
                    if ($combatFinalized) {
                        $this->incrementMedal($departmentRows[$rowKey], $rank);
                    }
                }

                continue;
            }

            $placements = $this->officialSportPlacements($sportEvent);
            $placementsFinalized = $this->sportPlacementsAreFinalized($sportEvent);

            foreach ($sportEvent->teams as $team) {
                $declaredTeam = $this->resolveDeclaredTeamForSportTeam($team, $declaredTeams);
                $rowKey = $declaredTeam ? "declared_{$declaredTeam->id}" : $this->resolveDepartmentKey($team);

                $departmentCode = $declaredTeam ? ($declaredTeam->code ?: ($declaredTeam->department ?: $declaredTeam->name)) : $this->resolveDepartmentKey($team);
                $teamName = $declaredTeam ? $declaredTeam->name : Departments::label($departmentCode);

                $departmentRows[$rowKey] ??= $this->createOfficialDepartmentRow(
                    $departmentCode,
                    $teamName,
                    $declaredTeam?->logo_path ?? $team->logo_path,
                    count($departmentRows),
                    $declaredTeam?->color,
                );
                $rank = $placements[$team->id] ?? null;
                $points = $placementsFinalized
                    ? CspcIntramuralsRules::getGeneralPoints(
                        $sportEvent->sport_type,
                        $rank ?? PHP_INT_MAX,
                        $sportEvent->placement_points,
                    )
                    : 0;

                $departmentRows[$rowKey]['placement_points'] += $points;
                $departmentRows[$rowKey]['sports_breakdown'][] = [
                    'sport_event_id' => $sportEvent->id,
                    'sport_type' => $sportEvent->sport_type,
                    'team_name' => $team->name,
                    'rank' => $rank,
                    'played' => 0,
                    'wins' => 0,
                    'points' => $points,
                ];
                $this->incrementMedal($departmentRows[$rowKey], $rank);
            }
        }

        foreach ($event->culturalEvents as $culturalEvent) {
            $culturalFinalized = $this->culturalPlacementsAreFinalized($culturalEvent);

            foreach ($culturalEvent->entries as $entry) {
                $declaredTeam = $this->resolveDeclaredTeamForCulturalEntry($entry, $declaredTeams);
                $fallbackCode = Departments::resolveCode($entry->department)
                    ?? strtoupper(trim((string) $entry->department));
                $rowKey = $declaredTeam ? "declared_{$declaredTeam->id}" : $fallbackCode;

                $departmentCode = $declaredTeam ? ($declaredTeam->code ?: ($declaredTeam->department ?: $declaredTeam->name)) : $fallbackCode;
                $teamName = $declaredTeam ? $declaredTeam->name : Departments::label($departmentCode);

                $departmentRows[$rowKey] ??= $this->createOfficialDepartmentRow(
                    $departmentCode,
                    $teamName,
                    $declaredTeam?->logo_path,
                    count($departmentRows),
                    $declaredTeam?->color,
                );
                $rank = $culturalFinalized ? $entry->rank : null;
                $points = $entry->resultPoints($culturalEvent);

                $departmentRows[$rowKey]['placement_points'] += $points;
                $departmentRows[$rowKey]['sports_breakdown'][] = [
                    'sport_event_id' => $culturalEvent->id,
                    'sport_type' => $culturalEvent->cultural_type,
                    'team_name' => $entry->contestant_name ?: $teamName,
                    'rank' => $rank,
                    'played' => 0,
                    'wins' => 0,
                    'points' => $points,
                ];
                $this->incrementMedal($departmentRows[$rowKey], $rank);
            }
        }

        $scoringMode = $event->overall_scoring_mode === Event::SCORING_MODE_MEDALS
            ? Event::SCORING_MODE_MEDALS
            : Event::SCORING_MODE_PLACEMENT;

        $sortCriteria = $scoringMode === Event::SCORING_MODE_MEDALS
            ? [
                ['gold_medals', 'desc'],
                ['silver_medals', 'desc'],
                ['bronze_medals', 'desc'],
                ['total_points', 'desc'],
            ]
            : [
                ['total_points', 'desc'],
                ['gold_medals', 'desc'],
                ['silver_medals', 'desc'],
                ['bronze_medals', 'desc'],
            ];

        $departments = collect($departmentRows)
            ->map(function (array $row): array {
                $row['total_points'] = $row['placement_points'];
                $row['recent_points_change'] = $row['total_points'];

                return $row;
            })
            ->sortBy($sortCriteria)
            ->values()
            ->map(function (array $row, int $index): array {
                $row['rank'] = $index + 1;
                $row['trend'] = 'same';

                return $row;
            })
            ->all();

        return [
            'event_id' => $event->id,
            'event_title' => $event->title,
            'is_intramurals' => true,
            'overall_scoring_mode' => $scoringMode,
            'is_partial' => $athleticsPartial
                || $event->sportEvents->contains(fn (SportEvent $sportEvent): bool => ! $sportEvent->isSwiss() && ! $this->sportPlacementsAreFinalized($sportEvent))
                || $event->culturalEvents->contains(fn (CulturalEvent $culturalEvent): bool => ! $this->culturalPlacementsAreFinalized($culturalEvent)),
            'last_updated' => now()->format('F j, Y (g:i a)'),
            'total_sports' => $event->sportEvents->reject(fn (SportEvent $sportEvent): bool => $sportEvent->isSwiss())->count() + $event->culturalEvents->count(),
            'departments' => $departments,
        ];
    }

    /**
     * Department tally for cultural contests only (results-based, no sports).
     * Count entries immediately but award points/medals only after category finalization.
     * Equal point/medal signatures share a rank; team names stabilize display order.
     *
     * @return array{
     *     event_id: int,
     *     contests_total: int,
     *     contests_finalized: int,
     *     is_partial: bool,
     *     departments: list<array{
     *         department_code: string,
     *         team_name: string,
     *         accent_color: string|null,
     *         points: int,
     *         gold_medals: int,
     *         silver_medals: int,
     *         bronze_medals: int,
     *         contests_entered: int,
     *         rank: int
     *     }>
     * }
     */
    public function calculateCulturalForEvent(Event $event): array
    {
        $event->loadMissing(['competitionTeams', 'culturalEvents.entries.competitionTeam']);

        $declaredTeams = $event->competitionTeams ?? collect();
        $hasDeclaredTeams = $declaredTeams->isNotEmpty();

        $rows = [];
        $contestsFinalized = 0;

        if ($hasDeclaredTeams) {
            foreach ($declaredTeams->sortBy('id')->values() as $declaredTeam) {
                $code = $declaredTeam->code ?: ($declaredTeam->department ?: $declaredTeam->name);
                $key = "declared_{$declaredTeam->id}";
                $rows[$key] = [
                    'department_code' => $code,
                    'team_name' => $declaredTeam->name,
                    'accent_color' => $declaredTeam->color ?? (self::DEPARTMENT_THEMES[$code]['accent_color'] ?? null),
                    'points' => 0,
                    'gold_medals' => 0,
                    'silver_medals' => 0,
                    'bronze_medals' => 0,
                    'contests_entered' => 0,
                ];
            }
        }

        foreach ($event->culturalEvents as $culturalEvent) {
            $finalized = $this->culturalPlacementsAreFinalized($culturalEvent);

            if ($finalized) {
                $contestsFinalized++;
            }

            foreach ($culturalEvent->entries as $entry) {
                $declaredTeam = $this->resolveDeclaredTeamForCulturalEntry($entry, $declaredTeams);
                $fallbackCode = Departments::resolveCode($entry->department)
                    ?? strtoupper(trim((string) $entry->department));
                $key = $declaredTeam ? "declared_{$declaredTeam->id}" : $fallbackCode;

                $departmentCode = $declaredTeam
                    ? ($declaredTeam->code ?: ($declaredTeam->department ?: $declaredTeam->name))
                    : $fallbackCode;
                $teamName = $declaredTeam ? $declaredTeam->name : Departments::label($departmentCode);

                $rows[$key] ??= [
                    'department_code' => $departmentCode,
                    'team_name' => $teamName,
                    'accent_color' => $declaredTeam?->color ?? (self::DEPARTMENT_THEMES[$departmentCode]['accent_color'] ?? null),
                    'points' => 0,
                    'gold_medals' => 0,
                    'silver_medals' => 0,
                    'bronze_medals' => 0,
                    'contests_entered' => 0,
                ];

                $rows[$key]['contests_entered']++;

                if (! $finalized) {
                    continue;
                }

                $rows[$key]['points'] += $entry->resultPoints($culturalEvent);
                $this->incrementMedal($rows[$key], $entry->rank);
            }
        }

        $scoringMode = $event->overall_scoring_mode === Event::SCORING_MODE_MEDALS
            ? Event::SCORING_MODE_MEDALS
            : Event::SCORING_MODE_PLACEMENT;

        $sortCriteria = $scoringMode === Event::SCORING_MODE_MEDALS
            ? [
                ['gold_medals', 'desc'],
                ['silver_medals', 'desc'],
                ['bronze_medals', 'desc'],
                ['points', 'desc'],
                ['team_name', 'asc'],
            ]
            : [
                ['points', 'desc'],
                ['gold_medals', 'desc'],
                ['silver_medals', 'desc'],
                ['bronze_medals', 'desc'],
                ['team_name', 'asc'],
            ];

        $sorted = collect($rows)
            ->sortBy($sortCriteria)
            ->values();

        $previous = null;
        $previousRank = 0;
        $departments = $sorted
            ->map(function (array $row, int $index) use (&$previous, &$previousRank): array {
                $signature = [$row['points'], $row['gold_medals'], $row['silver_medals'], $row['bronze_medals']];
                $previousRank = $signature === $previous ? $previousRank : $index + 1;
                $previous = $signature;
                $row['rank'] = $previousRank;

                return $row;
            })
            ->all();

        return [
            'event_id' => $event->id,
            'overall_scoring_mode' => $scoringMode,
            'contests_total' => $event->culturalEvents->count(),
            'contests_finalized' => $contestsFinalized,
            'is_partial' => $contestsFinalized < $event->culturalEvents->count(),
            'departments' => $departments,
        ];
    }

    /**
     * @return array<int, int>
     */
    private function officialSportPlacements(SportEvent $sportEvent): array
    {
        if (! $this->sportPlacementsAreFinalized($sportEvent)) {
            return [];
        }

        $lower = strtolower($sportEvent->sport_type);
        if (
            str_contains($lower, 'taekwondo')
            || str_contains($lower, 'arnis')
        ) {
            $subpointPlacements = $this->subpointPlacements($sportEvent);
            if ($subpointPlacements !== []) {
                return $subpointPlacements;
            }
        }

        if ($sportEvent->bracket_format === 'round_robin' && ! $sportEvent->hasPlayoffs()) {
            return collect($this->sportCalculator->calculate(
                $sportEvent->teams,
                $sportEvent->matches,
                (int) $sportEvent->win_points,
                (int) $sportEvent->draw_points,
                (int) $sportEvent->loss_points,
                $sportEvent->tie_breakers,
            ))->mapWithKeys(
                fn (array $standing): array => [$standing['team_id'] => $standing['rank']],
            )->all();
        }

        $placements = [];
        if ($sportEvent->champion_team_id !== null) {
            $placements[$sportEvent->champion_team_id] = 1;
        }

        $final = $sportEvent->matches
            ->where('status', SportMatch::STATUS_COMPLETED)
            ->filter(fn (SportMatch $match): bool => in_array($match->phase, [
                SportMatch::PHASE_GRAND_FINAL_RESET,
                SportMatch::PHASE_GRAND_FINAL,
                SportMatch::PHASE_WINNERS_BRACKET,
                SportMatch::PHASE_MAIN,
            ], true))
            ->sortByDesc(fn (SportMatch $match): string => sprintf('%05d-%010d', $match->round, $match->id))
            ->first(fn (SportMatch $match): bool => $match->winner_to_match_id === null
                && $match->home_team_id !== null
                && $match->away_team_id !== null);

        if ($final?->loserTeamId() !== null) {
            $placements[$final->loserTeamId()] = 2;
        }

        $thirdPlace = $sportEvent->matches
            ->where('phase', SportMatch::PHASE_THIRD_PLACE)
            ->where('status', SportMatch::STATUS_COMPLETED)
            ->sortByDesc('id')
            ->first();
        if ($thirdPlace?->winnerTeamId() !== null) {
            $placements[$thirdPlace->winnerTeamId()] = 3;
        }

        return $placements;
    }

    private function sportPlacementsAreFinalized(SportEvent $sportEvent): bool
    {
        if (CspcIntramuralsRules::isAthletics($sportEvent->sport_type)) {
            return $sportEvent->athleticsResults->isNotEmpty();
        }

        $countedMatches = $sportEvent->matches->whereNotIn('status', [
            SportMatch::STATUS_CANCELLED,
        ]);

        if ($sportEvent->bracket_format === 'round_robin' && ! $sportEvent->hasPlayoffs()) {
            return $countedMatches->isNotEmpty()
                && $countedMatches->every(
                    fn (SportMatch $match): bool => $match->status === SportMatch::STATUS_COMPLETED,
                );
        }

        $lower = strtolower($sportEvent->sport_type);
        if (
            str_contains($lower, 'taekwondo')
            || str_contains($lower, 'arnis')
        ) {
            return $countedMatches->isNotEmpty()
                && $countedMatches->every(
                    fn (SportMatch $match): bool => $match->status === SportMatch::STATUS_COMPLETED,
                );
        }

        return $sportEvent->champion_team_id !== null;
    }

    /**
     * Check if a cultural event contest has finalized placements.
     */
    public function culturalPlacementsAreFinalized(CulturalEvent $culturalEvent): bool
    {
        return $culturalEvent->isFinalized();
    }

    /**
     * @return array<int, int>
     */
    private function subpointPlacements(SportEvent $sportEvent): array
    {
        return $this->calculateSubpointStandings($sportEvent)['placements'];
    }

    /**
     * Calculate detailed subpoint standings and breakdown across divisions/disciplines.
     * Athletics delegates to per-athlete results. Combat uses completed division
     * brackets to aggregate participation/podium subpoints, then ranks departments
     * by subpoints and medals. The result may remain provisional while fixtures run;
     * this method does not decide whether the overall tally may award final points.
     *
     * @return array{
     *     is_subpoint_sport: bool,
     *     divisions: list<string>,
     *     division_results: array<string, array{
     *         first_team_id: int|null,
     *         second_team_id: int|null,
     *         third_team_id: int|null,
     *         points: array<int, int>
     *     }>,
     *     department_totals: list<array{
     *         team_id: int,
     *         team_name: string,
     *         department_code: string,
     *         department_name: string,
     *         subpoints: int,
     *         rank: int,
     *         general_points: int,
     *         division_points: array<string, int>,
     *         gold: int,
     *         silver: int,
     *         bronze: int
     *     }>,
     *     placements: array<int, int>
     * }
     */
    public function calculateSubpointStandings(SportEvent $sportEvent): array
    {
        if (! CspcIntramuralsRules::isSubpointSport($sportEvent->sport_type)) {
            return [
                'is_subpoint_sport' => false,
                'divisions' => [],
                'division_results' => [],
                'department_totals' => [],
                'placements' => [],
            ];
        }

        if (CspcIntramuralsRules::isAthletics($sportEvent->sport_type)) {
            return $this->athleticsCalculator->calculate($sportEvent);
        }

        $sportEvent->loadMissing(['teams.competitionTeam', 'teams.memberships.student', 'matches']);

        $divisions = CspcIntramuralsRules::divisionsForSport($sportEvent->sport_type);

        $departmentOf = [];
        $representatives = [];
        foreach ($sportEvent->teams->sortBy('id') as $team) {
            $key = AthleticsStandingsCalculator::departmentKey($team);
            $departmentOf[$team->id] = $key;
            $representatives[$key] ??= $team->id;
        }

        $matches = $sportEvent->matches
            ->where('status', SportMatch::STATUS_COMPLETED)
            ->filter(fn (SportMatch $match): bool => ! empty($match->score_details['division'] ?? null))
            ->groupBy(fn (SportMatch $match): string => (string) $match->score_details['division']);

        $departments = [];
        foreach ($representatives as $key => $representativeId) {
            $repTeam = $sportEvent->teams->firstWhere('id', $representativeId);
            $label = ($repTeam && $repTeam->competition_team_id && ($repTeam->competitionTeam ?? null))
                ? $repTeam->competitionTeam->name
                : Departments::label($key);

            $departments[$key] = [
                'team_id' => $representativeId,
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
            ];
        }

        $divisionResults = [];

        foreach ($divisions as $division) {
            $categoryMatches = $matches->get($division, collect());
            $catPoints = [];
            $firstTeamId = null;
            $secondTeamId = null;
            $thirdTeamId = null;

            if ($categoryMatches->isNotEmpty()) {
                foreach ($categoryMatches as $match) {
                    foreach (array_filter([$match->home_team_id, $match->away_team_id]) as $teamId) {
                        $catPoints[$teamId] = CspcIntramuralsRules::SUBPOINTS_COMBAT_CATEGORY['participation'];
                    }
                }
                $final = $categoryMatches
                    ->filter(fn (SportMatch $match): bool => $match->phase !== SportMatch::PHASE_THIRD_PLACE)
                    ->sortByDesc(fn (SportMatch $match): string => sprintf('%05d-%010d', $match->round, $match->id))
                    ->first(fn (SportMatch $match): bool => $match->winner_to_match_id === null);

                if ($final?->winnerTeamId() !== null) {
                    $firstTeamId = $final->winnerTeamId();
                    $catPoints[$firstTeamId] = CspcIntramuralsRules::SUBPOINTS_COMBAT_CATEGORY['first'];
                }
                if ($final?->loserTeamId() !== null) {
                    $secondTeamId = $final->loserTeamId();
                    $catPoints[$secondTeamId] = CspcIntramuralsRules::SUBPOINTS_COMBAT_CATEGORY['second'];
                }
                $thirdPlace = $categoryMatches->first(
                    fn (SportMatch $match): bool => $match->phase === SportMatch::PHASE_THIRD_PLACE,
                );
                if ($thirdPlace?->winnerTeamId() !== null) {
                    $thirdTeamId = $thirdPlace->winnerTeamId();
                    $catPoints[$thirdTeamId] = CspcIntramuralsRules::SUBPOINTS_COMBAT_CATEGORY['third'];
                }
            }

            $placings = [];
            $departmentPoints = [];
            arsort($catPoints);
            foreach ($catPoints as $teamId => $points) {
                $key = $departmentOf[$teamId] ?? null;
                if ($key === null) {
                    continue;
                }

                $team = $sportEvent->teams->firstWhere('id', $teamId);
                $place = match ($teamId) {
                    $firstTeamId => 1,
                    $secondTeamId => 2,
                    $thirdTeamId => 3,
                    default => null,
                };
                $department = &$departments[$key];
                $department['competed'] = true;
                $department['subpoints'] += $points;
                $department['division_points'][$division] = ($department['division_points'][$division] ?? 0) + $points;
                match ($place) {
                    1 => $department['gold']++,
                    2 => $department['silver']++,
                    3 => $department['bronze']++,
                    default => null,
                };
                unset($department);

                $representativeId = $representatives[$key];
                $departmentPoints[$representativeId] = ($departmentPoints[$representativeId] ?? 0) + $points;
                $placings[] = [
                    'place' => $place,
                    'athlete' => $this->entryAthleteName($team),
                    'department_code' => $key,
                    'team_name' => $departments[$key]['team_name'],
                    'points' => $points,
                ];
            }

            $divisionResults[$division] = [
                'first_team_id' => $firstTeamId !== null ? ($representatives[$departmentOf[$firstTeamId] ?? ''] ?? null) : null,
                'second_team_id' => $secondTeamId !== null ? ($representatives[$departmentOf[$secondTeamId] ?? ''] ?? null) : null,
                'third_team_id' => $thirdTeamId !== null ? ($representatives[$departmentOf[$thirdTeamId] ?? ''] ?? null) : null,
                'points' => $departmentPoints,
                'placings' => $placings,
            ];
        }

        $ranked = $this->rankCombatDepartments($sportEvent, $departments);

        $placements = [];
        foreach ($ranked as $row) {
            if ($row['competed']) {
                $placements[$row['team_id']] = $row['rank'];
            }
        }

        return [
            'is_subpoint_sport' => true,
            'sport_type' => $sportEvent->sport_type,
            'tier_points' => CspcIntramuralsRules::generalPointsTable($sportEvent->sport_type, $sportEvent->placement_points),
            'divisions' => $divisions,
            'division_results' => $divisionResults,
            'department_totals' => $ranked,
            'placements' => $placements,
        ];
    }

    /**
     * Departments ranked by sub-points, then gold, silver and bronze. Departments that are level on
     * every count share a rank and are flagged for a playoff when the tie touches the podium.
     *
     * @param  array<string, array<string, mixed>>  $departments
     * @return list<array<string, mixed>>
     */
    private function rankCombatDepartments(SportEvent $sportEvent, array $departments): array
    {
        $competed = collect($departments)
            ->where('competed', true)
            ->sort(fn (array $a, array $b): int => [$b['subpoints'], $b['gold'], $b['silver'], $b['bronze'], $a['team_id']]
                <=> [$a['subpoints'], $a['gold'], $a['silver'], $a['bronze'], $b['team_id']])
            ->values();

        $ranked = [];
        $previousKey = null;
        $previousRank = 0;

        foreach ($competed as $index => $row) {
            $key = "{$row['subpoints']}|{$row['gold']}|{$row['silver']}|{$row['bronze']}";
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

    private function entryAthleteName(?SportTeam $team): ?string
    {
        if ($team === null) {
            return null;
        }

        foreach ($team->memberships as $member) {
            $name = trim((string) ($member->name ?: $member->student?->name));
            if ($name !== '' && strtoupper($name) !== 'TBD') {
                return $name;
            }
        }

        return null;
    }

    /**
     * @return array<string, mixed>
     */
    private function createOfficialDepartmentRow(
        string $departmentCode,
        string $teamName,
        ?string $logoPath,
        int $index,
        ?string $customColor = null,
    ): array {
        $theme = self::DEPARTMENT_THEMES[$departmentCode]
            ?? self::GENERIC_THEMES[$index % count(self::GENERIC_THEMES)];

        if ($customColor) {
            $theme['accent_color'] = $customColor;
        }

        return [
            'department_code' => $departmentCode,
            'team_name' => $teamName,
            'logo_url' => PublicStoragePath::toUrl($logoPath),
            'played' => 0,
            'wins' => 0,
            'losses' => 0,
            'draws' => 0,
            'points_for' => 0,
            'points_against' => 0,
            'point_diff' => 0,
            'match_points' => 0,
            'placement_points' => 0,
            'total_points' => 0,
            'recent_points_change' => 0,
            'gold_medals' => 0,
            'silver_medals' => 0,
            'bronze_medals' => 0,
            'sports_breakdown' => [],
            ...$theme,
        ];
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function incrementMedal(array &$row, ?int $rank): void
    {
        if ($rank === 1) {
            $row['gold_medals']++;
        } elseif ($rank === 2) {
            $row['silver_medals']++;
        } elseif ($rank === 3) {
            $row['bronze_medals']++;
        }
    }

    /**
     * Calculate overall standings across a collection of sport sub-events.
     * Exclude Swiss sports, sum league points, and add general points for recorded
     * champions; other podium placements contribute medals. recent_points_change
     * repeats current totals and trend is presentation-derived, not a historical diff.
     *
     * @param  Collection<int, SportEvent>  $sportEvents
     * @return array{
     *     event_id: int|null,
     *     event_title: string|null,
     *     is_intramurals: bool,
     *     last_updated: string,
     *     total_sports: int,
     *     departments: list<array<string, mixed>>
     * }
     */
    public function calculateForSportEvents(
        Collection $sportEvents,
        ?int $eventId = null,
        ?string $eventTitle = null,
        bool $isIntramurals = true,
        string $overallScoringMode = Event::SCORING_MODE_PLACEMENT,
    ): array {
        /** @var array<string, array<string, mixed>> $deptMap */
        $deptMap = [];

        $sportEvents = $sportEvents->reject(fn (SportEvent $sportEvent): bool => $sportEvent->isSwiss());
        foreach ($sportEvents as $sportEvent) {
            $winPoints = (int) $sportEvent->win_points;
            $drawPoints = (int) $sportEvent->draw_points;
            $lossPoints = (int) $sportEvent->loss_points;

            // Compute sub-sport standings
            $subStandings = $this->sportCalculator->calculate(
                $sportEvent->teams,
                $sportEvent->matches,
                $winPoints,
                $drawPoints,
                $lossPoints,
                $sportEvent->tie_breakers,
            );

            // Map team ID to standing row
            $teamStandings = collect($subStandings)->keyBy('team_id');
            $placements = $this->officialSportPlacements($sportEvent);

            foreach ($sportEvent->teams as $team) {
                $deptKey = $this->resolveDepartmentKey($team, $isIntramurals);
                $standing = $teamStandings->get($team->id);

                if (! isset($deptMap[$deptKey])) {
                    $deptMap[$deptKey] = $this->createBaseDepartmentRow($deptKey, $team, count($deptMap));
                }

                $row = &$deptMap[$deptKey];

                if ($standing !== null) {
                    $row['played'] += (int) ($standing['played'] ?? 0);
                    $row['wins'] += (int) ($standing['wins'] ?? 0);
                    $row['losses'] += (int) ($standing['losses'] ?? 0);
                    $row['draws'] += (int) ($standing['draws'] ?? 0);
                    $row['points_for'] += (int) ($standing['points_for'] ?? 0);
                    $row['points_against'] += (int) ($standing['points_against'] ?? 0);
                    $row['match_points'] += (int) ($standing['points'] ?? 0);

                    // Sport breakdown details
                    $row['sports_breakdown'][] = [
                        'sport_event_id' => $sportEvent->id,
                        'sport_type' => $sportEvent->sport_type,
                        'team_name' => $team->name,
                        'rank' => $standing['rank'] ?? null,
                        'played' => $standing['played'] ?? 0,
                        'wins' => $standing['wins'] ?? 0,
                        'points' => $standing['points'] ?? 0,
                    ];
                }

                $placementRank = $placements[$team->id] ?? null;

                // Check for Champion / Runner-up medals & official general points
                if ($sportEvent->champion_team_id !== null && $sportEvent->champion_team_id === $team->id) {
                    $row['gold_medals']++;
                    $row['placement_points'] += CspcIntramuralsRules::getGeneralPoints($sportEvent->sport_type, 1, $sportEvent->placement_points);
                } elseif ($placementRank !== null) {
                    $this->incrementMedal($row, $placementRank);
                }

                unset($row);
            }
        }

        // Calculate total points, point diff, and sort
        $departments = collect($deptMap)->map(function (array $dept): array {
            $dept['point_diff'] = $dept['points_for'] - $dept['points_against'];
            $dept['total_points'] = $dept['match_points'] + $dept['placement_points'];
            $dept['recent_points_change'] = $dept['total_points'];

            return $dept;
        })
            ->sort(function (array $a, array $b) use ($overallScoringMode): int {
                if ($overallScoringMode === Event::SCORING_MODE_MEDALS) {
                    if ($a['gold_medals'] !== $b['gold_medals']) {
                        return $b['gold_medals'] <=> $a['gold_medals'];
                    }
                    if ($a['silver_medals'] !== $b['silver_medals']) {
                        return $b['silver_medals'] <=> $a['silver_medals'];
                    }
                    if ($a['bronze_medals'] !== $b['bronze_medals']) {
                        return $b['bronze_medals'] <=> $a['bronze_medals'];
                    }
                }

                if ($a['total_points'] !== $b['total_points']) {
                    return $b['total_points'] <=> $a['total_points'];
                }
                if ($a['gold_medals'] !== $b['gold_medals']) {
                    return $b['gold_medals'] <=> $a['gold_medals'];
                }
                if ($a['point_diff'] !== $b['point_diff']) {
                    return $b['point_diff'] <=> $a['point_diff'];
                }

                return $b['wins'] <=> $a['wins'];
            })
            ->values();

        // Assign ranks and trends
        $rankedDepartments = $departments->map(function (array $dept, int $index): array {
            $dept['rank'] = $index + 1;
            $dept['trend'] = $index === 0 ? 'up' : ($index < 5 ? 'up' : 'same');

            return $dept;
        })->all();

        return [
            'event_id' => $eventId,
            'event_title' => $eventTitle,
            'is_intramurals' => $isIntramurals,
            'overall_scoring_mode' => $overallScoringMode,
            'last_updated' => now()->format('F j, Y (g:i a)'),
            'total_sports' => $sportEvents->count(),
            'departments' => $rankedDepartments,
        ];
    }

    /**
     * Resolve unique entity identifier key for grouping.
     */
    public function resolveDepartmentKey(SportTeam $team, bool $isIntramurals = true): string
    {
        if ($team->competition_team_id && ($team->competitionTeam ?? null)) {
            $code = $team->competitionTeam->code ?: ($team->competitionTeam->department ?: $team->competitionTeam->name);

            return Departments::resolveCode($code) ?? strtoupper(trim($code));
        }

        if ($isIntramurals && ! empty($team->department)) {
            $code = strtoupper(trim($team->department));

            return Departments::resolveCode($code) ?? $code;
        }

        // Intra-department / Sportsfest: group by user-input team name
        return strtoupper(trim($team->name));
    }

    /**
     * Initialize base row structure for a department/team entity.
     *
     * @return array<string, mixed>
     */
    private function createBaseDepartmentRow(string $key, SportTeam $team, int $index = 0): array
    {
        $declared = ($team->competition_team_id && ($team->competitionTeam ?? null))
            ? $team->competitionTeam
            : null;

        // 100% User-entered team name
        $displayName = $declared ? $declared->name : trim($team->name);

        $deptCode = $declared
            ? ($declared->code ?: ($declared->department ?: $declared->name))
            : (! empty($team->department)
                ? (Departments::resolveCode($team->department) ?? strtoupper(trim($team->department)))
                : $key);

        $theme = self::DEPARTMENT_THEMES[$deptCode]
            ?? self::GENERIC_THEMES[$index % count(self::GENERIC_THEMES)];

        if ($declared?->color) {
            $theme['accent_color'] = $declared->color;
        }

        $logoUrl = PublicStoragePath::toUrl($declared?->logo_path ?? $team->logo_path);

        return [
            'department_code' => $deptCode,
            'team_name' => $displayName,
            'logo_url' => $logoUrl,
            'played' => 0,
            'wins' => 0,
            'losses' => 0,
            'draws' => 0,
            'points_for' => 0,
            'points_against' => 0,
            'point_diff' => 0,
            'match_points' => 0,
            'placement_points' => 0,
            'total_points' => 0,
            'gold_medals' => 0,
            'silver_medals' => 0,
            'bronze_medals' => 0,
            'gradient' => $theme['gradient'] ?? 'from-slate-800 via-gray-800 to-zinc-900',
            'border_color' => $theme['border_color'] ?? 'border-slate-600/50',
            'bg_color' => $theme['bg_color'] ?? 'bg-slate-900/40',
            'text_color' => $theme['text_color'] ?? 'text-slate-200',
            'accent_color' => $theme['accent_color'] ?? '#64748b',
            'sports_breakdown' => [],
        ];
    }
}
