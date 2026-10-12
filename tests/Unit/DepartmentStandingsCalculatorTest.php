<?php

namespace Tests\Unit;

use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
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

    public function test_it_calculates_overall_department_standings_across_sub_sports(): void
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

    public function test_it_uses_only_official_placement_points_for_siklab_standings(): void
    {
        $event = Event::factory()->create([
            'title' => 'SIKLAB 2025',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        ]);
        $basketball = SportEvent::factory()->create([
            'event_id' => $event->id,
            'sport_type' => "Basketball (Men's)",
        ]);
        $champion = SportTeam::factory()->create([
            'sport_event_id' => $basketball->id,
            'name' => 'CHS',
            'department' => 'CHS',
        ]);
        SportTeam::factory()->create([
            'sport_event_id' => $basketball->id,
            'name' => 'CCS',
            'department' => 'CCS',
        ]);
        $basketball->update(['champion_team_id' => $champion->id]);

        $popSolo = CulturalEvent::factory()->create([
            'event_id' => $event->id,
            'cultural_type' => 'Pop Solo',
        ]);
        CulturalEntry::create([
            'cultural_event_id' => $popSolo->id,
            'department' => 'CCS',
            'contestant_name' => 'CCS Singer',
            'rank' => 1,
        ]);
        CulturalEntry::create([
            'cultural_event_id' => $popSolo->id,
            'department' => 'CHS',
            'contestant_name' => 'CHS Singer',
            'rank' => 2,
        ]);

        $result = (new DepartmentStandingsCalculator)->calculateForEvent($event);
        $rows = collect($result['departments'])->keyBy('department_code');

        $this->assertSame(29, $rows['CHS']['total_points']);
        $this->assertSame(10, $rows['CCS']['total_points']);
        $this->assertSame(0, $rows['CHS']['match_points']);
        $this->assertSame(1, $rows['CHS']['gold_medals']);
        $this->assertSame(1, $rows['CHS']['silver_medals']);
    }

    public function test_official_tally_uses_department_names_while_preserving_individual_breakdown_names(): void
    {
        $event = Event::factory()->create([
            'title' => 'SIKLAB 2026',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        ]);
        $badminton = SportEvent::factory()->create([
            'event_id' => $event->id,
            'sport_type' => "Badminton Singles (Men's)",
            'format' => 'individual',
        ]);
        SportTeam::factory()->create([
            'sport_event_id' => $badminton->id,
            'name' => 'Kenneth Louis Bermido',
            'department' => 'CCS',
        ]);
        SportTeam::factory()->create([
            'sport_event_id' => $badminton->id,
            'name' => 'Juan Dela Cruz',
            'department' => 'CCS',
        ]);
        SportTeam::factory()->create([
            'sport_event_id' => $badminton->id,
            'name' => 'Maria Santos',
            'department' => 'CHS',
        ]);

        $result = (new DepartmentStandingsCalculator)->calculateForEvent($event);
        $rows = collect($result['departments'])->keyBy('department_code');

        $this->assertCount(2, $rows);
        $this->assertSame('College of Computer Studies', $rows['CCS']['team_name']);
        $this->assertEqualsCanonicalizing(
            ['Kenneth Louis Bermido', 'Juan Dela Cruz'],
            collect($rows['CCS']['sports_breakdown'])->pluck('team_name')->all(),
        );
        $this->assertSame('College of Health Sciences', $rows['CHS']['team_name']);
    }

    public function test_scheduled_chess_matchups_do_not_award_placement_points(): void
    {
        $event = Event::factory()->create([
            'title' => 'SIKLAB 2025',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        ]);
        $chess = SportEvent::factory()->create([
            'event_id' => $event->id,
            'sport_type' => "Chess (Men's)",
            'bracket_format' => 'round_robin',
            'playoff_format' => 'none',
        ]);
        $chs = SportTeam::factory()->create([
            'sport_event_id' => $chess->id,
            'name' => 'CHS',
            'department' => 'CHS',
        ]);
        $ccs = SportTeam::factory()->create([
            'sport_event_id' => $chess->id,
            'name' => 'CCS',
            'department' => 'CCS',
        ]);
        SportMatch::factory()->create([
            'sport_event_id' => $chess->id,
            'home_team_id' => $chs->id,
            'away_team_id' => $ccs->id,
            'status' => SportMatch::STATUS_SCHEDULED,
            'phase' => SportMatch::PHASE_ROUND_ROBIN,
        ]);

        $result = (new DepartmentStandingsCalculator)->calculateForEvent($event);

        $this->assertTrue($result['is_partial']);
        $this->assertSame([0, 0], collect($result['departments'])->pluck('total_points')->all());
        $this->assertSame([null, null], collect($result['departments'])
            ->flatMap(fn (array $row): array => array_column($row['sports_breakdown'], 'rank'))
            ->all());
    }

    public function test_unfinalized_cultural_events_do_not_award_placement_points(): void
    {
        $event = Event::factory()->create([
            'title' => 'SIKLAB 2026',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        ]);

        $popSolo = CulturalEvent::factory()->create([
            'event_id' => $event->id,
            'cultural_type' => 'Pop Solo',
        ]);
        CulturalEntry::create([
            'cultural_event_id' => $popSolo->id,
            'department' => 'CCS',
            'contestant_name' => 'CCS Singer',
            'rank' => null,
        ]);
        CulturalEntry::create([
            'cultural_event_id' => $popSolo->id,
            'department' => 'CHS',
            'contestant_name' => 'CHS Singer',
            'rank' => null,
        ]);

        $result = (new DepartmentStandingsCalculator)->calculateForEvent($event);

        $this->assertTrue($result['is_partial']);
        $this->assertSame([0, 0], collect($result['departments'])->pluck('total_points')->all());
        $this->assertSame([0, 0], collect($result['departments'])->pluck('placement_points')->all());
        $this->assertSame([null, null], collect($result['departments'])
            ->flatMap(fn (array $row): array => array_column($row['sports_breakdown'], 'rank'))
            ->all());
        $this->assertSame([0, 0], collect($result['departments'])
            ->flatMap(fn (array $row): array => array_column($row['sports_breakdown'], 'points'))
            ->all());
    }

    public function test_finalized_cultural_event_awards_points_only_to_ranked_entries(): void
    {
        $event = Event::factory()->create([
            'title' => 'SIKLAB 2026',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        ]);

        $popSolo = CulturalEvent::factory()->create([
            'event_id' => $event->id,
            'cultural_type' => 'Pop Solo',
        ]);
        CulturalEntry::create([
            'cultural_event_id' => $popSolo->id,
            'department' => 'CCS',
            'contestant_name' => 'CCS Singer',
            'rank' => 1,
        ]);
        CulturalEntry::create([
            'cultural_event_id' => $popSolo->id,
            'department' => 'CHS',
            'contestant_name' => 'CHS Singer',
            'rank' => 2,
        ]);
        CulturalEntry::create([
            'cultural_event_id' => $popSolo->id,
            'department' => 'CEA',
            'contestant_name' => 'CEA Singer',
            'rank' => null, // No-show or unscored
        ]);

        $result = (new DepartmentStandingsCalculator)->calculateForEvent($event);
        $rows = collect($result['departments'])->keyBy('department_code');

        $this->assertSame(5, $rows['CCS']['total_points']);
        $this->assertSame(1, $rows['CCS']['gold_medals']);
        $this->assertSame(4, $rows['CHS']['total_points']);
        $this->assertSame(1, $rows['CHS']['silver_medals']);
        $this->assertSame(0, $rows['CEA']['total_points']);
        $this->assertSame(0, $rows['CEA']['gold_medals']);
        $this->assertSame(0, $rows['CEA']['silver_medals']);
    }
}
