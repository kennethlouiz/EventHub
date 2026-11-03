<?php

namespace Tests\Unit;

use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Support\SportByeResolver;
use App\Support\SportFixtureGenerator;
use App\Support\SportScheduleAllocator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class SportByeResolverTest extends TestCase
{
    use RefreshDatabase;

    #[Test]
    public function completed_bye_match_marks_only_its_empty_slot_as_bye(): void
    {
        $sport = $this->sport('single_elimination');
        SportTeam::factory()->count(5)->create(['sport_event_id' => $sport->id]);
        app(SportFixtureGenerator::class)->generate($sport);

        $matches = $sport->matches()->get();
        $slots = app(SportByeResolver::class)->byeSlots($matches);
        $byeMatches = $matches->where('result_type', SportMatch::RESULT_BYE);

        $this->assertCount(3, $byeMatches);

        foreach ($byeMatches as $match) {
            $emptySide = $match->home_team_id === null ? 'home' : 'away';
            $filledSide = $emptySide === 'home' ? 'away' : 'home';

            $this->assertTrue($slots[$match->id][$emptySide]);
            $this->assertFalse($slots[$match->id][$filledSide]);
        }

        $this->assertEqualsCanonicalizing($byeMatches->pluck('id')->all(), array_keys($slots));
    }

    #[Test]
    public function paired_byes_do_not_make_the_next_round_a_bye(): void
    {
        $sport = $this->sport('single_elimination');
        SportTeam::factory()->count(9)->create(['sport_event_id' => $sport->id]);
        app(SportFixtureGenerator::class)->generate($sport);

        $slots = app(SportByeResolver::class)->byeSlots($sport->matches()->get());
        $roundTwoIds = $sport->matches()->where('round', 2)->pluck('id');

        foreach ($roundTwoIds as $id) {
            $this->assertArrayNotHasKey($id, $slots);
        }
    }

    #[Test]
    public function double_elimination_marks_the_loser_slot_fed_by_a_bye_but_not_slots_waiting_on_real_matches(): void
    {
        $sport = $this->sport('double_elimination');
        SportTeam::factory()->count(7)->create(['sport_event_id' => $sport->id]);
        app(SportFixtureGenerator::class)->generate($sport);

        $matches = $sport->matches()->get();
        $slots = app(SportByeResolver::class)->byeSlots($matches);
        $realByes = $matches->where('result_type', SportMatch::RESULT_BYE);

        $this->assertCount(1, $realByes);

        $winnersBye = $realByes->first();
        $loserTarget = $matches->firstWhere('id', $winnersBye->loser_to_match_id);

        $this->assertTrue($slots[$loserTarget->id][$winnersBye->loser_to_slot]);

        $otherSide = $winnersBye->loser_to_slot === 'home' ? 'away' : 'home';
        $this->assertFalse($slots[$loserTarget->id][$otherSide]);

        foreach ($matches->where('phase', SportMatch::PHASE_GRAND_FINAL) as $grandFinal) {
            $this->assertArrayNotHasKey($grandFinal->id, $slots);
        }

        foreach ($slots as $matchId => $sides) {
            $match = $matches->firstWhere('id', $matchId);

            if ($sides['home']) {
                $this->assertNull($match->home_team_id);
            }

            if ($sides['away']) {
                $this->assertNull($match->away_team_id);
            }
        }
    }

    #[Test]
    public function allocator_never_schedules_bye_matches_including_pending_ones(): void
    {
        $event = Event::factory()->competition('sports')->create([
            'start_datetime' => now()->addDay()->format('Y-m-d 08:00:00'),
            'end_datetime' => now()->addDays(4)->format('Y-m-d 18:00:00'),
        ]);
        $sport = SportEvent::factory()->create([
            'event_id' => $event->id,
            'bracket_format' => 'double_elimination',
            'format' => 'team',
        ]);
        SportTeam::factory()->count(7)->create(['sport_event_id' => $sport->id]);
        app(SportFixtureGenerator::class)->generate($sport);

        $byeIds = array_keys(app(SportByeResolver::class)->byeSlots($sport->matches()->get()));
        $this->assertGreaterThanOrEqual(2, count($byeIds));

        $allocator = app(SportScheduleAllocator::class);
        $allocator->allocate($sport->fresh(['event']), $sport->matches()->get(), SportScheduleAllocator::MODE_RESET);

        $matches = $sport->matches()->get();

        foreach ($matches->whereIn('id', $byeIds) as $match) {
            $this->assertNull($match->scheduled_at);
            $this->assertNull($match->venue);
        }

        foreach ($matches->whereNotIn('id', $byeIds)->where('status', SportMatch::STATUS_SCHEDULED) as $match) {
            $this->assertNotNull($match->scheduled_at, "Match {$match->id} should be scheduled.");
        }
    }

    private function sport(string $bracketFormat): SportEvent
    {
        $event = Event::factory()->competition('sports')->create();

        return SportEvent::factory()->create([
            'event_id' => $event->id,
            'bracket_format' => $bracketFormat,
            'format' => 'team',
        ]);
    }
}
