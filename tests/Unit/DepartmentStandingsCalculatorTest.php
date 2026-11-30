<?php

namespace Tests\Unit;

use App\Models\CompetitionTeam;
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
            'participation_status' => CulturalEntry::PARTICIPATED,
            'rank' => 1,
        ]);
        CulturalEntry::create([
            'cultural_event_id' => $popSolo->id,
            'department' => 'CHS',
            'contestant_name' => 'CHS Singer',
            'participation_status' => CulturalEntry::PARTICIPATED,
            'rank' => 2,
        ]);

        $popSolo->update(['finalized_at' => now()]);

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

    public function test_finalized_cultural_event_awards_no_points_to_nonparticipants(): void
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
            'participation_status' => CulturalEntry::PARTICIPATED,
            'rank' => 1,
        ]);
        CulturalEntry::create([
            'cultural_event_id' => $popSolo->id,
            'department' => 'CHS',
            'contestant_name' => 'CHS Singer',
            'participation_status' => CulturalEntry::PARTICIPATED,
            'rank' => 2,
        ]);
        CulturalEntry::create([
            'cultural_event_id' => $popSolo->id,
            'department' => 'CEA',
            'contestant_name' => 'CEA Singer',
            'participation_status' => CulturalEntry::DID_NOT_PARTICIPATE,
            'rank' => null,
        ]);

        $popSolo->update(['finalized_at' => now()]);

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

    public function test_cultural_tally_ranks_departments_by_points_and_medals_across_contests(): void
    {
        $event = Event::factory()->create([
            'title' => 'SIKLAB 2026',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        ]);

        $popSolo = CulturalEvent::factory()->create([
            'event_id' => $event->id,
            'cultural_type' => 'Pop Solo',
        ]);
        foreach ([['CCS', 1], ['CHS', 2], ['CEA', 3]] as [$department, $rank]) {
            CulturalEntry::create([
                'cultural_event_id' => $popSolo->id,
                'department' => $department,
                'contestant_name' => $department.' Singer',
                'participation_status' => CulturalEntry::PARTICIPATED,
                'rank' => $rank,
            ]);
        }

        $pending = CulturalEvent::factory()->create([
            'event_id' => $event->id,
            'cultural_type' => 'Kundiman',
        ]);
        CulturalEntry::create([
            'cultural_event_id' => $pending->id,
            'department' => 'CHS',
            'contestant_name' => 'CHS Kundiman',
            'rank' => null,
        ]);

        $popSolo->update(['finalized_at' => now()]);

        $result = (new DepartmentStandingsCalculator)->calculateCulturalForEvent($event);
        $rows = collect($result['departments'])->keyBy('department_code');

        $this->assertSame(2, $result['contests_total']);
        $this->assertSame(1, $result['contests_finalized']);
        $this->assertTrue($result['is_partial']);
        $this->assertSame(['CCS', 'CHS', 'CEA'], collect($result['departments'])->pluck('department_code')->all());
        $this->assertSame([1, 2, 3], collect($result['departments'])->pluck('rank')->all());
        $this->assertSame(5, $rows['CCS']['points']);
        $this->assertSame(1, $rows['CCS']['gold_medals']);
        $this->assertSame(4, $rows['CHS']['points']);
        $this->assertSame(1, $rows['CHS']['silver_medals']);
        $this->assertSame(2, $rows['CHS']['contests_entered']);
        $this->assertSame(1, $rows['CEA']['bronze_medals']);
    }

    public function test_cultural_tally_shares_rank_when_departments_are_fully_tied(): void
    {
        $event = Event::factory()->create([
            'title' => 'SIKLAB 2026',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        ]);

        foreach (['Pop Solo', 'Kundiman'] as $contestType) {
            $contest = CulturalEvent::factory()->create([
                'event_id' => $event->id,
                'cultural_type' => $contestType,
            ]);
            $winner = $contestType === 'Pop Solo' ? 'CCS' : 'CHS';
            $other = $contestType === 'Pop Solo' ? 'CHS' : 'CCS';

            CulturalEntry::create([
                'cultural_event_id' => $contest->id,
                'department' => $winner,
                'contestant_name' => $winner.' Entry',
                'participation_status' => CulturalEntry::PARTICIPATED,
                'rank' => 1,
            ]);
            CulturalEntry::create([
                'cultural_event_id' => $contest->id,
                'department' => $other,
                'contestant_name' => $other.' Entry',
                'participation_status' => CulturalEntry::PARTICIPATED,
                'rank' => 2,
            ]);
            $contest->update(['finalized_at' => now()]);
        }

        $result = (new DepartmentStandingsCalculator)->calculateCulturalForEvent($event);

        $this->assertFalse($result['is_partial']);
        $this->assertSame([1, 1], collect($result['departments'])->pluck('rank')->all());
        $this->assertSame(
            $result['departments'][0]['points'],
            $result['departments'][1]['points'],
        );
    }

    public function test_subpoint_sport_calculates_division_medals_and_rolls_up_into_tier_25_general_points(): void
    {
        $event = Event::factory()->create([
            'title' => 'SIKLAB 2026',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        ]);

        $taekwondo = SportEvent::factory()->create([
            'event_id' => $event->id,
            'sport_type' => "Taekwondo (Men's)",
            'bracket_format' => 'single_elimination',
        ]);

        $ccs = SportTeam::factory()->create(['sport_event_id' => $taekwondo->id, 'department' => 'CCS', 'name' => 'CCS Solis']);
        $chs = SportTeam::factory()->create(['sport_event_id' => $taekwondo->id, 'department' => 'CHS', 'name' => 'CHS Amethyst']);
        $cba = SportTeam::factory()->create(['sport_event_id' => $taekwondo->id, 'department' => 'CBA', 'name' => 'CBA Titans']);

        // Division 63kg: CCS beats CHS in final, CBA in 3rd place
        // Final match: CCS (W) vs CHS (L)
        SportMatch::factory()->create([
            'sport_event_id' => $taekwondo->id,
            'round' => 2,
            'phase' => SportMatch::PHASE_WINNERS_BRACKET,
            'bracket_key' => '63kg-W-R2-M1',
            'status' => SportMatch::STATUS_COMPLETED,
            'home_team_id' => $ccs->id,
            'away_team_id' => $chs->id,
            'home_score' => 2,
            'away_score' => 1,
            'winner_to_match_id' => null,
            'score_details' => ['division' => '63kg'],
        ]);
        // 3rd place match: CBA (W)
        SportMatch::factory()->create([
            'sport_event_id' => $taekwondo->id,
            'round' => 2,
            'phase' => SportMatch::PHASE_THIRD_PLACE,
            'bracket_key' => '63kg-3RD-PLACE',
            'status' => SportMatch::STATUS_COMPLETED,
            'home_team_id' => $cba->id,
            'away_team_id' => null,
            'awarded_winner_team_id' => $cba->id,
            'result_type' => SportMatch::RESULT_BYE,
            'score_details' => ['division' => '63kg'],
        ]);

        $calculator = new DepartmentStandingsCalculator;
        $subpointData = $calculator->calculateSubpointStandings($taekwondo);

        $this->assertNotNull($subpointData);
        $this->assertSame("Taekwondo (Men's)", $subpointData['sport_type']);
        $this->assertSame(25, $subpointData['tier_points']['champion']);

        $rankings = collect($subpointData['department_totals'])->keyBy('department_code');
        // CCS has 5 subpoints (Gold in 63kg) -> 1st place -> 25 general points
        $this->assertSame(5, $rankings['CCS']['subpoints']);
        $this->assertSame(1, $rankings['CCS']['gold']);
        $this->assertSame(1, $rankings['CCS']['rank']);
        $this->assertSame(25, $rankings['CCS']['general_points']);

        // CHS has 4 subpoints (Silver in 63kg) -> 2nd place -> 20 general points
        $this->assertSame(4, $rankings['CHS']['subpoints']);
        $this->assertSame(1, $rankings['CHS']['silver']);
        $this->assertSame(2, $rankings['CHS']['rank']);
        $this->assertSame(20, $rankings['CHS']['general_points']);

        // CBA has 3 subpoints (Bronze in 63kg) -> 3rd place -> 15 general points
        $this->assertSame(3, $rankings['CBA']['subpoints']);
        $this->assertSame(1, $rankings['CBA']['bronze']);
        $this->assertSame(3, $rankings['CBA']['rank']);
        $this->assertSame(15, $rankings['CBA']['general_points']);

        // Full event rollup
        $overall = $calculator->calculateForEvent($event);
        $deptRows = collect($overall['departments'])->keyBy('department_code');

        $this->assertSame(25, $deptRows['CCS']['total_points']);
        $this->assertSame(20, $deptRows['CHS']['total_points']);
        $this->assertSame(15, $deptRows['CBA']['total_points']);
    }

    public function test_combat_sub_points_are_rolled_up_into_one_row_per_department_across_weight_classes(): void
    {
        $event = Event::factory()->create([
            'title' => 'SIKLAB 2026',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        ]);

        $arnis = SportEvent::factory()->create([
            'event_id' => $event->id,
            'sport_type' => "Arnis (Men's)",
            'bracket_format' => 'single_elimination',
        ]);

        $entries = [];
        foreach (['65kg', '72kg'] as $weightClass) {
            foreach (['CCS', 'CHS'] as $department) {
                $entries[$weightClass][$department] = SportTeam::factory()->create([
                    'sport_event_id' => $arnis->id,
                    'department' => $department,
                    'name' => "{$department} ({$weightClass})",
                ]);
            }
        }

        // CCS wins 65kg, CHS wins 72kg: both finish level on 9 sub-points and one gold, one silver each
        foreach (['65kg' => ['CCS', 'CHS'], '72kg' => ['CHS', 'CCS']] as $weightClass => [$winner, $loser]) {
            SportMatch::factory()->create([
                'sport_event_id' => $arnis->id,
                'round' => 1,
                'phase' => SportMatch::PHASE_WINNERS_BRACKET,
                'bracket_key' => "{$weightClass}-W-R1-M1",
                'status' => SportMatch::STATUS_COMPLETED,
                'home_team_id' => $entries[$weightClass][$winner]->id,
                'away_team_id' => $entries[$weightClass][$loser]->id,
                'home_score' => 2,
                'away_score' => 0,
                'winner_to_match_id' => null,
                'score_details' => ['division' => $weightClass],
            ]);
        }

        $standings = (new DepartmentStandingsCalculator)->calculateSubpointStandings($arnis);
        $rows = collect($standings['department_totals'])->keyBy('department_code');

        $this->assertCount(2, $standings['department_totals']);
        $this->assertSame(9, $rows['CCS']['subpoints']);
        $this->assertSame(9, $rows['CHS']['subpoints']);
        $this->assertSame(['65kg' => 5, '72kg' => 4], $rows['CCS']['division_points']);
        $this->assertSame(1, $rows['CCS']['gold']);
        $this->assertSame(1, $rows['CCS']['silver']);

        // Level on every count: shared rank, flagged for a playoff, and general points are given once each
        $this->assertSame(1, $rows['CCS']['rank']);
        $this->assertSame(1, $rows['CHS']['rank']);
        $this->assertTrue($rows['CCS']['playoff_required']);
        $this->assertSame(25, $rows['CCS']['general_points']);

        $overall = (new DepartmentStandingsCalculator)->calculateForEvent($event);
        $this->assertSame(25, collect($overall['departments'])->firstWhere('department_code', 'CCS')['total_points']);
    }

    public function test_overall_scoring_mode_medals_ranks_by_gold_silver_bronze_before_placement_points(): void
    {
        $event = Event::factory()->create([
            'title' => 'SIKLAB Medal Tally 2025',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
            'overall_scoring_mode' => Event::SCORING_MODE_MEDALS,
        ]);

        // CCS wins 1 Gold in Pop Solo (Tier 5 -> 5 pts) + Participation in Basketball & Volleyball (5 + 5 = 10 pts) => Total: 15 pts, 1 Gold
        // CHS wins 0 Gold, 2 Silvers in Basketball & Volleyball (Tier 25 -> 20 + 20 = 40 pts) => Total: 40 pts, 0 Gold, 2 Silver
        // CEA wins 1 Gold in Basketball (25 pts) and 1 Gold in Volleyball (25 pts) => Total: 50 pts, 2 Gold
        foreach (["Basketball (Men's)", "Volleyball (Men's)"] as $sportType) {
            $sport = SportEvent::factory()->create([
                'event_id' => $event->id,
                'sport_type' => $sportType,
                'bracket_format' => 'single_elimination',
            ]);

            $cea = SportTeam::factory()->create([
                'sport_event_id' => $sport->id,
                'name' => 'CEA',
                'department' => 'CEA',
            ]);
            $chs = SportTeam::factory()->create([
                'sport_event_id' => $sport->id,
                'name' => 'CHS',
                'department' => 'CHS',
            ]);
            SportTeam::factory()->create([
                'sport_event_id' => $sport->id,
                'name' => 'CCS',
                'department' => 'CCS',
            ]);

            SportMatch::factory()->create([
                'sport_event_id' => $sport->id,
                'phase' => SportMatch::PHASE_MAIN,
                'round' => 1,
                'status' => SportMatch::STATUS_COMPLETED,
                'home_team_id' => $cea->id,
                'away_team_id' => $chs->id,
                'home_score' => 80,
                'away_score' => 70,
                'winner_to_match_id' => null,
            ]);

            $sport->update(['champion_team_id' => $cea->id]);
        }

        $popSolo = CulturalEvent::factory()->create([
            'event_id' => $event->id,
            'cultural_type' => 'Pop Solo',
        ]);
        CulturalEntry::create([
            'cultural_event_id' => $popSolo->id,
            'department' => 'CCS',
            'contestant_name' => 'CCS Soloist',
            'participation_status' => CulturalEntry::PARTICIPATED,
            'rank' => 1,
        ]);

        $popSolo->update(['finalized_at' => now()]);

        $calculator = new DepartmentStandingsCalculator;

        // 1. In Medals mode: CEA (2 Gold, 50 pts) > CCS (1 Gold, 15 pts) > CHS (0 Gold, 2 Silver, 40 pts)
        $medalsResult = $calculator->calculateForEvent($event);
        $this->assertSame(Event::SCORING_MODE_MEDALS, $medalsResult['overall_scoring_mode']);
        $this->assertSame(['CEA', 'CCS', 'CHS'], array_column($medalsResult['departments'], 'department_code'));
        $this->assertSame([1, 2, 3], array_column($medalsResult['departments'], 'rank'));

        // 2. In Placement mode: CEA (50 pts) > CHS (40 pts) > CCS (15 pts)
        $event->update(['overall_scoring_mode' => Event::SCORING_MODE_PLACEMENT]);
        $placementResult = $calculator->calculateForEvent($event->fresh());
        $this->assertSame(Event::SCORING_MODE_PLACEMENT, $placementResult['overall_scoring_mode']);
        $this->assertSame(['CEA', 'CHS', 'CCS'], array_column($placementResult['departments'], 'department_code'));
    }

    public function test_it_unifies_sports_and_cultural_events_for_custom_declared_teams(): void
    {
        $event = Event::factory()->create([
            'title' => 'SIKLAB 2025: Patiribayan',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
            'overall_scoring_mode' => Event::SCORING_MODE_PLACEMENT,
        ]);

        $team1 = CompetitionTeam::create([
            'event_id' => $event->id,
            'name' => '1st Year',
            'code' => '1ST',
            'color' => '#3b82f6',
            'department' => null,
        ]);

        $team2 = CompetitionTeam::create([
            'event_id' => $event->id,
            'name' => '2nd Year',
            'code' => '2ND',
            'color' => '#64748b',
            'department' => null,
        ]);

        $team3 = CompetitionTeam::create([
            'event_id' => $event->id,
            'name' => '3rd Year',
            'code' => '3RD',
            'color' => '#eab308',
            'department' => null,
        ]);

        $team4 = CompetitionTeam::create([
            'event_id' => $event->id,
            'name' => '4th Year',
            'code' => '4TH',
            'color' => '#a855f7',
            'department' => null,
        ]);

        // Create sport event (Basketball Men's)
        $basketball = SportEvent::factory()->create([
            'event_id' => $event->id,
            'sport_type' => 'basketball_men',
            'format' => 'team',
            'bracket_format' => 'single_elimination',
        ]);

        $bbTeam1 = SportTeam::create([
            'sport_event_id' => $basketball->id,
            'competition_team_id' => $team1->id,
            'name' => '1st Year',
            'department' => null,
        ]);

        $bbTeam2 = SportTeam::create([
            'sport_event_id' => $basketball->id,
            'competition_team_id' => $team2->id,
            'name' => '2nd Year',
            'department' => null,
        ]);

        $bbTeam3 = SportTeam::create([
            'sport_event_id' => $basketball->id,
            'competition_team_id' => $team3->id,
            'name' => '3rd Year',
            'department' => null,
        ]);

        $bbTeam4 = SportTeam::create([
            'sport_event_id' => $basketball->id,
            'competition_team_id' => $team4->id,
            'name' => '4th Year',
            'department' => null,
        ]);

        SportMatch::factory()->create([
            'sport_event_id' => $basketball->id,
            'phase' => SportMatch::PHASE_MAIN,
            'round' => 1,
            'status' => SportMatch::STATUS_COMPLETED,
            'home_team_id' => $bbTeam1->id,
            'away_team_id' => $bbTeam2->id,
            'home_score' => 85,
            'away_score' => 70,
            'winner_to_match_id' => null,
        ]);

        $basketball->update(['champion_team_id' => $bbTeam1->id]);

        // Create cultural event (Vocal Solo)
        $vocalSolo = CulturalEvent::factory()->create([
            'event_id' => $event->id,
            'cultural_type' => 'Vocal Solo',
        ]);

        CulturalEntry::create([
            'cultural_event_id' => $vocalSolo->id,
            'competition_team_id' => $team1->id,
            'department' => '1ST',
            'contestant_name' => '1st Year Contestant',
            'participation_status' => CulturalEntry::PARTICIPATED,
            'rank' => 1,
        ]);

        CulturalEntry::create([
            'cultural_event_id' => $vocalSolo->id,
            'competition_team_id' => $team3->id,
            'department' => '3RD',
            'contestant_name' => '3rd Year Contestant',
            'participation_status' => CulturalEntry::PARTICIPATED,
            'rank' => 2,
        ]);

        CulturalEntry::create([
            'cultural_event_id' => $vocalSolo->id,
            'competition_team_id' => $team2->id,
            'department' => '2ND',
            'contestant_name' => '2nd Year Contestant',
            'participation_status' => CulturalEntry::PARTICIPATED,
            'rank' => 3,
        ]);

        CulturalEntry::create([
            'cultural_event_id' => $vocalSolo->id,
            'competition_team_id' => $team4->id,
            'department' => '4TH',
            'contestant_name' => '4th Year Contestant',
            'participation_status' => CulturalEntry::PARTICIPATED,
            'rank' => null,
        ]);

        $vocalSolo->update(['finalized_at' => now()]);

        $calculator = new DepartmentStandingsCalculator;
        $overall = $calculator->calculateForEvent($event->fresh());

        $this->assertNotNull($overall);
        // Assert exactly 4 declared teams (not 8 split rows)
        $this->assertCount(4, $overall['departments']);

        $codes = array_column($overall['departments'], 'department_code');
        $this->assertContains('1ST', $codes);
        $this->assertContains('2ND', $codes);
        $this->assertContains('3RD', $codes);
        $this->assertContains('4TH', $codes);

        $teamNames = array_column($overall['departments'], 'team_name');
        $this->assertContains('1st Year', $teamNames);
        $this->assertContains('2nd Year', $teamNames);
        $this->assertContains('3rd Year', $teamNames);
        $this->assertContains('4th Year', $teamNames);

        // 1st Year is Rank 1 with points from Basketball (25 pts) + Vocal Solo (5 pts) = 30 pts, and 2 Gold medals
        $rank1 = $overall['departments'][0];
        $this->assertSame('1st Year', $rank1['team_name']);
        $this->assertSame('1ST', $rank1['department_code']);
        $this->assertSame(30, $rank1['total_points']);
        $this->assertSame(2, $rank1['gold_medals']);
        // Breakdown has both basketball and vocal solo entries
        $this->assertCount(2, $rank1['sports_breakdown']);

        // Cultural standalone standings should also show exactly 4 declared teams with proper names
        $culturalStandings = $calculator->calculateCulturalForEvent($event->fresh());
        $this->assertCount(4, $culturalStandings['departments']);
        $cultCodes = array_column($culturalStandings['departments'], 'department_code');
        $this->assertContains('1ST', $cultCodes);
        $this->assertContains('2ND', $cultCodes);
        $this->assertContains('3RD', $cultCodes);
        $this->assertContains('4TH', $cultCodes);
        $cultNames = array_column($culturalStandings['departments'], 'team_name');
        $this->assertContains('1st Year', $cultNames);
    }
}
