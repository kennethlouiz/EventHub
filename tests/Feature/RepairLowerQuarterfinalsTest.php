<?php

use App\Events\CompetitionUpdated;
use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Support\SportFixtureGenerator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Event as Events;

/**
 * @return array{SportEvent, Collection<string, SportMatch>, Collection<string, int>}
 */
function completedSevenTeamFeeders(bool $legacy): array
{
    $event = Event::factory()->competition('sports')->create();
    $sport = SportEvent::factory()->for($event)->team()->create([
        'sport_type' => "Badminton (Men's)",
        'bracket_format' => 'double_elimination',
    ]);
    $openingPairings = [
        ['Venom Vipers', 'Red Monarchs'],
        ['Raging Bulls', 'Golden Cheetahs'],
        ['Soaring Vanguards', 'Fierce Foxes'],
        ['Blue Sentinels', null],
    ];
    $teams = collect($openingPairings)->flatten()->filter()->mapWithKeys(fn (string $name): array => [
        $name => SportTeam::factory()->for($sport)->create(['name' => $name])->id,
    ]);

    $generator = app(SportFixtureGenerator::class);
    $matches = $generator->generate($sport, manualMatchups: array_map(
        fn (array $pairing): array => [
            'home_team_id' => $teams[$pairing[0]],
            'away_team_id' => $pairing[1] === null ? null : $teams[$pairing[1]],
        ],
        $openingPairings,
    ))->keyBy('bracket_key');

    if ($legacy) {
        $matches['W-R2-M1']->update(['loser_to_match_id' => $matches['L-R2-M1']->id]);
        $matches['W-R2-M2']->update(['loser_to_match_id' => $matches['L-R2-M2']->id]);
    }

    foreach ([
        'W-R1-M1' => ['home', false],
        'W-R1-M2' => ['away', false],
        'W-R1-M3' => ['home', true],
        'W-R2-M1' => ['away', true],
        'W-R2-M2' => ['away', false],
        'L-R1-M1' => ['away', false],
    ] as $key => [$winnerSlot, $forfeit]) {
        $match = $matches[$key]->refresh();
        $match->update([
            'status' => SportMatch::STATUS_COMPLETED,
            'result_type' => $forfeit ? SportMatch::RESULT_FORFEIT : SportMatch::RESULT_NORMAL,
            'awarded_winner_team_id' => $forfeit ? $match->{"{$winnerSlot}_team_id"} : null,
            'home_score' => $forfeit ? null : ($winnerSlot === 'home' ? 2 : 0),
            'away_score' => $forfeit ? null : ($winnerSlot === 'away' ? 2 : 0),
        ]);
        $generator->advanceWinner($match);
    }

    return [$sport, $sport->matches()->get()->keyBy('bracket_key'), $teams];
}

test('new seven-team draws cross the upper semifinal losers after the lower bye', function () {
    [, $matches, $teams] = completedSevenTeamFeeders(legacy: false);

    expect($matches['L-R1-M2']->result_type)->toBe(SportMatch::RESULT_BYE)
        ->and($matches['L-R1-M2']->winnerTeamId())->toBe($teams['Fierce Foxes'])
        ->and($matches['L-R2-M1']->only('home_team_id', 'away_team_id'))->toBe([
            'home_team_id' => $teams['Raging Bulls'],
            'away_team_id' => $teams['Soaring Vanguards'],
        ])
        ->and($matches['L-R2-M2']->only('home_team_id', 'away_team_id'))->toBe([
            'home_team_id' => $teams['Fierce Foxes'],
            'away_team_id' => $teams['Venom Vipers'],
        ]);
});

test('the repair previews and saves the legacy crossover just once', function () {
    Events::fake([CompetitionUpdated::class]);
    [$sport, $matches, $teams] = completedSevenTeamFeeders(legacy: true);
    $first = $matches['L-R2-M1'];
    $second = $matches['L-R2-M2'];
    $scheduledAt = $sport->event->start_datetime->copy()->setTime(15, 0);
    $first->update(['scheduled_at' => $scheduledAt, 'venue' => 'Court 1']);
    $second->update(['scheduled_at' => $scheduledAt, 'venue' => 'Court 2']);
    $saved = $sport->matches()->orderBy('id')->get()->map->getAttributes()->all();
    $arguments = ['sport-event-id' => $sport->id];

    $this->artisan('sports:repair-lower-quarterfinals', $arguments)
        ->expectsTable(['Fixture', 'Saved pairing', 'Proposed pairing'], [
            ['L-R2-M1', 'Raging Bulls vs Venom Vipers', 'Raging Bulls vs Soaring Vanguards'],
            ['L-R2-M2', 'Fierce Foxes vs Soaring Vanguards', 'Fierce Foxes vs Venom Vipers'],
        ])
        ->expectsOutput('Both fixtures are eligible. Rerun with --apply to save the proposed pairings.')
        ->assertSuccessful();

    expect($sport->matches()->orderBy('id')->get()->map->getAttributes()->all())->toBe($saved);
    Events::assertNotDispatched(CompetitionUpdated::class);

    $this->artisan('sports:repair-lower-quarterfinals', [...$arguments, '--apply' => true])
        ->expectsOutput('Lower quarterfinals corrected.')
        ->assertSuccessful();

    expect($matches['W-R2-M1']->refresh()->loser_to_match_id)->toBe($second->id)
        ->and($matches['W-R2-M2']->refresh()->loser_to_match_id)->toBe($first->id)
        ->and($first->refresh()->away_team_id)->toBe($teams['Soaring Vanguards'])
        ->and($second->refresh()->away_team_id)->toBe($teams['Venom Vipers'])
        ->and($first->scheduled_at->equalTo($scheduledAt))->toBeTrue()
        ->and($second->scheduled_at->equalTo($scheduledAt))->toBeTrue()
        ->and([$first->venue, $second->venue])->toBe(['Court 1', 'Court 2'])
        ->and($matches['W-R2-M1']->winnerTeamId())->toBe($teams['Golden Cheetahs'])
        ->and($matches['W-R2-M2']->winnerTeamId())->toBe($teams['Blue Sentinels']);

    $first->update(['status' => SportMatch::STATUS_COMPLETED, 'home_score' => 0, 'away_score' => 2]);
    app(SportFixtureGenerator::class)->advanceWinner($first);

    expect($matches['L-R3-M1']->refresh()->home_team_id)->toBe($teams['Soaring Vanguards']);

    $this->artisan('sports:repair-lower-quarterfinals', [...$arguments, '--apply' => true])
        ->expectsOutput('The lower quarterfinals are already correct.')
        ->assertSuccessful();

    Events::assertDispatchedTimes(CompetitionUpdated::class, 1);
});

test('the repair preserves saved scores and started or advanced fixtures', function (string $key, array $updates) {
    [$sport, $matches] = completedSevenTeamFeeders(legacy: true);
    $matches[$key]->update($updates);
    $saved = $sport->matches()->orderBy('id')->get()->map->getAttributes()->all();

    $this->artisan('sports:repair-lower-quarterfinals', ['sport-event-id' => $sport->id, '--apply' => true])
        ->expectsOutput("{$key} has started, has a result, or is no longer scheduled.")
        ->assertFailed();

    expect($sport->matches()->orderBy('id')->get()->map->getAttributes()->all())->toBe($saved);
})->with([
    'started quarterfinal' => ['L-R2-M1', ['status' => SportMatch::STATUS_IN_PROGRESS]],
    'saved score on a scheduled quarterfinal' => ['L-R2-M2', ['home_score' => 0]],
    'completed quarterfinal' => ['L-R2-M1', ['status' => SportMatch::STATUS_COMPLETED, 'home_score' => 2, 'away_score' => 0]],
    'started downstream match' => ['L-R3-M1', ['status' => SportMatch::STATUS_IN_PROGRESS]],
]);

test('the repair rejects a scheduling conflict introduced by the crossover', function () {
    [$sport, $matches] = completedSevenTeamFeeders(legacy: true);
    $scheduledAt = $sport->event->start_datetime->copy()->setTime(15, 0);
    $matches['W-R2-M2']->update(['scheduled_at' => $scheduledAt, 'venue' => 'Court 1']);
    $matches['L-R2-M1']->update(['scheduled_at' => $scheduledAt, 'venue' => 'Court 2']);
    $saved = $sport->matches()->orderBy('id')->get()->map->getAttributes()->all();

    foreach ([false, true] as $apply) {
        $this->artisan('sports:repair-lower-quarterfinals', ['sport-event-id' => $sport->id, '--apply' => $apply])
            ->expectsOutputToContain('L-R2-M1 would have a scheduling conflict.')
            ->assertFailed();
    }

    expect($sport->matches()->orderBy('id')->get()->map->getAttributes()->all())->toBe($saved);
});

/** @return array{SportEvent, Collection<string, SportMatch>, Collection<string, int>} */
function basketballQuarterfinalOpponents(): array
{
    $sport = SportEvent::factory()->team()->create(['sport_type' => "Basketball (Women's)", 'bracket_format' => 'double_elimination']);
    $pairs = [['Golden Cheetahs', 'Soaring Vanguards'], ['Venom Vipers', 'Blue Sentinels'], ['Fierce Foxes', 'Red Monarchs'], ['Raging Bulls', null]];
    $teams = collect($pairs)->flatten()->filter()->mapWithKeys(fn (string $name): array => [$name => SportTeam::factory()->for($sport)->create(['name' => $name])->id]);
    $generator = app(SportFixtureGenerator::class);
    $matches = $generator->generate($sport, manualMatchups: array_map(fn (array $pair): array => [
        'home_team_id' => $teams[$pair[0]], 'away_team_id' => $pair[1] === null ? null : $teams[$pair[1]],
    ], $pairs))->keyBy('bracket_key');
    foreach (['W-R1-M1' => 'home', 'W-R1-M2' => 'home', 'W-R1-M3' => 'home', 'W-R2-M1' => 'away', 'W-R2-M2' => 'away', 'L-R1-M1' => 'home', 'W-R3-M1' => 'home'] as $key => $winner) {
        $match = $matches[$key]->refresh();
        $match->update(['status' => SportMatch::STATUS_COMPLETED, 'home_score' => $winner === 'home' ? 94 : 23, 'away_score' => $winner === 'away' ? 94 : 23]);
        $generator->advanceWinner($match);
    }

    return [$sport, $sport->matches()->get()->keyBy('bracket_key'), $teams];
}

test('explicit opponents repair the actual basketball pairings after the upper final', function () {
    Events::fake([CompetitionUpdated::class]);
    [$sport, $matches, $teams] = basketballQuarterfinalOpponents();
    $saved = $sport->matches()->orderBy('id')->get()->map->getAttributes()->all();
    $args = ['sport-event-id' => $sport->id, '--pair' => ['Fierce Foxes|Red Monarchs', 'Soaring Vanguards|Golden Cheetahs']];

    $this->artisan('sports:repair-lower-quarterfinals', $args)->expectsTable(['Fixture', 'Saved pairing', 'Proposed pairing'], [
        ['L-R2-M1', 'Soaring Vanguards vs Fierce Foxes', 'Soaring Vanguards vs Golden Cheetahs'],
        ['L-R2-M2', 'Red Monarchs vs Golden Cheetahs', 'Red Monarchs vs Fierce Foxes'],
    ])->assertSuccessful();
    expect($sport->matches()->orderBy('id')->get()->map->getAttributes()->all())->toBe($saved);

    $this->artisan('sports:repair-lower-quarterfinals', [...$args, '--apply' => true])->expectsOutput('Lower quarterfinals corrected.')->assertSuccessful();
    expect($matches['L-R2-M1']->refresh()->away_team_id)->toBe($teams['Golden Cheetahs'])
        ->and($matches['L-R2-M2']->refresh()->away_team_id)->toBe($teams['Fierce Foxes'])
        ->and($matches['W-R2-M1']->refresh()->loser_to_match_id)->toBe($matches['L-R2-M1']->id)
        ->and($matches['W-R2-M2']->refresh()->loser_to_match_id)->toBe($matches['L-R2-M2']->id)
        ->and($matches['L-R4-M1']->refresh()->away_team_id)->toBe($teams['Raging Bulls'])
        ->and($matches['GF-1']->refresh()->home_team_id)->toBe($teams['Venom Vipers'])
        ->and($matches['W-R3-M1']->refresh()->home_score)->toBe(94);

    $this->artisan('sports:repair-lower-quarterfinals', [...$args, '--apply' => true])->expectsOutput('The requested lower-quarterfinal pairings are already saved.')->assertSuccessful();
    Events::assertDispatchedTimes(CompetitionUpdated::class, 1);

    $quarterfinal = $matches['L-R2-M1']->refresh();
    $quarterfinal->update(['status' => SportMatch::STATUS_COMPLETED, 'home_score' => 20, 'away_score' => 30]);
    app(SportFixtureGenerator::class)->advanceWinner($quarterfinal);
    expect($matches['L-R3-M1']->refresh()->home_team_id)->toBe($teams['Golden Cheetahs']);
});

test('explicit opponents reject invalid teams and protect saved results', function (array $pairs, string $started) {
    [$sport, $matches] = basketballQuarterfinalOpponents();
    if ($started !== '') {
        $matches[$started]->update(['status' => SportMatch::STATUS_IN_PROGRESS]);
    }
    $saved = $sport->matches()->orderBy('id')->get()->map->getAttributes()->all();
    $this->artisan('sports:repair-lower-quarterfinals', ['sport-event-id' => $sport->id, '--pair' => $pairs, '--apply' => true])->assertFailed();
    expect($sport->matches()->orderBy('id')->get()->map->getAttributes()->all())->toBe($saved);
})->with([
    'unknown name' => [['Unknown|Red Monarchs', 'Soaring Vanguards|Golden Cheetahs'], ''],
    'reused teams' => [['Fierce Foxes|Red Monarchs', 'Fierce Foxes|Red Monarchs'], ''],
    'two semifinal losers' => [['Fierce Foxes|Golden Cheetahs', 'Soaring Vanguards|Red Monarchs'], ''],
    'one pairing' => [['Fierce Foxes|Red Monarchs'], ''],
    'started quarterfinal' => [['Fierce Foxes|Red Monarchs', 'Soaring Vanguards|Golden Cheetahs'], 'L-R2-M1'],
    'started lower final' => [['Fierce Foxes|Red Monarchs', 'Soaring Vanguards|Golden Cheetahs'], 'L-R4-M1'],
]);
