<?php

namespace Tests\Unit;

use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Support\SportFixtureGenerator;
use App\Support\SportRankingsCalculator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SportRankingsCalculatorTest extends TestCase
{
    use RefreshDatabase;

    public function test_single_elimination_shares_places_and_ignores_byes(): void
    {
        $sport = $this->sport('single_elimination', 5);
        $this->assertSame('empty', $this->rankings($sport)['status']);

        $opener = $sport->matches()->where('round', 1)->where('status', SportMatch::STATUS_SCHEDULED)->firstOrFail();
        $this->complete($opener);
        $this->assertPlace($sport, $opener->away_team_id, 5, 5);

        [$firstSemi, $secondSemi] = $sport->matches()->where('round', 2)->orderBy('id')->get()->all();
        $this->complete($firstSemi);
        $this->assertPlace($sport, $firstSemi->away_team_id, null, null);

        $this->complete($secondSemi);
        $this->assertPlace($sport, $firstSemi->away_team_id, 3, 4);
        $this->assertPlace($sport, $secondSemi->away_team_id, 3, 4);
        $this->assertSame('provisional', $this->rankings($sport)['status']);

        $final = $sport->matches()->where('round', 3)->firstOrFail();
        $this->complete($final);
        $this->assertPlace($sport, $final->home_team_id, 1, 1);
        $this->assertPlace($sport, $final->away_team_id, 2, 2);
        $this->assertSame('final', $this->rankings($sport)['status']);
    }

    public function test_third_place_stays_pending_until_the_placement_match_is_decided(): void
    {
        $sport = $this->sport('single_elimination', 4, thirdPlace: true);
        foreach ($sport->matches()->where('round', 1)->get() as $match) {
            $this->complete($match);
        }
        $final = $sport->matches()->where('round', 2)->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->firstOrFail();
        $this->complete($final);
        $bronze = $sport->matches()->where('phase', SportMatch::PHASE_THIRD_PLACE)->firstOrFail();
        $this->assertPlace($sport, $bronze->home_team_id, null, null);
        $this->assertSame('provisional', $this->rankings($sport)['status']);

        $bronze->update([
            'status' => SportMatch::STATUS_COMPLETED,
            'result_type' => SportMatch::RESULT_FORFEIT,
            'awarded_winner_team_id' => $bronze->away_team_id,
        ]);
        $this->assertPlace($sport, $bronze->away_team_id, 3, 3);
        $this->assertPlace($sport, $bronze->home_team_id, 4, 4);
        $section = $this->rankings($sport);
        $this->assertSame('final', $section['status']);
        $this->assertSame(['Champion', 'Runner-up', 'Third place', 'Fourth place'], array_column($section['rows'], 'note'));
    }

    public function test_a_third_place_bye_labels_the_only_eligible_team(): void
    {
        $sport = $this->sport('single_elimination', 3, thirdPlace: true);
        $semi = $sport->matches()->where('round', 1)->where('status', SportMatch::STATUS_SCHEDULED)->firstOrFail();
        $this->complete($semi);
        $final = $sport->matches()->where('round', 2)->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->firstOrFail();
        $this->complete($final);

        $section = $this->rankings($sport);
        $this->assertSame('final', $section['status']);
        $this->assertSame(['Champion', 'Runner-up', 'Third place'], array_column($section['rows'], 'note'));
        $this->assertSame($semi->away_team_id, $section['rows'][2]['id']);
    }

    public function test_a_bracket_without_an_identifiable_final_leaves_the_top_places_pending(): void
    {
        $sport = $this->sport('single_elimination', 4);
        $sport->matches()->where('round', 2)->delete();
        foreach ($sport->matches()->where('round', 1)->get() as $match) {
            $match->update(['status' => SportMatch::STATUS_COMPLETED, 'home_score' => 21, 'away_score' => 15]);
            $this->assertPlace($sport, $match->home_team_id, null, null);
        }
        $section = $this->rankings($sport);
        $this->assertSame('provisional', $section['status']);
        $this->assertSame([3, 3, null, null], array_column($section['rows'], 'place'));
    }

    public function test_double_elimination_assigns_places_only_after_elimination_and_respects_a_final_reset(): void
    {
        $sport = $this->sport('double_elimination', 4);
        foreach ($sport->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->where('round', 1)->get() as $match) {
            $this->complete($match);
            $this->assertPlace($sport, $match->away_team_id, null, null);
        }
        $firstLoss = $sport->matches()->where('phase', SportMatch::PHASE_LOSERS_BRACKET)->where('round', 1)->firstOrFail();
        $this->complete($firstLoss);
        $this->assertPlace($sport, $firstLoss->away_team_id, 4, 4);

        $winnersFinal = $sport->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->where('round', 2)->firstOrFail();
        $this->complete($winnersFinal);
        $this->assertPlace($sport, $winnersFinal->away_team_id, null, null);

        $losersFinal = $sport->matches()->where('phase', SportMatch::PHASE_LOSERS_BRACKET)->where('round', 2)->firstOrFail();
        $this->complete($losersFinal);
        $this->assertPlace($sport, $losersFinal->away_team_id, 3, 3);

        $grandFinal = $sport->matches()->where('phase', SportMatch::PHASE_GRAND_FINAL)->firstOrFail();
        $this->complete($grandFinal);
        $this->assertPlace($sport, $grandFinal->home_team_id, 1, 1);
        $this->assertSame('final', $this->rankings($sport)['status']);

        $reset = SportMatch::factory()->create([
            'sport_event_id' => $sport->id,
            'home_team_id' => $grandFinal->away_team_id,
            'away_team_id' => $grandFinal->home_team_id,
            'phase' => SportMatch::PHASE_GRAND_FINAL_RESET,
            'round' => $grandFinal->round + 1,
        ]);
        $this->assertPlace($sport, $grandFinal->home_team_id, null, null);
        $this->assertSame('provisional', $this->rankings($sport)['status']);
        $this->complete($reset);
        $this->assertPlace($sport, $reset->home_team_id, 1, 1);
        $this->assertPlace($sport, $reset->away_team_id, 2, 2);
    }

    private function sport(string $format, int $teamCount, bool $thirdPlace = false): SportEvent
    {
        $sport = SportEvent::factory()->create([
            'event_id' => Event::factory()->sports(),
            'sport_type' => 'Basketball',
            'bracket_format' => $format,
            'has_third_place_match' => $thirdPlace,
        ]);
        SportTeam::factory()->count($teamCount)->create(['sport_event_id' => $sport->id]);
        app(SportFixtureGenerator::class)->generate($sport);

        return $sport;
    }

    private function complete(SportMatch $match): void
    {
        $match->update(['status' => SportMatch::STATUS_COMPLETED, 'home_score' => 21, 'away_score' => 15]);
        app(SportFixtureGenerator::class)->advanceWinner($match);
    }

    /**
     * @return array<string, mixed>
     */
    private function rankings(SportEvent $sport): array
    {
        return app(SportRankingsCalculator::class)->calculate(
            $sport,
            $sport->teams()->with('competitionTeam')->get(),
            $sport->matches()->get(),
            [],
            null,
        )['sections'][0];
    }

    private function assertPlace(SportEvent $sport, int $id, ?int $place, ?int $end): void
    {
        $row = collect($this->rankings($sport)['rows'])->firstWhere('id', $id);
        $this->assertNotNull($row);
        $this->assertSame([$place, $end], [$row['place'], $row['place_end']]);
    }
}
