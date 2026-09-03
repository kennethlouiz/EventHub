<?php

namespace Tests\Unit;

use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Support\DepartmentStandingsCalculator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DepartmentStandingsCalculatorTest extends TestCase
{
    use RefreshDatabase;

    public function it_calculates_overall_department_standings_across_sub_sports(): void
    {
        $event = Event::factory()->create(['title' => 'CSPC Intramurals 2025']);

        // Create Basketball sub-event
        $basketball = SportEvent::factory()->create([
            'event_id' => $event->id,
            'sport_type' => 'basketball_men',
            'win_points' => 3,
            'draw_points' => 1,
            'loss_points' => 0,
        ]);

        // Create Volleyball sub-event
        $volleyball = SportEvent::factory()->create([
            'event_id' => $event->id,
            'sport_type' => 'volleyball_women',
            'win_points' => 3,
            'draw_points' => 1,
            'loss_points' => 0,
        ]);

        // Create teams for CHS and CCS
        $chsBasketball = SportTeam::factory()->create([
            'sport_event_id' => $basketball->id,
            'name' => 'CHS Amethyst',
            'department' => 'CHS',
        ]);
        $ccsBasketball = SportTeam::factory()->create([
            'sport_event_id' => $basketball->id,
            'name' => 'CCS Solis',
            'department' => 'CCS',
        ]);

        $chsVolleyball = SportTeam::factory()->create([
            'sport_event_id' => $volleyball->id,
            'name' => 'CHS Amethyst',
            'department' => 'CHS',
        ]);
        $ccsVolleyball = SportTeam::factory()->create([
            'sport_event_id' => $volleyball->id,
            'name' => 'CCS Solis',
            'department' => 'CCS',
        ]);

        // Completed Basketball Match: CHS beats CCS (85 - 70)
        SportMatch::factory()->create([
            'sport_event_id' => $basketball->id,
            'phase' => SportMatch::PHASE_ROUND_ROBIN,
            'status' => SportMatch::STATUS_COMPLETED,
            'home_team_id' => $chsBasketball->id,
            'away_team_id' => $ccsBasketball->id,
            'home_score' => 85,
            'away_score' => 70,
        ]);

        // Completed Volleyball Match: CHS beats CCS (3 - 1)
        SportMatch::factory()->create([
            'sport_event_id' => $volleyball->id,
            'phase' => SportMatch::PHASE_ROUND_ROBIN,
            'status' => SportMatch::STATUS_COMPLETED,
            'home_team_id' => $chsVolleyball->id,
            'away_team_id' => $ccsVolleyball->id,
            'home_score' => 3,
            'away_score' => 1,
        ]);

        $calculator = new DepartmentStandingsCalculator;
        $result = $calculator->calculateForEvent($event);

        $this->assertSame($event->id, $result['event_id']);
        $this->assertSame(2, $result['total_sports']);
        $this->assertCount(2, $result['departments']);

        // Rank 1: CHS (6 points: 3 from BB + 3 from VB)
        $rank1 = $result['departments'][0];
        $this->assertSame('CHS', $rank1['department_code']);
        $this->assertSame(1, $rank1['rank']);
        $this->assertSame(6, $rank1['total_points']);
        $this->assertSame(2, $rank1['wins']);
        $this->assertSame(0, $rank1['losses']);

        // Rank 2: CCS (0 points)
        $rank2 = $result['departments'][1];
        $this->assertSame('CCS', $rank2['department_code']);
        $this->assertSame(2, $rank2['rank']);
        $this->assertSame(0, $rank2['total_points']);
        $this->assertSame(0, $rank2['wins']);
        $this->assertSame(2, $rank2['losses']);
    }
}
