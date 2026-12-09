<?php

namespace App\Support\SportScoring;

use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Support\CspcIntramuralsRules;

/**
 * Map sport names to application scoring profiles and compute displayable score summaries.
 * This engine interprets supplied breakdowns; request validators enforce legal scores
 * and controllers decide when a match becomes completed or advances its winner.
 */
class SportScoringEngine
{
    public const PROFILE_SET_BASED = 'set_based';

    public const PROFILE_TEAM_TIE = 'team_tie';

    public const PROFILE_TENNIS = 'tennis';

    public const PROFILE_PERIOD_BASED = 'period_based';

    public const PROFILE_CHESS = 'chess';

    public const PROFILE_COMBAT = 'combat';

    public const PROFILE_ESPORTS = 'esports';

    public const PROFILE_METRICS = 'metrics';

    public const PROFILE_SIMPLE = 'simple';

    public const ENTRY_DIRECT = 'direct';

    public const ENTRY_DETAILED = 'detailed';

    /**
     * Describe compact score entry, or return null for profiles needing result/metric detail.
     * Draws require a nontarget league format and the sport's draw setting; playoff
     * matches never allow them. An esports match may override its series target.
     *
     * @return array{unit: string, target: int|null, allow_draw: bool, series: bool}|null
     */
    public function directScoreRules(SportEvent $sport, SportMatch $match): ?array
    {
        $config = $this->getProfileConfig($sport->sport_type);
        $profile = $config['profile'];

        if (in_array($profile, [self::PROFILE_CHESS, self::PROFILE_COMBAT, self::PROFILE_METRICS], true)) {
            return null;
        }

        $series = $profile === self::PROFILE_ESPORTS;
        $seriesTarget = (int) ($match->score_details['target_sets'] ?? 0);
        $target = match ($profile) {
            self::PROFILE_TEAM_TIE => $config['target_rubbers'],
            self::PROFILE_SET_BASED => $config['target_sets'],
            self::PROFILE_TENNIS => $config['games_to_win'],
            self::PROFILE_ESPORTS => $seriesTarget >= 1 && $seriesTarget <= 4 ? $seriesTarget : $config['target_sets'],
            default => null,
        };

        return [
            'unit' => match ($profile) {
                self::PROFILE_TENNIS => 'games',
                self::PROFILE_PERIOD_BASED, self::PROFILE_SIMPLE => 'points',
                default => strtolower($config['unit_name']).'s',
            },
            'target' => $target,
            'allow_draw' => $target === null && $sport->allow_draws
                && ! in_array($sport->bracket_format, ['single_elimination', 'double_elimination'], true)
                && ! $match->isPlayoff(),
            'series' => $series,
        ];
    }

    /**
     * @param  array<string, mixed>|null  $details
     * @return array<string, mixed>
     */
    public static function scoreMetadata(?array $details): array
    {
        return array_intersect_key($details ?? [], array_flip(['division', 'discipline', 'mode']));
    }

    /**
     * @param  array<string, mixed>|null  $details
     */
    public static function hasScoreBreakdown(?array $details): bool
    {
        return array_diff_key($details ?? [], array_flip(['division', 'discipline', 'mode', 'entry_mode', 'target_sets'])) !== [];
    }

    /** Rounds a combat athlete must win to take a best-of-three match. */
    public const COMBAT_ROUNDS_TO_WIN = 2;

    /** Methods that can end a combat match before anyone has won two rounds. */
    public const COMBAT_EARLY_END_METHODS = [
        'Knockout (KO)',
        'Referee Stops Contest (RSC)',
        'Disqualification (DSQ)',
        'Withdrawal (WDR)',
    ];

    /**
     * How a tied (or overridden) combat round may be decided, per the CSPC guidelines.
     *
     * @return list<string>
     */
    public static function combatTiebreakOptions(?string $sportType): array
    {
        if (str_contains(strtolower((string) $sportType), 'arnis')) {
            return [
                'Superiority / aggressiveness',
                'Major advance technique / artistic delivery',
                'Injuries',
                'Referee and judges decision',
            ];
        }

        return [
            'Turning / spinning kick points',
            'Higher-value techniques',
            'More registered hits',
            'Referee and judges decision',
            'Gam-jeom (5 infractions)',
        ];
    }

    /**
     * Winner of one combat round: an explicitly recorded winner (tie-break or penalty decision) or the higher score.
     *
     * @param  array<string, mixed>  $round
     * @return 'home'|'away'|null
     */
    public static function combatRoundWinner(array $round): ?string
    {
        $explicit = $round['winner'] ?? null;
        if (in_array($explicit, ['home', 'away'], true)) {
            return $explicit;
        }

        $home = (int) ($round['home'] ?? 0);
        $away = (int) ($round['away'] ?? 0);

        return $home > $away ? 'home' : ($away > $home ? 'away' : null);
    }

    /**
     * Resolve the scoring profile based on sport name.
     */
    public function resolveProfile(?string $sportType): string
    {
        if (! $sportType) {
            return self::PROFILE_SIMPLE;
        }

        $lower = strtolower($sportType);

        if (CspcIntramuralsRules::isSdsTeamTie($sportType)) {
            return self::PROFILE_TEAM_TIE;
        }

        if (str_contains($lower, 'volleyball') ||
            str_contains($lower, 'badminton') ||
            str_contains($lower, 'table tennis') ||
            str_contains($lower, 'sepak takraw')
        ) {
            return self::PROFILE_SET_BASED;
        }

        if (str_contains($lower, 'lawn tennis') || str_contains($lower, 'tennis')) {
            return self::PROFILE_TENNIS;
        }

        if (str_contains($lower, 'basketball')) {
            return self::PROFILE_PERIOD_BASED;
        }

        if (str_contains($lower, 'chess')) {
            return self::PROFILE_CHESS;
        }

        if (str_contains($lower, 'taekwondo') || str_contains($lower, 'arnis')) {
            return self::PROFILE_COMBAT;
        }

        if (
            str_contains($lower, 'mobile legends') ||
            str_contains($lower, 'call of duty') ||
            str_contains($lower, 'valorant') ||
            str_contains($lower, 'honor of kings') ||
            str_contains($lower, 'mlbb') ||
            str_contains($lower, 'codm') ||
            str_contains($lower, 'e-game') ||
            str_contains($lower, 'esport')
        ) {
            return self::PROFILE_ESPORTS;
        }

        if (str_contains($lower, 'athletics')) {
            return self::PROFILE_METRICS;
        }

        return self::PROFILE_SIMPLE;
    }

    /**
     * Get default scoring parameters and metadata for a given sport type.
     *
     * @return array<string, mixed>
     */
    public function getProfileConfig(?string $sportType): array
    {
        $profile = $this->resolveProfile($sportType);
        $lower = strtolower((string) $sportType);

        $base = [
            'sport_type' => $sportType,
            'profile' => $profile,
        ];

        switch ($profile) {
            case self::PROFILE_TEAM_TIE:
                return array_merge($base, [
                    'unit_name' => 'Rubber',
                    'rubbers' => ['singles_a', 'doubles', 'singles_b'],
                    'target_rubbers' => 2,
                    'target_sets' => 2,
                    'max_sets' => 3,
                    'regular_set_points' => 21,
                    'cap' => 30,
                    'allow_draw' => false,
                ]);

            case self::PROFILE_SET_BASED:
                if (str_contains($lower, 'volleyball')) {
                    return array_merge($base, [
                        'unit_name' => 'Set',
                        'target_sets' => 2, // Best of 3 sets (first to 2 sets)
                        'max_sets' => 3,
                        'regular_set_points' => 20, // Sets 1 and 2 to 20 points
                        'deciding_set_points' => 15, // Set 3 to 15 points
                        'court_switch_at' => 8, // Switch courts at 8 points in 3rd set
                        'win_by_two' => true,
                        'cap' => null,
                        'allow_draw' => false,
                    ]);
                }

                if (str_contains($lower, 'badminton')) {
                    return array_merge($base, [
                        'unit_name' => 'Game',
                        'target_sets' => 2, // Best of 3
                        'max_sets' => 3,
                        'regular_set_points' => 21,
                        'deciding_set_points' => 21,
                        'win_by_two' => true,
                        'cap' => 30, // 29-29 sudden death: 30th point wins
                        'allow_draw' => false,
                    ]);
                }

                if (str_contains($lower, 'table tennis')) {
                    return array_merge($base, [
                        'unit_name' => 'Set',
                        'target_sets' => 2, // First to 2 sets wins (best of 3)
                        'max_sets' => 3,
                        'regular_set_points' => 11,
                        'deciding_set_points' => 11,
                        'win_by_two' => true,
                        'cap' => null,
                        'allow_draw' => false,
                    ]);
                }

                if (str_contains($lower, 'sepak takraw')) {
                    return array_merge($base, [
                        'unit_name' => 'Set',
                        'target_sets' => 2, // Best of 3 sets (2 out of 3)
                        'max_sets' => 3,
                        'regular_set_points' => 15,
                        'deciding_set_points' => 15,
                        'court_switch_at' => 8, // Switch sides at 8 points in 3rd set
                        'win_by_two' => true,
                        'cap' => 17, // At 14-all, first to 17 or 2-pt lead
                        'allow_draw' => false,
                    ]);
                }

                return array_merge($base, [
                    'unit_name' => 'Set',
                    'target_sets' => 2,
                    'max_sets' => 3,
                    'regular_set_points' => 21,
                    'deciding_set_points' => 21,
                    'win_by_two' => true,
                    'cap' => null,
                    'allow_draw' => false,
                ]);

            case self::PROFILE_TENNIS:
                return array_merge($base, [
                    'unit_name' => 'Game',
                    'format' => 'pro_set', // Straight 8 games format
                    'games_to_win' => 8,
                    'no_advantage' => true, // Deciding point at 40-all (receiver's choice)
                    'no_tiebreak' => true,
                    'target_sets' => 1,
                    'max_sets' => 1,
                    'allow_draw' => false,
                ]);

            case self::PROFILE_PERIOD_BASED:
                return array_merge($base, [
                    'unit_name' => 'Quarter',
                    'periods' => ['Q1', 'Q2', 'Q3', 'Q4'],
                    'quick_increments' => [1, 2, 3],
                    'allow_overtime' => true,
                    'allow_draw' => false,
                ]);

            case self::PROFILE_CHESS:
                return array_merge($base, [
                    'unit_name' => 'Game',
                    'result_types' => ['1-0', '0.5-0.5', '0-1'],
                    'methods' => [
                        'Checkmate',
                        'Resignation',
                        'Time Out',
                        'Illegal Move',
                        'Default / Walkover',
                        'Stalemate',
                        'Draw Agreement',
                        'Threefold Repetition',
                        '50-Move Rule',
                        'Insufficient Material',
                    ],
                    'allow_draw' => true,
                ]);

            case self::PROFILE_COMBAT:
                return array_merge($base, [
                    'unit_name' => 'Round',
                    'rounds' => 3,
                    'methods' => [
                        'Points (PTF)',
                        'Point Gap (PTG)',
                        'Knockout (KO)',
                        'Referee Stops Contest (RSC)',
                        'Disqualification (DSQ)',
                        'Superiority (SUP)',
                    ],
                    'allow_draw' => false,
                ]);

            case self::PROFILE_ESPORTS:
                return array_merge($base, [
                    'unit_name' => 'Game',
                    'target_sets' => 2, // Best of 3
                    'max_sets' => 3,
                    'stat_label' => str_contains($lower, 'valorant') ? 'Rounds' : 'Kills',
                    'allow_draw' => false,
                ]);

            case self::PROFILE_METRICS:
                return array_merge($base, [
                    'unit_name' => 'Mark',
                    'mode' => str_contains($lower, 'track') ? 'time' : 'distance',
                    'allow_draw' => false,
                ]);

            default:
                return array_merge($base, [
                    'unit_name' => 'Points',
                    'allow_draw' => true,
                ]);
        }
    }

    /**
     * Compute aggregate home_score and away_score from score_details.
     *
     * @param  array<string, mixed>|null  $scoreDetails
     * @return array{
     *     home_score: int|null,
     *     away_score: int|null,
     *     winner_side: 'home'|'away'|'draw'|null,
     *     formatted: string|null
     * }
     */
    public function computeSummary(?string $sportType, ?array $scoreDetails, ?int $fallbackHome = null, ?int $fallbackAway = null): array
    {
        if (empty($scoreDetails) || ($scoreDetails['entry_mode'] ?? null) === self::ENTRY_DIRECT) {
            $winnerSide = null;
            if ($fallbackHome !== null && $fallbackAway !== null) {
                if ($fallbackHome > $fallbackAway) {
                    $winnerSide = 'home';
                } elseif ($fallbackAway > $fallbackHome) {
                    $winnerSide = 'away';
                } else {
                    $winnerSide = 'draw';
                }
            }

            return [
                'home_score' => $fallbackHome,
                'away_score' => $fallbackAway,
                'winner_side' => $winnerSide,
                'formatted' => $fallbackHome !== null && $fallbackAway !== null ? "{$fallbackHome} - {$fallbackAway}" : null,
            ];
        }

        $profile = $this->resolveProfile($sportType);

        switch ($profile) {
            case self::PROFILE_TEAM_TIE:
                return $this->computeTeamTieSummary($sportType, $scoreDetails);

            case self::PROFILE_SET_BASED:
                return $this->computeSetBasedSummary($scoreDetails);

            case self::PROFILE_PERIOD_BASED:
                return $this->computePeriodBasedSummary($scoreDetails);

            case self::PROFILE_TENNIS:
                return $this->computeTennisSummary($scoreDetails);

            case self::PROFILE_CHESS:
                return $this->computeChessSummary($scoreDetails);

            case self::PROFILE_COMBAT:
                return $this->computeCombatSummary($scoreDetails);

            case self::PROFILE_ESPORTS:
                return $this->computeEsportsSummary($scoreDetails);

            case self::PROFILE_METRICS:
                return $this->computeMetricsSummary($scoreDetails);

            default:
                $home = isset($scoreDetails['home_score']) ? (int) $scoreDetails['home_score'] : $fallbackHome;
                $away = isset($scoreDetails['away_score']) ? (int) $scoreDetails['away_score'] : $fallbackAway;
                $winnerSide = null;
                if ($home !== null && $away !== null) {
                    $winnerSide = $home > $away ? 'home' : ($away > $home ? 'away' : 'draw');
                }

                return [
                    'home_score' => $home,
                    'away_score' => $away,
                    'winner_side' => $winnerSide,
                    'formatted' => $home !== null && $away !== null ? "{$home} - {$away}" : null,
                ];
        }
    }

    /**
     * Rubber wins for a department racket match. Order is Singles, Doubles, Singles.
     *
     * @param  array<string, mixed>  $details
     * @return array{home_score: int, away_score: int, winner_side: 'home'|'away'|'draw'|null, formatted: string}
     */
    private function computeTeamTieSummary(?string $sportType, array $details): array
    {
        $gamesToWin = str_contains(strtolower((string) $sportType), 'lawn tennis') ? 1 : 2;
        $homeRubbers = 0;
        $awayRubbers = 0;
        $labels = [
            'singles_a' => 'Singles A',
            'doubles' => 'Doubles',
            'singles_b' => 'Singles B',
        ];
        $played = [];

        foreach ($details['rubbers'] ?? [] as $rubber) {
            if (($rubber['status'] ?? 'played') === 'not_played') {
                continue;
            }

            $winner = $this->rubberWinner(is_array($rubber['games'] ?? null) ? $rubber['games'] : [], $gamesToWin);
            if ($winner === 'home') {
                $homeRubbers++;
            } elseif ($winner === 'away') {
                $awayRubbers++;
            }

            $role = (string) ($rubber['role'] ?? '');
            if ($winner !== null) {
                $played[] = $labels[$role] ?? $role;
            }
        }

        $winnerSide = null;
        if ($homeRubbers > $awayRubbers) {
            $winnerSide = 'home';
        } elseif ($awayRubbers > $homeRubbers) {
            $winnerSide = 'away';
        } elseif ($homeRubbers > 0 || $awayRubbers > 0) {
            $winnerSide = 'draw';
        }

        $suffix = $played !== [] ? ' ('.implode(', ', $played).')' : '';

        return [
            'home_score' => $homeRubbers,
            'away_score' => $awayRubbers,
            'winner_side' => $winnerSide,
            'formatted' => "{$homeRubbers} - {$awayRubbers}{$suffix}",
        ];
    }

    /**
     * @param  list<array<string, mixed>>  $games
     */
    private function rubberWinner(array $games, int $gamesToWin = 2): ?string
    {
        $home = 0;
        $away = 0;

        foreach ($games as $game) {
            if (empty($game['is_completed'])) {
                continue;
            }

            $gameHome = (int) ($game['home'] ?? 0);
            $gameAway = (int) ($game['away'] ?? 0);
            if ($gameHome > $gameAway) {
                $home++;
            } elseif ($gameAway > $gameHome) {
                $away++;
            }
        }

        if ($home >= $gamesToWin && $home > $away) {
            return 'home';
        }

        if ($away >= $gamesToWin && $away > $home) {
            return 'away';
        }

        return null;
    }

    /**
     * Compute sets won and breakdown string for Volleyball, Badminton, Table Tennis, Sepak Takraw.
     *
     * @param  array<string, mixed>  $details
     * @return array{home_score: int, away_score: int, winner_side: 'home'|'away'|'draw'|null, formatted: string}
     */
    private function computeSetBasedSummary(array $details): array
    {
        $sets = $details['sets'] ?? [];
        $homeSetsWon = 0;
        $awaySetsWon = 0;
        $setBreakdown = [];

        foreach ($sets as $set) {
            $h = (int) ($set['home'] ?? 0);
            $a = (int) ($set['away'] ?? 0);
            $setBreakdown[] = "{$h}-{$a}";

            if (! empty($set['is_completed'])) {
                if ($h > $a) {
                    $homeSetsWon++;
                } elseif ($a > $h) {
                    $awaySetsWon++;
                }
            }
        }

        $winnerSide = null;
        if ($homeSetsWon > $awaySetsWon) {
            $winnerSide = 'home';
        } elseif ($awaySetsWon > $homeSetsWon) {
            $winnerSide = 'away';
        } elseif (! empty($sets)) {
            $winnerSide = 'draw';
        }

        $breakdownStr = ! empty($setBreakdown) ? ' ('.implode(', ', $setBreakdown).')' : '';
        $formatted = "{$homeSetsWon} - {$awaySetsWon}{$breakdownStr}";

        return [
            'home_score' => $homeSetsWon,
            'away_score' => $awaySetsWon,
            'winner_side' => $winnerSide,
            'formatted' => $formatted,
        ];
    }

    /**
     * Compute total points and breakdown string for Basketball quarters.
     *
     * @param  array<string, mixed>  $details
     * @return array{home_score: int, away_score: int, winner_side: 'home'|'away'|'draw'|null, formatted: string}
     */
    private function computePeriodBasedSummary(array $details): array
    {
        $periods = $details['periods'] ?? [];
        $homeTotal = 0;
        $awayTotal = 0;
        $breakdown = [];

        foreach ($periods as $p) {
            $h = (int) ($p['home'] ?? 0);
            $a = (int) ($p['away'] ?? 0);
            $name = $p['name'] ?? 'P';
            $homeTotal += $h;
            $awayTotal += $a;
            $breakdown[] = "{$name}: {$h}-{$a}";
        }

        $overtimes = $details['overtimes'] ?? [];
        foreach ($overtimes as $idx => $ot) {
            $h = (int) ($ot['home'] ?? 0);
            $a = (int) ($ot['away'] ?? 0);
            $otNum = $idx + 1;
            $homeTotal += $h;
            $awayTotal += $a;
            $breakdown[] = "OT{$otNum}: {$h}-{$a}";
        }

        $winnerSide = null;
        if ($homeTotal > $awayTotal) {
            $winnerSide = 'home';
        } elseif ($awayTotal > $homeTotal) {
            $winnerSide = 'away';
        } else {
            $winnerSide = 'draw';
        }

        $breakdownStr = ! empty($breakdown) ? ' ('.implode(', ', $breakdown).')' : '';
        $formatted = "{$homeTotal} - {$awayTotal}{$breakdownStr}";

        return [
            'home_score' => $homeTotal,
            'away_score' => $awayTotal,
            'winner_side' => $winnerSide,
            'formatted' => $formatted,
        ];
    }

    /**
     * Compute current pro-set games, falling back to legacy completed-set breakdowns.
     *
     * @param  array<string, mixed>  $details
     * @return array{home_score: int, away_score: int, winner_side: 'home'|'away'|'draw'|null, formatted: string}
     */
    private function computeTennisSummary(array $details): array
    {
        if (isset($details['games']) && is_array($details['games'])) {
            $h = (int) ($details['games']['home'] ?? 0);
            $a = (int) ($details['games']['away'] ?? 0);
            $winnerSide = $h > $a ? 'home' : ($a > $h ? 'away' : null);

            return [
                'home_score' => $h,
                'away_score' => $a,
                'winner_side' => $winnerSide,
                'formatted' => "{$h} - {$a} (8-game pro set)",
            ];
        }

        $sets = $details['sets'] ?? [];
        $homeSetsWon = 0;
        $awaySetsWon = 0;
        $breakdown = [];

        foreach ($sets as $set) {
            $h = (int) ($set['home'] ?? 0);
            $a = (int) ($set['away'] ?? 0);
            $tiebreak = isset($set['tiebreak']) ? "({$set['tiebreak']['home']}-{$set['tiebreak']['away']})" : '';
            $breakdown[] = "{$h}-{$a}{$tiebreak}";

            if (! empty($set['is_completed'])) {
                if ($h > $a) {
                    $homeSetsWon++;
                } elseif ($a > $h) {
                    $awaySetsWon++;
                }
            }
        }

        $winnerSide = $homeSetsWon > $awaySetsWon ? 'home' : ($awaySetsWon > $homeSetsWon ? 'away' : null);
        $breakdownStr = ! empty($breakdown) ? ' ('.implode(', ', $breakdown).')' : '';

        return [
            'home_score' => $homeSetsWon,
            'away_score' => $awaySetsWon,
            'winner_side' => $winnerSide,
            'formatted' => "{$homeSetsWon} - {$awaySetsWon}{$breakdownStr}",
        ];
    }

    /**
     * Extract exact board-level points and W/D/L counts for multi-board Chess matches.
     *
     * @param  array<string, mixed>|null  $details
     * @return array{
     *     home: float,
     *     away: float,
     *     home_wins: int,
     *     away_wins: int,
     *     draws: int,
     *     pending: int,
     *     total_boards: int
     * }|null
     */
    public static function chessBoardPoints(?array $details): ?array
    {
        if (empty($details['boards']) || ! is_array($details['boards'])) {
            return null;
        }

        $homeWins = 0;
        $awayWins = 0;
        $draws = 0;
        $pending = 0;
        $homePoints = 0.0;
        $awayPoints = 0.0;

        foreach ($details['boards'] as $board) {
            if (! is_array($board)) {
                $pending++;

                continue;
            }

            $res = $board['result'] ?? 'pending';
            if ($res === '1-0') {
                $homeWins++;
                $homePoints += 1.0;
            } elseif ($res === '0-1') {
                $awayWins++;
                $awayPoints += 1.0;
            } elseif ($res === '0.5-0.5') {
                $draws++;
                $homePoints += 0.5;
                $awayPoints += 0.5;
            } else {
                $pending++;
            }
        }

        return [
            'home' => $homePoints,
            'away' => $awayPoints,
            'home_wins' => $homeWins,
            'away_wins' => $awayWins,
            'draws' => $draws,
            'pending' => $pending,
            'total_boards' => count($details['boards']),
        ];
    }

    /**
     * Compute Chess match result.
     * Preserve exact fractional board points separately; integer home/away scores
     * are rounded for compatibility. Winner selection uses exact board totals.
     *
     * @param  array<string, mixed>  $details
     * @return array{
     *     home_score: int,
     *     away_score: int,
     *     home_board_points?: float,
     *     away_board_points?: float,
     *     winner_side: 'home'|'away'|'draw'|null,
     *     formatted: string
     * }
     */
    private function computeChessSummary(array $details): array
    {
        $boardSummary = self::chessBoardPoints($details);
        if ($boardSummary !== null) {
            $homePoints = $boardSummary['home'];
            $awayPoints = $boardSummary['away'];
            $boardSummaries = [];

            foreach ($details['boards'] as $idx => $board) {
                if (! is_array($board)) {
                    continue;
                }

                $bNum = $board['board'] ?? ($idx + 1);
                $res = $board['result'] ?? 'pending';
                if ($res === '1-0') {
                    $boardSummaries[] = "B{$bNum}: 1-0";
                } elseif ($res === '0-1') {
                    $boardSummaries[] = "B{$bNum}: 0-1";
                } elseif ($res === '0.5-0.5') {
                    $boardSummaries[] = "B{$bNum}: ½-½";
                }
            }

            $winnerSide = 'draw';
            if ($homePoints > $awayPoints) {
                $winnerSide = 'home';
            } elseif ($awayPoints > $homePoints) {
                $winnerSide = 'away';
            }

            $fmtHome = (fmod($homePoints, 1.0) == 0.0) ? (string) (int) $homePoints : ((int) $homePoints > 0 ? (int) $homePoints.'½' : '½');
            $fmtAway = (fmod($awayPoints, 1.0) == 0.0) ? (string) (int) $awayPoints : ((int) $awayPoints > 0 ? (int) $awayPoints.'½' : '½');
            $formatted = "{$fmtHome} – {$fmtAway}";
            if (! empty($boardSummaries)) {
                $formatted .= ' ('.implode(', ', $boardSummaries).')';
            }

            return [
                'home_score' => (int) round($homePoints),
                'away_score' => (int) round($awayPoints),
                'home_board_points' => $homePoints,
                'away_board_points' => $awayPoints,
                'winner_side' => $winnerSide,
                'formatted' => $formatted,
            ];
        }

        $result = $details['result'] ?? '1-0';
        $method = $details['method'] ?? null;

        $homeScore = 0;
        $awayScore = 0;
        $winnerSide = 'draw';
        $displayScore = '½ - ½';

        if ($result === '1-0') {
            $homeScore = 1;
            $awayScore = 0;
            $winnerSide = 'home';
            $displayScore = '1 - 0';
        } elseif ($result === '0-1') {
            $homeScore = 0;
            $awayScore = 1;
            $winnerSide = 'away';
            $displayScore = '0 - 1';
        }

        $methodSuffix = $method ? " ({$method})" : '';
        $formatted = "{$displayScore}{$methodSuffix}";

        return [
            'home_score' => $homeScore,
            'away_score' => $awayScore,
            'winner_side' => $winnerSide,
            'formatted' => $formatted,
        ];
    }

    /**
     * Compute Combat sports summary (Taekwondo, Arnis).
     * Prefer completed round wins; when those cannot distinguish sides, use total
     * recorded points. This summary alone does not enforce the two-round winning threshold.
     *
     * @param  array<string, mixed>  $details
     * @return array{home_score: int, away_score: int, winner_side: 'home'|'away'|'draw'|null, formatted: string}
     */
    private function computeCombatSummary(array $details): array
    {
        $rounds = $details['rounds'] ?? [];
        $homeRoundsWon = 0;
        $awayRoundsWon = 0;
        $homeTotal = 0;
        $awayTotal = 0;
        $breakdown = [];

        foreach ($rounds as $idx => $r) {
            $h = (int) ($r['home'] ?? 0);
            $a = (int) ($r['away'] ?? 0);
            $homeTotal += $h;
            $awayTotal += $a;
            $rNum = $idx + 1;
            $breakdown[] = "R{$rNum}: {$h}-{$a}";

            if (! empty($r['is_completed'])) {
                $roundWinner = self::combatRoundWinner($r);
                if ($roundWinner === 'home') {
                    $homeRoundsWon++;
                } elseif ($roundWinner === 'away') {
                    $awayRoundsWon++;
                }
            }
        }

        $method = $details['method'] ?? null;
        $winnerSide = $homeRoundsWon > $awayRoundsWon ? 'home' : ($awayRoundsWon > $homeRoundsWon ? 'away' : null);

        if (! $winnerSide && ($homeTotal > 0 || $awayTotal > 0)) {
            $winnerSide = $homeTotal > $awayTotal ? 'home' : ($awayTotal > $homeTotal ? 'away' : null);
        }

        $methodSuffix = $method ? " · {$method}" : '';
        $breakdownStr = ! empty($breakdown) ? ' ('.implode(', ', $breakdown).')' : '';

        return [
            'home_score' => $homeRoundsWon > 0 || $awayRoundsWon > 0 ? $homeRoundsWon : $homeTotal,
            'away_score' => $homeRoundsWon > 0 || $awayRoundsWon > 0 ? $awayRoundsWon : $awayTotal,
            'winner_side' => $winnerSide,
            'formatted' => "{$homeRoundsWon} - {$awayRoundsWon}{$breakdownStr}{$methodSuffix}",
        ];
    }

    /**
     * Compute Esports summary (MLBB, Valorant, CODM).
     *
     * @param  array<string, mixed>  $details
     * @return array{home_score: int, away_score: int, winner_side: 'home'|'away'|'draw'|null, formatted: string}
     */
    private function computeEsportsSummary(array $details): array
    {
        $games = $details['games'] ?? [];
        $homeMapsWon = 0;
        $awayMapsWon = 0;
        $breakdown = [];

        foreach ($games as $idx => $g) {
            $winner = $g['winner'] ?? null;
            $gNum = $idx + 1;
            $hStat = $g['home_stat'] ?? 0;
            $aStat = $g['away_stat'] ?? 0;
            $breakdown[] = "G{$gNum}: {$hStat}-{$aStat}";

            if ($winner === 'home') {
                $homeMapsWon++;
            } elseif ($winner === 'away') {
                $awayMapsWon++;
            }
        }

        $winnerSide = $homeMapsWon > $awayMapsWon ? 'home' : ($awayMapsWon > $homeMapsWon ? 'away' : null);
        $breakdownStr = ! empty($breakdown) ? ' ('.implode(', ', $breakdown).')' : '';

        return [
            'home_score' => $homeMapsWon,
            'away_score' => $awayMapsWon,
            'winner_side' => $winnerSide,
            'formatted' => "{$homeMapsWon} - {$awayMapsWon}{$breakdownStr}",
        ];
    }

    /**
     * @param  array<string, mixed>  $details
     * @return array{home_score: int, away_score: int, winner_side: 'home'|'away'|'draw'|null, formatted: string}
     */
    private function computeMetricsSummary(array $details): array
    {
        $mode = ($details['mode'] ?? 'time') === 'distance' ? 'distance' : 'time';
        $unit = (string) ($details['unit'] ?? ($mode === 'time' ? 'seconds' : 'meters'));
        $homeMark = (float) ($details['marks']['home'] ?? 0);
        $awayMark = (float) ($details['marks']['away'] ?? 0);

        if ($homeMark <= 0 && $awayMark <= 0) {
            return [
                'home_score' => 0,
                'away_score' => 0,
                'winner_side' => null,
                'formatted' => null,
            ];
        }

        $winnerSide = 'draw';

        if ($homeMark !== $awayMark) {
            $homeWins = $mode === 'time'
                ? $homeMark < $awayMark
                : $homeMark > $awayMark;
            $winnerSide = $homeWins ? 'home' : 'away';
        }

        return [
            'home_score' => $winnerSide === 'home' ? 1 : 0,
            'away_score' => $winnerSide === 'away' ? 1 : 0,
            'winner_side' => $winnerSide,
            'formatted' => "{$homeMark} {$unit} – {$awayMark} {$unit}",
        ];
    }

    /**
     * Render a formatted score string for any match.
     */
    public function formatScore(?string $sportType, ?int $homeScore, ?int $awayScore, ?array $scoreDetails): ?string
    {
        if ($scoreDetails !== null && ! empty($scoreDetails)) {
            $summary = $this->computeSummary($sportType, $scoreDetails, $homeScore, $awayScore);

            return $summary['formatted'];
        }

        if ($homeScore !== null && $awayScore !== null) {
            return "{$homeScore} - {$awayScore}";
        }

        return null;
    }
}
