<?php

namespace Tests\Unit;

use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Support\CspcIntramuralsRules;
use App\Support\SportStandingsCalculator;
use Illuminate\Support\Collection;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

class SportStandingsCalculatorTest extends TestCase
{
    #[Test]
    public function it_calculates_and_orders_round_robin_standings(): void
    {
        $alpha = $this->participant(1, 'Alpha');
        $beta = $this->participant(2, 'Beta');
        $gamma = $this->participant(3, 'Gamma');
        $matches = new Collection([
            $this->match(1, 2, 3, 1),
            $this->match(1, 3, 2, 2),
            $this->match(2, 3, 4, 1),
        ]);

        $standings = (new SportStandingsCalculator)->calculate(
            new Collection([$alpha, $beta, $gamma]),
            $matches,
        );

        $this->assertSame('Alpha', $standings[0]['team_name']);
        $this->assertSame(4, $standings[0]['points']);
        $this->assertSame(2, $standings[0]['played']);
        $this->assertSame(5, $standings[0]['points_for']);
        $this->assertSame(3, $standings[0]['points_against']);
        $this->assertSame(2, $standings[0]['point_diff']);
        $this->assertSame('Beta', $standings[1]['team_name']);
        $this->assertSame(3, $standings[1]['points']);
        $this->assertSame('Gamma', $standings[2]['team_name']);
        $this->assertSame(1, $standings[2]['points']);
    }

    #[Test]
    public function it_uses_custom_points_for_results(): void
    {
        $alpha = $this->participant(1, 'Alpha');
        $beta = $this->participant(2, 'Beta');
        $matches = new Collection([
            $this->match(1, 2, 2, 2),
            $this->match(1, 2, 3, 1),
        ]);

        $standings = (new SportStandingsCalculator)->calculate(
            new Collection([$alpha, $beta]),
            $matches,
            5,
            2,
            0,
        );

        $this->assertSame(7, $standings[0]['points']);
        $this->assertSame(2, $standings[1]['points']);
    }

    #[Test]
    public function it_applies_head_to_head_before_overall_score_difference(): void
    {
        $participants = new Collection([
            $this->participant(1, 'Alpha'),
            $this->participant(2, 'Beta'),
            $this->participant(3, 'Gamma'),
            $this->participant(4, 'Delta'),
        ]);
        $matches = new Collection([
            $this->match(1, 2, 1, 0),
            $this->match(1, 3, 0, 1),
            $this->match(1, 4, 1, 0),
            $this->match(2, 3, 10, 0),
            $this->match(2, 4, 10, 0),
            $this->match(3, 4, 1, 1),
        ]);
        $calculator = new SportStandingsCalculator;

        $headToHead = $calculator->calculate(
            $participants,
            $matches,
            3,
            1,
            0,
            ['head_to_head', 'point_diff', 'organizer_decision'],
        );
        $scoreDifference = $calculator->calculate(
            $participants,
            $matches,
            3,
            1,
            0,
            ['point_diff', 'organizer_decision'],
        );

        $this->assertSame('Alpha', $headToHead[0]['team_name']);
        $this->assertSame('Beta', $scoreDifference[0]['team_name']);
    }

    #[Test]
    public function it_returns_an_unresolved_tie_group_for_organizer_review(): void
    {
        $standings = (new SportStandingsCalculator)->calculate(
            new Collection([
                $this->participant(1, 'Alpha'),
                $this->participant(2, 'Beta'),
            ]),
            new Collection([$this->match(1, 2, 1, 1)]),
            3,
            1,
            0,
            ['organizer_decision'],
        );

        $this->assertTrue($standings[0]['is_tied']);
        $this->assertSame($standings[0]['tie_group'], $standings[1]['tie_group']);
        $this->assertSame(1, $standings[0]['rank']);
        $this->assertSame(1, $standings[1]['rank']);
    }

    #[Test]
    public function it_ranks_four_board_chess_by_match_points_then_board_points_and_head_to_head(): void
    {
        $ccs = $this->participant(1, 'CCS');
        $cea = $this->participant(2, 'CEA');
        $cas = $this->participant(3, 'CAS');

        // CCS beats CEA 2.5-1.5 (+2 MP), ties CAS 2-2 (+1 MP) => 3 MP, 4.5 GP
        // CEA beats CAS 4-0 (+2 MP), loses to CCS 1.5-2.5 (0 MP) => 2 MP, 5.5 GP
        // Notice: under FIDE/SCUAA Match Points primary, CCS (3 MP) ranks ahead of CEA (2 MP)
        // despite CEA having more raw board points (5.5 vs 4.5).
        $matches = new Collection([
            $this->chessMatch(1, 2, ['1-0', '0.5-0.5', '1-0', '0-1']),
            $this->chessMatch(1, 3, ['1-0', '0-1', '0.5-0.5', '0.5-0.5']),
            $this->chessMatch(2, 3, ['1-0', '1-0', '1-0', '1-0']),
        ]);

        $standings = (new SportStandingsCalculator)->calculate(
            new Collection([$ccs, $cea, $cas]),
            $matches,
            2,
            1,
            0,
            CspcIntramuralsRules::CHESS_TIE_BREAKERS,
        );

        $this->assertSame('CCS', $standings[0]['team_name']);
        $this->assertSame(3, $standings[0]['points']);
        $this->assertSame(2, $standings[0]['played']);
        $this->assertSame(1, $standings[0]['wins']);
        $this->assertSame(1, $standings[0]['draws']);
        $this->assertSame(0, $standings[0]['losses']);
        $this->assertEqualsWithDelta(4.5, $standings[0]['points_for'], 0.001);
        $this->assertSame(3, $standings[0]['board_wins']);
        $this->assertSame(3, $standings[0]['board_draws']);
        $this->assertSame(2, $standings[0]['board_losses']);

        $this->assertSame('CEA', $standings[1]['team_name']);
        $this->assertSame(2, $standings[1]['points']);
        $this->assertEqualsWithDelta(5.5, $standings[1]['points_for'], 0.001);

        $this->assertSame('CAS', $standings[2]['team_name']);
        $this->assertSame(1, $standings[2]['points']);
        $this->assertSame(0, $standings[2]['wins']);
        $this->assertSame(1, $standings[2]['draws']);
        $this->assertSame(1, $standings[2]['losses']);
    }

    #[Test]
    public function it_breaks_four_board_chess_match_point_ties_using_total_board_points_then_head_to_head(): void
    {
        $alpha = $this->participant(1, 'Alpha');
        $beta = $this->participant(2, 'Beta');
        $gamma = $this->participant(3, 'Gamma');
        $delta = $this->participant(4, 'Delta');

        // Alpha & Beta both finish 2W-0D-1L (4 MP):
        // Beta beats Alpha 2.5-1.5, loses to Gamma 1.5-2.5, beats Delta 3-1 => 4 MP, 7.0 GP
        // Alpha loses to Beta 1.5-2.5, beats Gamma 4-0, beats Delta 4-0 => 4 MP, 9.5 GP
        // Total Board Points (points_for) breaks the 4 MP tie in Alpha's favour (9.5 GP > 7.0 GP).
        $matches = new Collection([
            $this->chessMatch(1, 2, ['0-1', '0-1', '1-0', '0.5-0.5']),
            $this->chessMatch(1, 3, ['1-0', '1-0', '1-0', '1-0']),
            $this->chessMatch(1, 4, ['1-0', '1-0', '1-0', '1-0']),
            $this->chessMatch(2, 3, ['0-1', '0-1', '1-0', '0.5-0.5']),
            $this->chessMatch(2, 4, ['1-0', '1-0', '1-0', '0-1']),
            $this->chessMatch(3, 4, ['1-0', '1-0', '0.5-0.5', '0-1']),
        ]);

        $standings = (new SportStandingsCalculator)->calculate(
            new Collection([$alpha, $beta, $gamma, $delta]),
            $matches,
            2,
            1,
            0,
            CspcIntramuralsRules::CHESS_TIE_BREAKERS,
        );

        $this->assertSame('Alpha', $standings[0]['team_name']);
        $this->assertEqualsWithDelta(9.5, $standings[0]['points_for'], 0.001);
        $this->assertSame('Beta', $standings[1]['team_name']);
        $this->assertEqualsWithDelta(7.0, $standings[1]['points_for'], 0.001);
    }

    private function participant(int $id, string $name): SportTeam
    {
        $participant = new SportTeam([
            'name' => $name,
            'department' => 'CCS',
        ]);
        $participant->id = $id;

        return $participant;
    }

    private function match(int $homeId, int $awayId, int $homeScore, int $awayScore): SportMatch
    {
        return new SportMatch([
            'home_team_id' => $homeId,
            'away_team_id' => $awayId,
            'status' => SportMatch::STATUS_COMPLETED,
            'home_score' => $homeScore,
            'away_score' => $awayScore,
        ]);
    }

    /**
     * @param  list<string>  $boardResults
     */
    private function chessMatch(int $homeId, int $awayId, array $boardResults): SportMatch
    {
        $boards = [];
        $homePts = 0.0;
        $awayPts = 0.0;

        foreach ($boardResults as $index => $res) {
            $boards[] = [
                'board' => $index + 1,
                'result' => $res,
                'method' => $res === '0.5-0.5' ? 'Draw Agreement' : 'Checkmate',
            ];
            if ($res === '1-0') {
                $homePts += 1.0;
            } elseif ($res === '0-1') {
                $awayPts += 1.0;
            } elseif ($res === '0.5-0.5') {
                $homePts += 0.5;
                $awayPts += 0.5;
            }
        }

        return new SportMatch([
            'home_team_id' => $homeId,
            'away_team_id' => $awayId,
            'status' => SportMatch::STATUS_COMPLETED,
            'home_score' => (int) round($homePts),
            'away_score' => (int) round($awayPts),
            'score_details' => [
                'scoring_mode' => 'boards',
                'boards' => $boards,
                'home_board_points' => $homePts,
                'away_board_points' => $awayPts,
            ],
        ]);
    }
}
