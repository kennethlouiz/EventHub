<?php

namespace Tests\Unit;

use App\Models\SportMatch;
use App\Models\SportTeam;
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
}
