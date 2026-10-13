<?php

namespace App\Support;

use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use Illuminate\Support\Collection;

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
    ) {}

    /**
     * Check if Overall Tally should be enabled for this event.
     */
    public function shouldShowOverallTally(Event $event): bool
    {
        $sportCount = $event->sportEvents()->count();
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
            'sportEvents.teams',
            'sportEvents.matches.homeTeam',
            'sportEvents.matches.awayTeam',
            'sportEvents.champion',
        ]);

        $allowedDepartments = $event->allowed_departments ?? [];
        $isIntramurals = empty($allowedDepartments) || count($allowedDepartments) > 1;

        $result = $this->calculateForSportEvents(
            $event->sportEvents,
            $event->id,
            $event->title,
            $isIntramurals,
        );

        if (count($result['departments']) < 2) {
            return null;
        }

        return $result;
    }

    /**
     * Calculate the official placement-only SIKLAB tally.
     *
     * @return array<string, mixed>
     */
    private function calculateOfficialIntramurals(Event $event): array
    {
        $event->loadMissing([
            'sportEvents.teams',
            'sportEvents.matches',
            'culturalEvents.entries',
        ]);

        /** @var array<string, array<string, mixed>> $departmentRows */
        $departmentRows = [];

        foreach ($event->sportEvents as $sportEvent) {
            $placements = $this->officialSportPlacements($sportEvent);
            $placementsFinalized = $this->sportPlacementsAreFinalized($sportEvent);

            foreach ($sportEvent->teams as $team) {
                $departmentCode = $this->resolveDepartmentKey($team);
                $departmentRows[$departmentCode] ??= $this->createOfficialDepartmentRow(
                    $departmentCode,
                    Departments::label($departmentCode),
                    $team->logo_path,
                    count($departmentRows),
                );
                $rank = $placements[$team->id] ?? null;
                $points = $placementsFinalized
                    ? CspcIntramuralsRules::getGeneralPoints(
                        $sportEvent->sport_type,
                        $rank ?? PHP_INT_MAX,
                    )
                    : 0;

                $departmentRows[$departmentCode]['placement_points'] += $points;
                $departmentRows[$departmentCode]['sports_breakdown'][] = [
                    'sport_event_id' => $sportEvent->id,
                    'sport_type' => $sportEvent->sport_type,
                    'team_name' => $team->name,
                    'rank' => $rank,
                    'played' => 0,
                    'wins' => 0,
                    'points' => $points,
                ];
                $this->incrementMedal($departmentRows[$departmentCode], $rank);
            }
        }

        foreach ($event->culturalEvents as $culturalEvent) {
            $culturalFinalized = $this->culturalPlacementsAreFinalized($culturalEvent);

            foreach ($culturalEvent->entries as $entry) {
                $departmentCode = Departments::resolveCode($entry->department)
                    ?? strtoupper(trim($entry->department));
                $departmentRows[$departmentCode] ??= $this->createOfficialDepartmentRow(
                    $departmentCode,
                    Departments::label($departmentCode),
                    null,
                    count($departmentRows),
                );
                $rank = $culturalFinalized ? $entry->rank : null;
                $points = ($culturalFinalized && $entry->rank !== null)
                    ? CspcIntramuralsRules::getGeneralPoints(
                        $culturalEvent->cultural_type,
                        $entry->rank,
                    )
                    : 0;

                $departmentRows[$departmentCode]['placement_points'] += $points;
                $departmentRows[$departmentCode]['sports_breakdown'][] = [
                    'sport_event_id' => $culturalEvent->id,
                    'sport_type' => $culturalEvent->cultural_type,
                    'team_name' => $entry->contestant_name,
                    'rank' => $rank,
                    'played' => 0,
                    'wins' => 0,
                    'points' => $points,
                ];
                $this->incrementMedal($departmentRows[$departmentCode], $rank);
            }
        }

        $departments = collect($departmentRows)
            ->map(function (array $row): array {
                $row['total_points'] = $row['placement_points'];
                $row['recent_points_change'] = $row['total_points'];

                return $row;
            })
            ->sortBy([
                ['total_points', 'desc'],
                ['gold_medals', 'desc'],
                ['silver_medals', 'desc'],
                ['bronze_medals', 'desc'],
            ])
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
            'is_partial' => $event->sportEvents->contains(fn (SportEvent $sportEvent): bool => ! $this->sportPlacementsAreFinalized($sportEvent))
                || $event->culturalEvents->contains(fn (CulturalEvent $culturalEvent): bool => ! $this->culturalPlacementsAreFinalized($culturalEvent)),
            'last_updated' => now()->format('F j, Y (g:i a)'),
            'total_sports' => $event->sportEvents->count() + $event->culturalEvents->count(),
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
            || str_contains($lower, 'athletics')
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
            || str_contains($lower, 'athletics')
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
        return $culturalEvent->entries->isNotEmpty()
            && $culturalEvent->entries->contains(fn (CulturalEntry $entry): bool => $entry->rank !== null);
    }

    /**
     * @return array<int, int>
     */
    /**
     * @return array<int, int>
     */
    private function subpointPlacements(SportEvent $sportEvent): array
    {
        return $this->calculateSubpointStandings($sportEvent)['placements'];
    }

    /**
     * Calculate detailed subpoint standings and breakdown across divisions/disciplines.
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

        $divisions = CspcIntramuralsRules::divisionsForSport($sportEvent->sport_type);
        $lower = strtolower($sportEvent->sport_type);
        $isAthletics = str_contains($lower, 'athletics');
        $detailKey = $isAthletics ? 'discipline' : 'division';

        $matches = $sportEvent->matches
            ->where('status', SportMatch::STATUS_COMPLETED)
            ->filter(fn (SportMatch $match): bool => ! empty($match->score_details[$detailKey] ?? null))
            ->groupBy(fn (SportMatch $match): string => (string) $match->score_details[$detailKey]);

        $divisionResults = [];
        $teamSubpoints = [];
        $teamDivisionPoints = [];
        $teamMedals = [];

        foreach ($sportEvent->teams as $team) {
            $teamSubpoints[$team->id] = 0;
            $teamDivisionPoints[$team->id] = [];
            $teamMedals[$team->id] = ['gold' => 0, 'silver' => 0, 'bronze' => 0];
        }

        foreach ($divisions as $division) {
            $categoryMatches = $matches->get($division, collect());
            $catPoints = [];
            $firstTeamId = null;
            $secondTeamId = null;
            $thirdTeamId = null;

            if ($categoryMatches->isNotEmpty()) {
                if ($isAthletics) {
                    $marks = [];
                    $mode = 'time';
                    foreach ($categoryMatches as $match) {
                        $mode = ($match->score_details['mode'] ?? 'time') === 'distance' ? 'distance' : 'time';
                        foreach (['home' => $match->home_team_id, 'away' => $match->away_team_id] as $side => $teamId) {
                            if ($teamId === null) {
                                continue;
                            }
                            $mark = (float) ($match->score_details['marks'][$side] ?? 0);
                            if ($mark <= 0) {
                                continue;
                            }
                            $marks[$teamId] = isset($marks[$teamId])
                                ? ($mode === 'time' ? min($marks[$teamId], $mark) : max($marks[$teamId], $mark))
                                : $mark;
                        }
                    }

                    $ordered = collect($marks)->sort(
                        fn (float $a, float $b): int => $mode === 'time' ? $a <=> $b : $b <=> $a,
                    );
                    $table = str_contains(strtolower($division), 'relay')
                        ? CspcIntramuralsRules::SUBPOINTS_ATHLETICS_RELAY
                        : CspcIntramuralsRules::SUBPOINTS_ATHLETICS_INDIVIDUAL;

                    foreach ($ordered->keys()->values() as $index => $teamId) {
                        $pts = match ($index) {
                            0 => $table['first'],
                            1 => $table['second'],
                            2 => $table['third'],
                            default => $table['participation'],
                        };
                        $catPoints[$teamId] = $pts;
                        if ($index === 0) {
                            $firstTeamId = $teamId;
                        } elseif ($index === 1) {
                            $secondTeamId = $teamId;
                        } elseif ($index === 2) {
                            $thirdTeamId = $teamId;
                        }
                    }
                } else {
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
            }

            $divisionResults[$division] = [
                'first_team_id' => $firstTeamId,
                'second_team_id' => $secondTeamId,
                'third_team_id' => $thirdTeamId,
                'points' => $catPoints,
            ];

            foreach ($catPoints as $teamId => $pts) {
                $teamSubpoints[$teamId] = ($teamSubpoints[$teamId] ?? 0) + $pts;
                $teamDivisionPoints[$teamId][$division] = $pts;
            }
            if ($firstTeamId !== null && isset($teamMedals[$firstTeamId])) {
                $teamMedals[$firstTeamId]['gold']++;
            }
            if ($secondTeamId !== null && isset($teamMedals[$secondTeamId])) {
                $teamMedals[$secondTeamId]['silver']++;
            }
            if ($thirdTeamId !== null && isset($teamMedals[$thirdTeamId])) {
                $teamMedals[$thirdTeamId]['bronze']++;
            }
        }

        $teamsCollection = $sportEvent->teams;
        $sortedTeamIds = collect($teamSubpoints)
            ->keys()
            ->sort(function (int $a, int $b) use ($teamSubpoints, $teamMedals): int {
                $diff = ($teamSubpoints[$b] ?? 0) <=> ($teamSubpoints[$a] ?? 0);
                if ($diff !== 0) {
                    return $diff;
                }
                $goldDiff = ($teamMedals[$b]['gold'] ?? 0) <=> ($teamMedals[$a]['gold'] ?? 0);
                if ($goldDiff !== 0) {
                    return $goldDiff;
                }
                $silverDiff = ($teamMedals[$b]['silver'] ?? 0) <=> ($teamMedals[$a]['silver'] ?? 0);
                if ($silverDiff !== 0) {
                    return $silverDiff;
                }

                return ($teamMedals[$b]['bronze'] ?? 0) <=> ($teamMedals[$a]['bronze'] ?? 0);
            })
            ->values();

        $placements = [];
        $departmentTotals = [];

        foreach ($sortedTeamIds as $index => $teamId) {
            $rank = $index + 1;
            $placements[$teamId] = $rank;
            $team = $teamsCollection->firstWhere('id', $teamId);
            $departmentCode = $team ? $this->resolveDepartmentKey($team) : 'UNKNOWN';

            $generalPoints = CspcIntramuralsRules::getGeneralPoints(
                $sportEvent->sport_type,
                $rank,
            );

            $departmentTotals[] = [
                'team_id' => $teamId,
                'team_name' => $team?->name ?? "Team #{$teamId}",
                'department_code' => $departmentCode,
                'department_name' => Departments::label($departmentCode),
                'subpoints' => $teamSubpoints[$teamId] ?? 0,
                'rank' => $rank,
                'general_points' => $generalPoints,
                'division_points' => $teamDivisionPoints[$teamId] ?? [],
                'gold' => $teamMedals[$teamId]['gold'] ?? 0,
                'silver' => $teamMedals[$teamId]['silver'] ?? 0,
                'bronze' => $teamMedals[$teamId]['bronze'] ?? 0,
            ];
        }

        return [
            'is_subpoint_sport' => true,
            'sport_type' => $sportEvent->sport_type,
            'tier_points' => CspcIntramuralsRules::TIER_25,
            'divisions' => $divisions,
            'division_results' => $divisionResults,
            'department_totals' => $departmentTotals,
            'placements' => $placements,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function createOfficialDepartmentRow(
        string $departmentCode,
        string $teamName,
        ?string $logoPath,
        int $index,
    ): array {
        $theme = self::DEPARTMENT_THEMES[$departmentCode]
            ?? self::GENERIC_THEMES[$index % count(self::GENERIC_THEMES)];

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
    ): array {
        /** @var array<string, array<string, mixed>> $deptMap */
        $deptMap = [];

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

                // Check for Champion / Runner-up medals & official general points
                if ($sportEvent->champion_team_id !== null && $sportEvent->champion_team_id === $team->id) {
                    $row['gold_medals']++;
                    $row['placement_points'] += CspcIntramuralsRules::getGeneralPoints($sportEvent->sport_type, 1);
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
            ->sort(function (array $a, array $b): int {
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
        // 100% User-entered team name
        $displayName = trim($team->name);

        $deptCode = ! empty($team->department)
            ? (Departments::resolveCode($team->department) ?? strtoupper(trim($team->department)))
            : $key;

        $theme = self::DEPARTMENT_THEMES[$deptCode]
            ?? self::GENERIC_THEMES[$index % count(self::GENERIC_THEMES)];

        $logoUrl = PublicStoragePath::toUrl($team->logo_path);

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
