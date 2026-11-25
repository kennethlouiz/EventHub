<?php

namespace Tests\Unit;

use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Support\SportFixtureGenerator;
use App\Support\SportQualificationService;
use App\Support\SportScheduleAllocator;
use App\Support\SportStandingsCalculator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class SportFixtureGeneratorTest extends TestCase
{
    use RefreshDatabase;

    #[Test]
    public function round_robin_uses_circle_rotation_without_duplicate_pairings(): void
    {
        $sport = $this->sport('round_robin');
        $participants = SportTeam::factory()->count(4)->create(['sport_event_id' => $sport->id]);

        app(SportFixtureGenerator::class)->generate($sport);

        $matches = $sport->matches()->orderBy('round')->get();
        $this->assertCount(6, $matches);
        $this->assertCount(3, $matches->groupBy('round'));

        foreach ($matches->groupBy('round') as $roundMatches) {
            $ids = $roundMatches
                ->flatMap(fn (SportMatch $match) => [$match->home_team_id, $match->away_team_id]);

            $this->assertCount(4, $ids->unique());
        }

        $pairings = $matches->map(function (SportMatch $match): string {
            $ids = [$match->home_team_id, $match->away_team_id];
            sort($ids);

            return implode('-', $ids);
        });

        $this->assertCount(6, $pairings->unique());
        $this->assertEqualsCanonicalizing($participants->pluck('id')->all(), $matches
            ->flatMap(fn (SportMatch $match) => [$match->home_team_id, $match->away_team_id])
            ->unique()
            ->all());
    }

    #[Test]
    public function round_robin_handles_an_odd_participant_count_with_one_bye_per_round(): void
    {
        $sport = $this->sport('round_robin');
        SportTeam::factory()->count(5)->create(['sport_event_id' => $sport->id]);

        app(SportFixtureGenerator::class)->generate($sport);

        $rounds = $sport->matches()->get()->groupBy('round');
        $this->assertCount(5, $rounds);

        foreach ($rounds as $matches) {
            $this->assertCount(2, $matches);
            $this->assertCount(4, $matches
                ->flatMap(fn (SportMatch $match) => [$match->home_team_id, $match->away_team_id])
                ->unique());
        }
    }

    #[Test]
    public function eight_participant_round_robin_is_balanced_across_seven_rounds(): void
    {
        $sport = $this->sport('round_robin');
        $participants = SportTeam::factory()->count(8)->create(['sport_event_id' => $sport->id]);

        app(SportFixtureGenerator::class)->generate($sport);

        $matches = $sport->matches()->get();
        $this->assertCount(28, $matches);
        $this->assertCount(7, $matches->groupBy('round'));

        foreach ($participants as $participant) {
            $homeCount = $matches->where('home_team_id', $participant->id)->count();
            $awayCount = $matches->where('away_team_id', $participant->id)->count();

            $this->assertSame(7, $homeCount + $awayCount);
            $this->assertLessThanOrEqual(1, abs($homeCount - $awayCount));
        }
    }

    #[Test]
    public function configured_schedule_uses_venues_without_conflicts_and_enforces_rest(): void
    {
        $event = Event::factory()->competition('sports')->create([
            'start_datetime' => '2026-09-10 08:00:00',
            'end_datetime' => '2026-09-10 18:00:00',
        ]);
        $sport = SportEvent::factory()->create([
            'event_id' => $event->id,
            'bracket_format' => 'round_robin',
            'schedule_start_time' => '08:00',
            'schedule_end_time' => '18:00',
            'schedule_venues' => ['Court A', 'Court B'],
            'match_duration_minutes' => 60,
            'minimum_rest_minutes' => 30,
        ]);
        $participants = SportTeam::factory()->count(4)->create(['sport_event_id' => $sport->id]);

        app(SportFixtureGenerator::class)->generate($sport);

        $this->assertSame(6, $sport->matches()->whereNull('scheduled_at')->count());

        app(SportScheduleAllocator::class)->allocate(
            $sport->fresh(['event']),
            $sport->matches()->get(),
        );

        $matches = $sport->matches()->orderBy('scheduled_at')->get();
        $this->assertCount(6, $matches);
        $this->assertNotContains(null, $matches->pluck('scheduled_at')->all());
        $this->assertCount(
            6,
            $matches->map(
                fn (SportMatch $match): string => $match->scheduled_at->format('Y-m-d H:i').'|'.$match->venue,
            )->unique(),
        );

        foreach ($participants as $participant) {
            $teamMatches = $matches
                ->filter(fn (SportMatch $match): bool => in_array($participant->id, [
                    $match->home_team_id,
                    $match->away_team_id,
                ], true))
                ->sortBy('scheduled_at')
                ->values();

            for ($index = 1; $index < $teamMatches->count(); $index++) {
                $minutesBetweenStarts = $teamMatches[$index - 1]->scheduled_at
                    ->diffInMinutes($teamMatches[$index]->scheduled_at);
                $this->assertGreaterThanOrEqual(90, $minutesBetweenStarts);
            }
        }
    }

    #[Test]
    public function allocator_falls_back_to_the_default_window_and_fill_mode_keeps_existing_times(): void
    {
        $event = Event::factory()->competition('sports')->create([
            'start_datetime' => '2026-09-10 08:00:00',
            'end_datetime' => '2026-09-10 18:00:00',
            'venue' => 'Main Gym',
        ]);
        $sport = SportEvent::factory()->create([
            'event_id' => $event->id,
            'bracket_format' => 'round_robin',
            'schedule_start_time' => null,
            'schedule_end_time' => null,
            'schedule_venues' => [],
            'match_duration_minutes' => 60,
            'minimum_rest_minutes' => 30,
        ]);
        SportTeam::factory()->count(4)->create(['sport_event_id' => $sport->id]);
        app(SportFixtureGenerator::class)->generate($sport);

        $allocator = app(SportScheduleAllocator::class);
        $matches = $sport->matches()->orderBy('id')->get();
        $this->assertSame(6, $allocator->allocate($sport->fresh(['event']), $matches));

        $matches = $sport->matches()->orderBy('id')->get();
        $this->assertSame(['Main Gym'], $matches->pluck('venue')->unique()->values()->all());
        $this->assertGreaterThanOrEqual('08:00', $matches->min(fn (SportMatch $match): string => $match->scheduled_at->format('H:i')));

        $kept = $matches[0]->scheduled_at->copy();
        $matches[1]->update(['scheduled_at' => null, 'venue' => null]);

        $this->assertSame(
            1,
            $allocator->allocate($sport->fresh(['event']), $sport->matches()->orderBy('id')->get()),
        );
        $this->assertTrue($matches[0]->fresh()->scheduled_at->equalTo($kept));
        $this->assertNotNull($matches[1]->fresh()->scheduled_at);
    }

    #[Test]
    #[TestWith([3, 'single_elimination'])]
    #[TestWith([7, 'single_elimination'])]
    #[TestWith([15, 'single_elimination'])]
    #[TestWith([3, 'double_elimination'])]
    #[TestWith([7, 'double_elimination'])]
    #[TestWith([15, 'double_elimination'])]
    public function automatic_elimination_draw_puts_the_single_bye_last(int $participantCount, string $format): void
    {
        $sport = $this->sport($format);
        $participants = SportTeam::factory()->count($participantCount)->create(['sport_event_id' => $sport->id]);

        app(SportFixtureGenerator::class)->generate($sport);

        $openingMatches = $sport->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)
            ->where('round', 1)->orderBy('id')->get();
        $bye = $openingMatches->last();
        $this->assertCount(1, $openingMatches->where('result_type', SportMatch::RESULT_BYE));
        $this->assertSame(SportMatch::RESULT_BYE, $bye->result_type);
        $this->assertSame(SportMatch::STATUS_COMPLETED, $bye->status);
        $this->assertNull($bye->away_team_id);
        $this->assertSame($bye->home_team_id, $bye->winnerTeamId());
        $this->assertSame('W-R1-M'.intdiv($participantCount + 1, 2), $bye->bracket_key);
        $this->assertEqualsCanonicalizing(
            $participants->modelKeys(),
            $openingMatches->flatMap(fn (SportMatch $match): array => [$match->home_team_id, $match->away_team_id])->filter()->all(),
        );

        $nextMatch = $sport->matches()->findOrFail($bye->winner_to_match_id);
        $this->assertSame('away', $bye->winner_to_slot);
        $this->assertSame($bye->home_team_id, $nextMatch->away_team_id);
        $this->assertNull($nextMatch->home_team_id);
        $this->assertSame(SportMatch::STATUS_SCHEDULED, $nextMatch->status);
    }

    #[Test]
    public function elimination_generation_builds_the_full_tree_and_advances_byes(): void
    {
        $sport = $this->sport('single_elimination');
        $participants = SportTeam::factory()->count(5)->create(['sport_event_id' => $sport->id]);

        app(SportFixtureGenerator::class)->generate($sport);

        $rounds = $sport->matches()->orderBy('round')->get()->groupBy('round');
        $this->assertSame([1, 2, 3], $rounds->keys()->all());
        $this->assertCount(4, $rounds[1]);
        $this->assertCount(2, $rounds[2]);
        $this->assertCount(1, $rounds[3]);
        $this->assertCount(3, $rounds[1]->where('status', SportMatch::STATUS_COMPLETED));
        $this->assertSame(
            ['W-R1-M1', 'W-R1-M3', 'W-R1-M4'],
            $rounds[1]->where('result_type', SportMatch::RESULT_BYE)->sortBy('bracket_key')->pluck('bracket_key')->all(),
        );
        $this->assertCount(0, $rounds[2]->where('status', SportMatch::STATUS_COMPLETED));
        $this->assertTrue($rounds[2]->every(
            fn (SportMatch $match): bool => $match->result_type === SportMatch::RESULT_NORMAL,
        ));
        $this->assertNull($rounds[3]->first()->home_team_id);
        $this->assertNull($rounds[3]->first()->away_team_id);
        $this->assertEqualsCanonicalizing(
            $participants->pluck('id')->all(),
            $rounds[1]
                ->flatMap(fn (SportMatch $match) => [$match->home_team_id, $match->away_team_id])
                ->filter()
                ->values()
                ->all(),
        );
    }

    #[Test]
    public function elimination_generation_does_not_complete_later_rounds_when_nine_participants_create_paired_byes(): void
    {
        $sport = $this->sport('single_elimination');
        SportTeam::factory()->count(9)->create(['sport_event_id' => $sport->id]);

        app(SportFixtureGenerator::class)->generate($sport);

        $roundTwoMatches = $sport->matches()
            ->where('round', 2)
            ->orderBy('id')
            ->get();

        $this->assertCount(4, $roundTwoMatches);
        $this->assertTrue($roundTwoMatches->every(
            fn (SportMatch $match): bool => $match->status === SportMatch::STATUS_SCHEDULED
                && $match->result_type === SportMatch::RESULT_NORMAL,
        ));
        $this->assertFalse($sport->matches()
            ->where('result_type', SportMatch::RESULT_BYE)
            ->whereNotNull('home_team_id')
            ->whereNotNull('away_team_id')
            ->exists());

        $final = $sport->matches()->where('round', 4)->sole();
        $this->assertNull($final->home_team_id);
        $this->assertNull($final->away_team_id);
    }

    #[Test]
    public function elimination_winner_moves_to_the_deterministic_next_slot(): void
    {
        $sport = $this->sport('single_elimination');
        SportTeam::factory()->count(4)->create(['sport_event_id' => $sport->id]);
        $generator = app(SportFixtureGenerator::class);
        $generator->generate($sport);

        $match = $sport->matches()->where('round', 1)->orderBy('id')->firstOrFail();
        $match->update([
            'status' => SportMatch::STATUS_COMPLETED,
            'home_score' => 2,
            'away_score' => 1,
        ]);

        $generator->advanceWinner($match->fresh(['sportEvent']));

        $nextMatch = $sport->matches()->where('round', 2)->orderBy('id')->firstOrFail();
        $this->assertSame($match->home_team_id, $nextMatch->home_team_id);
    }

    #[Test]
    #[TestWith([4, [[1, 4], [2, 3]]])]
    #[TestWith([7, [[1, null], [4, 5], [2, 7], [3, 6]]])]
    public function single_elimination_playoffs_are_seeded_from_round_robin_standings(int $qualifierCount, array $expectedSeedPairs): void
    {
        $sport = $this->sport('round_robin');
        $sport->update([
            'playoff_format' => 'single_elimination',
            'playoff_qualifiers' => $qualifierCount,
        ]);
        SportTeam::factory()->count($qualifierCount)->create(['sport_event_id' => $sport->id]);
        $generator = app(SportFixtureGenerator::class);
        $generator->generate($sport);
        $this->completeRoundRobin($sport);

        $standings = app(SportStandingsCalculator::class)->calculate(
            $sport->teams()->get(),
            $sport->matches()->where('phase', SportMatch::PHASE_ROUND_ROBIN)->get(),
        );
        $rankedIds = collect($standings)->pluck('team_id')->all();
        app(SportQualificationService::class)->finalize($sport->fresh(), $rankedIds);

        $generator->generatePlayoffs($sport->fresh());

        $openingMatches = $sport->matches()
            ->where('phase', SportMatch::PHASE_WINNERS_BRACKET)
            ->where('round', 1)
            ->orderBy('id')
            ->get();

        $this->assertSame(
            array_map(fn (array $pair): array => array_map(fn (?int $seed): ?int => $seed === null ? null : $rankedIds[$seed - 1], $pair), $expectedSeedPairs),
            $openingMatches->map(fn (SportMatch $match): array => [$match->home_team_id, $match->away_team_id])->all(),
        );
    }

    #[Test]
    public function double_elimination_routes_winners_and_first_losses(): void
    {
        $sport = $this->sport('round_robin');
        $sport->update([
            'playoff_format' => 'double_elimination',
            'playoff_qualifiers' => 4,
        ]);
        SportTeam::factory()->count(4)->create(['sport_event_id' => $sport->id]);
        $generator = app(SportFixtureGenerator::class);
        $generator->generate($sport);
        $this->completeRoundRobin($sport);
        $this->finalizeQualification($sport);
        $generator->generatePlayoffs($sport->fresh());

        $this->assertSame(3, $sport->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->count());
        $this->assertSame(2, $sport->matches()->where('phase', SportMatch::PHASE_LOSERS_BRACKET)->count());
        $this->assertSame(1, $sport->matches()->where('phase', SportMatch::PHASE_GRAND_FINAL)->count());

        $openingMatch = $sport->matches()
            ->where('phase', SportMatch::PHASE_WINNERS_BRACKET)
            ->where('round', 1)
            ->orderBy('id')
            ->firstOrFail();
        $openingMatch->update([
            'status' => SportMatch::STATUS_COMPLETED,
            'home_score' => 2,
            'away_score' => 1,
        ]);
        $generator->advanceWinner($openingMatch);

        $winnerTarget = SportMatch::query()->findOrFail($openingMatch->winner_to_match_id);
        $loserTarget = SportMatch::query()->findOrFail($openingMatch->loser_to_match_id);

        $this->assertSame($openingMatch->home_team_id, $winnerTarget->home_team_id);
        $this->assertSame($openingMatch->away_team_id, $loserTarget->home_team_id);
    }

    #[Test]
    #[TestWith([16, false, ['L-R2-M2', 'L-R2-M1', 'L-R2-M4', 'L-R2-M3', 'L-R4-M2', 'L-R4-M1', 'L-R6-M1']])]
    #[TestWith([8, true, ['L-R2-M2', 'L-R2-M1', 'L-R4-M1']])]
    public function double_elimination_crosses_sibling_paths_in_each_multi_match_drop_round(
        int $teamCount,
        bool $withRoundRobin,
        array $expectedDestinations,
    ): void {
        $sport = $this->sport($withRoundRobin ? 'round_robin' : 'double_elimination');
        SportTeam::factory()->count($teamCount)->for($sport)->create();

        $generator = app(SportFixtureGenerator::class);
        if ($withRoundRobin) {
            $sport->update(['playoff_format' => 'double_elimination', 'playoff_qualifiers' => $teamCount]);
            $generator->generate($sport);
            $this->completeRoundRobin($sport);
            $this->finalizeQualification($sport);
            $generator->generatePlayoffs($sport->fresh());
        } else {
            $generator->generate($sport);
        }

        $matches = $sport->matches()->orderBy('id')->get()->keyBy('id');
        $upperDrops = $matches->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->where('round', '>', 1);

        $this->assertSame($expectedDestinations, $upperDrops
            ->map(fn (SportMatch $match): string => $matches[$match->loser_to_match_id]->bracket_key)->values()->all());
        $this->assertSame(['away'], $upperDrops->pluck('loser_to_slot')->unique()->values()->all());
    }

    #[Test]
    public function double_elimination_crowns_grand_final_winner_as_champion_without_reset(): void
    {
        $sport = $this->sport('round_robin');
        $sport->update([
            'playoff_format' => 'double_elimination',
            'playoff_qualifiers' => 4,
        ]);
        $participants = SportTeam::factory()->count(4)->create(['sport_event_id' => $sport->id]);
        $generator = app(SportFixtureGenerator::class);
        $generator->generate($sport);
        $this->completeRoundRobin($sport);
        $this->finalizeQualification($sport);
        $generator->generatePlayoffs($sport->fresh());

        $this->assertFalse(
            $sport->matches()->where('phase', SportMatch::PHASE_GRAND_FINAL_RESET)->exists(),
        );

        $grandFinal = $sport->matches()
            ->where('phase', SportMatch::PHASE_GRAND_FINAL)
            ->firstOrFail();
        $grandFinal->update([
            'home_team_id' => $participants[0]->id,
            'away_team_id' => $participants[1]->id,
            'status' => SportMatch::STATUS_COMPLETED,
            'home_score' => 1,
            'away_score' => 2,
        ]);
        $generator->advanceWinner($grandFinal);

        $this->assertSame($participants[1]->id, $sport->fresh()->champion_team_id);
    }

    #[Test]
    public function single_elimination_progresses_to_a_persisted_champion(): void
    {
        $sport = $this->sport('single_elimination');
        SportTeam::factory()->count(8)->create(['sport_event_id' => $sport->id]);
        $generator = app(SportFixtureGenerator::class);
        $generator->generate($sport);

        $this->completePlayableBracket($sport, $generator);

        $this->assertNotNull($sport->fresh()->champion_team_id);
        $this->assertSame(
            $sport->matches()
                ->where('phase', SportMatch::PHASE_WINNERS_BRACKET)
                ->max('round'),
            $sport->matches()
                ->where('phase', SportMatch::PHASE_WINNERS_BRACKET)
                ->where('status', SportMatch::STATUS_COMPLETED)
                ->max('round'),
        );
    }

    #[Test]
    public function double_elimination_progresses_through_both_brackets_to_a_champion(): void
    {
        $sport = $this->sport('round_robin');
        $sport->update([
            'playoff_format' => 'double_elimination',
            'playoff_qualifiers' => 4,
        ]);
        SportTeam::factory()->count(4)->create(['sport_event_id' => $sport->id]);
        $generator = app(SportFixtureGenerator::class);
        $generator->generate($sport);
        $this->completeRoundRobin($sport);
        $this->finalizeQualification($sport);
        $generator->generatePlayoffs($sport->fresh());

        $this->completePlayableBracket($sport, $generator);

        $this->assertNotNull($sport->fresh()->champion_team_id);
        $this->assertSame(
            SportMatch::STATUS_COMPLETED,
            $sport->matches()->where('phase', SportMatch::PHASE_GRAND_FINAL)->firstOrFail()->status,
        );
    }

    private function completeRoundRobin(SportEvent $sport): void
    {
        $sport->matches()
            ->where('phase', SportMatch::PHASE_ROUND_ROBIN)
            ->get()
            ->each(function (SportMatch $match): void {
                $match->update([
                    'status' => SportMatch::STATUS_COMPLETED,
                    'home_score' => $match->home_team_id % 5,
                    'away_score' => $match->away_team_id % 5,
                ]);

                if ($match->home_score === $match->away_score) {
                    $match->update(['home_score' => $match->home_score + 1]);
                }
            });
    }

    private function finalizeQualification(SportEvent $sport): void
    {
        $service = app(SportQualificationService::class);
        $preview = $service->preview($sport->fresh());
        $service->finalize(
            $sport->fresh(),
            collect($preview['standings'])
                ->take((int) $sport->playoff_qualifiers)
                ->pluck('team_id')
                ->all(),
        );
    }

    private function completePlayableBracket(
        SportEvent $sport,
        SportFixtureGenerator $generator,
    ): void {
        for ($attempt = 0; $attempt < 50 && $sport->fresh()->champion_team_id === null; $attempt++) {
            $playable = $sport->matches()
                ->where('status', SportMatch::STATUS_SCHEDULED)
                ->whereNotNull('home_team_id')
                ->whereNotNull('away_team_id')
                ->orderBy('id')
                ->first();

            if ($playable === null) {
                break;
            }

            $playable->update([
                'status' => SportMatch::STATUS_COMPLETED,
                'home_score' => 2,
                'away_score' => 0,
            ]);
            $generator->advanceWinner($playable);
        }
    }

    #[Test]
    public function siklab_fixture_generation_requires_minimum_rosters_without_document_verification(): void
    {
        $event = Event::factory()->create([
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        ]);
        $sport = SportEvent::factory()->create([
            'event_id' => $event->id,
            'sport_type' => "Badminton (Men's)",
            'bracket_format' => 'double_elimination',
        ]);
        $teams = SportTeam::factory()->count(2)->create([
            'sport_event_id' => $sport->id,
        ]);
        foreach ($teams as $team) {
            foreach (range(1, 4) as $player) {
                $team->memberships()->create(['name' => "Player {$player}"]);
            }
        }

        $matches = app(SportFixtureGenerator::class)->generate($sport);

        $this->assertNotEmpty($matches);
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
