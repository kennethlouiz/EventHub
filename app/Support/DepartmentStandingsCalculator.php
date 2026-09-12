<?php

namespace App\Support;

use App\Models\Event;
use App\Models\SportEvent;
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
