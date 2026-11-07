<?php

namespace Tests\Unit;

use App\Support\SportScoring\SportScoringEngine;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class SportScoringEngineTest extends TestCase
{
    private SportScoringEngine $engine;

    protected function setUp(): void
    {
        parent::setUp();
        $this->engine = new SportScoringEngine;
    }

    #[DataProvider('sportProfileDataProvider')]
    public function test_resolves_correct_scoring_profile(?string $sportType, string $expectedProfile): void
    {
        $this->assertSame($expectedProfile, $this->engine->resolveProfile($sportType));
    }

    public static function sportProfileDataProvider(): array
    {
        return [
            'null sport returns simple' => [null, SportScoringEngine::PROFILE_SIMPLE],
            'empty sport returns simple' => ['', SportScoringEngine::PROFILE_SIMPLE],
            'unknown sport returns simple' => ['Ultimate Frisbee', SportScoringEngine::PROFILE_SIMPLE],
            'volleyball is set-based' => ['Men Volleyball', SportScoringEngine::PROFILE_SET_BASED],
            'badminton is set-based' => ['Badminton Singles', SportScoringEngine::PROFILE_SET_BASED],
            'table tennis is set-based' => ['Table Tennis Doubles', SportScoringEngine::PROFILE_SET_BASED],
            'sepak takraw is set-based' => ['Sepak Takraw', SportScoringEngine::PROFILE_SET_BASED],
            'lawn tennis is tennis' => ['Lawn Tennis', SportScoringEngine::PROFILE_TENNIS],
            'tennis is tennis' => ['Tennis Singles', SportScoringEngine::PROFILE_TENNIS],
            'basketball is period-based' => ['Men Basketball 5x5', SportScoringEngine::PROFILE_PERIOD_BASED],
            'chess is chess' => ['Standard Chess', SportScoringEngine::PROFILE_CHESS],
            'taekwondo is combat' => ['Taekwondo Kyorugi', SportScoringEngine::PROFILE_COMBAT],
            'arnis is combat' => ['Arnis Anyo', SportScoringEngine::PROFILE_COMBAT],
            'mobile legends is esports' => ['Mobile Legends: Bang Bang', SportScoringEngine::PROFILE_ESPORTS],
            'mlbb is esports' => ['MLBB Tournament', SportScoringEngine::PROFILE_ESPORTS],
            'valorant is esports' => ['Valorant 5v5', SportScoringEngine::PROFILE_ESPORTS],
            'codm is esports' => ['CODM Search & Destroy', SportScoringEngine::PROFILE_ESPORTS],
            'athletics is metrics' => ['Athletics 100m Dash', SportScoringEngine::PROFILE_METRICS],
        ];
    }

    public function test_profile_config_contains_sport_specific_rules(): void
    {
        $volleyballConfig = $this->engine->getProfileConfig('Men Volleyball');
        $this->assertSame('Set', $volleyballConfig['unit_name']);
        $this->assertSame(2, $volleyballConfig['target_sets']);
        $this->assertSame(20, $volleyballConfig['regular_set_points']);
        $this->assertSame(15, $volleyballConfig['deciding_set_points']);
        $this->assertTrue($volleyballConfig['win_by_two']);

        $badmintonConfig = $this->engine->getProfileConfig('Badminton');
        $this->assertSame('Game', $badmintonConfig['unit_name']);
        $this->assertSame(21, $badmintonConfig['regular_set_points']);
        $this->assertSame(30, $badmintonConfig['cap']);

        $basketballConfig = $this->engine->getProfileConfig('Basketball');
        $this->assertSame('Quarter', $basketballConfig['unit_name']);
        $this->assertSame(['Q1', 'Q2', 'Q3', 'Q4'], $basketballConfig['periods']);
        $this->assertTrue($basketballConfig['allow_overtime']);

        $valorantConfig = $this->engine->getProfileConfig('Valorant');
        $this->assertSame('Rounds', $valorantConfig['stat_label']);

        $mlbbConfig = $this->engine->getProfileConfig('Mobile Legends');
        $this->assertSame('Kills', $mlbbConfig['stat_label']);
    }

    public function test_compute_summary_with_fallback_scores_when_score_details_empty(): void
    {
        $summary = $this->engine->computeSummary('Basketball', null, 85, 80);

        $this->assertSame(85, $summary['home_score']);
        $this->assertSame(80, $summary['away_score']);
        $this->assertSame('home', $summary['winner_side']);
        $this->assertSame('85 - 80', $summary['formatted']);

        $drawSummary = $this->engine->computeSummary('Soccer', [], 2, 2);
        $this->assertSame('draw', $drawSummary['winner_side']);
        $this->assertSame('2 - 2', $drawSummary['formatted']);
    }

    public function test_compute_set_based_summary_for_volleyball(): void
    {
        $details = [
            'sets' => [
                ['home' => 25, 'away' => 23, 'is_completed' => true],
                ['home' => 20, 'away' => 25, 'is_completed' => true],
                ['home' => 15, 'away' => 12, 'is_completed' => true],
            ],
        ];

        $summary = $this->engine->computeSummary('Volleyball', $details);

        $this->assertSame(2, $summary['home_score']);
        $this->assertSame(1, $summary['away_score']);
        $this->assertSame('home', $summary['winner_side']);
        $this->assertSame('2 - 1 (25-23, 20-25, 15-12)', $summary['formatted']);
    }

    public function test_compute_period_based_summary_with_overtime_for_basketball(): void
    {
        $details = [
            'periods' => [
                ['name' => 'Q1', 'home' => 20, 'away' => 18],
                ['name' => 'Q2', 'home' => 22, 'away' => 20],
                ['name' => 'Q3', 'home' => 18, 'away' => 22],
                ['name' => 'Q4', 'home' => 20, 'away' => 20],
            ],
            'overtimes' => [
                ['home' => 10, 'away' => 6],
            ],
        ];

        $summary = $this->engine->computeSummary('Basketball', $details);

        $this->assertSame(90, $summary['home_score']);
        $this->assertSame(86, $summary['away_score']);
        $this->assertSame('home', $summary['winner_side']);
        $this->assertSame('90 - 86 (Q1: 20-18, Q2: 22-20, Q3: 18-22, Q4: 20-20, OT1: 10-6)', $summary['formatted']);
    }

    public function test_compute_tennis_summary_pro_set(): void
    {
        $details = [
            'games' => ['home' => 8, 'away' => 5],
        ];

        $summary = $this->engine->computeSummary('Lawn Tennis', $details);

        $this->assertSame(8, $summary['home_score']);
        $this->assertSame(5, $summary['away_score']);
        $this->assertSame('home', $summary['winner_side']);
        $this->assertSame('8 - 5 (8-game pro set)', $summary['formatted']);
    }

    public function test_compute_chess_boards_summary(): void
    {
        $details = [
            'boards' => [
                ['board' => 1, 'result' => '1-0'],
                ['board' => 2, 'result' => '0.5-0.5'],
                ['board' => 3, 'result' => '0-1'],
                ['board' => 4, 'result' => '1-0'],
            ],
        ];

        $summary = $this->engine->computeSummary('Chess', $details);

        // Home: 1 + 0.5 + 0 + 1 = 2.5. Away: 0 + 0.5 + 1 + 0 = 1.5.
        $this->assertSame(3, $summary['home_score']); // rounded
        $this->assertSame(2, $summary['away_score']); // rounded
        $this->assertEqualsWithDelta(2.5, $summary['home_board_points'], 0.001);
        $this->assertEqualsWithDelta(1.5, $summary['away_board_points'], 0.001);
        $this->assertSame('home', $summary['winner_side']);
        $this->assertStringContainsString('2½', $summary['formatted']);
        $this->assertStringContainsString('1½', $summary['formatted']);

        $chessConfig = $this->engine->getProfileConfig("Chess (Men's)");
        $this->assertContains('Illegal Move', $chessConfig['methods']);
        $this->assertContains('Default / Walkover', $chessConfig['methods']);
        $this->assertContains('50-Move Rule', $chessConfig['methods']);
    }

    public function test_compute_combat_summary(): void
    {
        $details = [
            'rounds' => [
                ['home' => 12, 'away' => 8, 'is_completed' => true],
                ['home' => 15, 'away' => 9, 'is_completed' => true],
            ],
            'method' => 'Point Gap (PTG)',
        ];

        $summary = $this->engine->computeSummary('Taekwondo', $details);

        $this->assertSame(2, $summary['home_score']);
        $this->assertSame(0, $summary['away_score']);
        $this->assertSame('home', $summary['winner_side']);
        $this->assertStringContainsString('Point Gap (PTG)', $summary['formatted']);
    }

    public function test_combat_summary_honours_an_explicit_round_winner(): void
    {
        $details = [
            'rounds' => [
                ['home' => 4, 'away' => 4, 'is_completed' => true, 'winner' => 'away', 'decided_by' => 'More registered hits'],
                ['home' => 9, 'away' => 3, 'is_completed' => true, 'winner' => 'away', 'decided_by' => 'Gam-jeom (5 infractions)'],
            ],
            'method' => 'Points (PTF)',
        ];

        $summary = $this->engine->computeSummary('Taekwondo', $details);

        $this->assertSame(0, $summary['home_score']);
        $this->assertSame(2, $summary['away_score']);
        $this->assertSame('away', $summary['winner_side']);
    }

    public function test_combat_round_winner_prefers_explicit_winner_then_points(): void
    {
        $this->assertSame('home', SportScoringEngine::combatRoundWinner(['home' => 3, 'away' => 1]));
        $this->assertSame('away', SportScoringEngine::combatRoundWinner(['home' => 3, 'away' => 1, 'winner' => 'away']));
        $this->assertNull(SportScoringEngine::combatRoundWinner(['home' => 2, 'away' => 2]));
    }

    public function test_compute_esports_summary(): void
    {
        $details = [
            'games' => [
                ['winner' => 'home', 'home_stat' => 15, 'away_stat' => 10],
                ['winner' => 'away', 'home_stat' => 8, 'away_stat' => 18],
                ['winner' => 'home', 'home_stat' => 20, 'away_stat' => 12],
            ],
        ];

        $summary = $this->engine->computeSummary('Mobile Legends', $details);

        $this->assertSame(2, $summary['home_score']);
        $this->assertSame(1, $summary['away_score']);
        $this->assertSame('home', $summary['winner_side']);
        $this->assertSame('2 - 1 (G1: 15-10, G2: 8-18, G3: 20-12)', $summary['formatted']);
    }

    public function test_compute_metrics_summary_for_running_time_and_field_distance(): void
    {
        // For track time: lower mark wins
        $trackDetails = [
            'mode' => 'time',
            'unit' => 'seconds',
            'marks' => ['home' => 10.45, 'away' => 10.82],
        ];
        $trackSummary = $this->engine->computeSummary('Athletics Track', $trackDetails);
        $this->assertSame('home', $trackSummary['winner_side']);
        $this->assertSame(1, $trackSummary['home_score']);
        $this->assertSame(0, $trackSummary['away_score']);

        // For field distance: higher mark wins
        $fieldDetails = [
            'mode' => 'distance',
            'unit' => 'meters',
            'marks' => ['home' => 6.25, 'away' => 6.80],
        ];
        $fieldSummary = $this->engine->computeSummary('Athletics Field', $fieldDetails);
        $this->assertSame('away', $fieldSummary['winner_side']);
        $this->assertSame(0, $fieldSummary['home_score']);
        $this->assertSame(1, $fieldSummary['away_score']);
    }

    public function test_format_score_returns_null_when_no_scores_provided(): void
    {
        $this->assertNull($this->engine->formatScore('Basketball', null, null, null));
    }
}
