<?php

use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\Student;
use App\Models\SwissPairing;
use App\Models\SwissTournament;
use App\Support\OrganizationContext;
use App\Support\SwissConfiguration;
use App\Support\SwissPairingGenerator;
use App\Support\SwissTournamentService;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;

function swissFixture(int $players = 4, int $rounds = 3): array
{
    $organization = Organization::factory()->create(['status' => 'approved']);
    test()->actingAs($organization, 'organization');
    $event = Event::factory()->create(['organization_id' => $organization->id, 'category' => 'competition', 'competition_kind' => 'custom', 'status' => 'published', 'start_datetime' => now()->addDay(), 'end_datetime' => now()->addDays(3)]);
    $category = CulturalEvent::factory()->create(['event_id' => $event->id, 'competition_format' => 'swiss', 'cultural_type' => 'Campus Chess', 'rules_guidelines' => 'Campus rules apply.']);
    $service = app(SwissTournamentService::class);
    $tournament = $service->configure($category, ['max_players' => 128, 'round_count' => $rounds]);
    for ($i = 0; $i < $players; $i++) {
        $student = Student::factory()->create(['department' => 'CCS']);
        EventRegistration::factory()->create(['student_id' => $student->id, 'event_id' => $event->id, 'status' => 'registered']);
        $service->addPlayer($tournament, $tournament->fresh()->revision, $student->id);
    }

    return [$organization, $event, $category, $tournament->fresh(), $service];
}

function swissCompleteRound(SwissTournament $tournament, SwissTournamentService $service, string $result = 'draw'): void
{
    $service->draft($tournament, $tournament->fresh()->revision);
    $round = $tournament->rounds()->whereNull('published_at')->firstOrFail();
    $service->publish($tournament, $tournament->fresh()->revision, $round->id);
    foreach ($round->pairings()->whereNull('result')->get() as $pair) {
        $service->result($tournament, $tournament->fresh()->revision, $pair->id, $result, null);
    }
}

test('legacy mixed Free Form Swiss and judged categories reload without conversion', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $this->actingAs($organization, 'organization');
    $event = Event::factory()->competition('custom')->create(['organization_id' => $organization->id]);
    $legacy = CulturalEvent::factory()->create(['event_id' => $event->id, 'cultural_type' => 'Chess', 'competition_format' => 'swiss', 'rules_guidelines' => 'No devices.']);
    app(SwissTournamentService::class)->configure($legacy, ['max_players' => 32]);
    $judged = CulturalEvent::factory()->create(['event_id' => $event->id, 'cultural_type' => 'Design', 'rubrics' => [['name' => 'Quality', 'weight' => 100]]]);
    expect($legacy->fresh()->swissTournament->configuration['round_count'])->toBe(7)
        ->and($judged->fresh()->competition_format)->toBe('judged');
    $this->get(route('organization.sports.edit', $event))->assertInertia(fn (Assert $page) => $page
        ->where('event.data.cultural_events.0.competition_format', 'swiss')->where('event.data.cultural_events.0.swiss.round_count', 7));
});

test('configuration validates fractional scoring schedules and capacity', function () {
    [, $event] = swissFixture(0);
    foreach ([
        ['max_players' => 1], ['max_players' => 129], ['max_players' => 8, 'round_count' => 21],
        ['max_players' => 8, 'win_points' => '.50', 'draw_points' => '.50'],
        ['max_players' => 8, 'bye_points' => '2.00'], ['max_players' => 8, 'draw_points' => '0.333'],
        ['max_players' => 8, 'tie_breakers' => ['wins', 'wins']],
        ['max_players' => 8, 'round_schedule' => [['number' => 1, 'scheduled_at' => now()->subDay()->toIso8601String()]]],
    ] as $input) {
        expect(fn () => SwissConfiguration::normalize($input, $event))->toThrow(ValidationException::class);
    }
    expect(SwissConfiguration::units('0.25'))->toBe(25);
    expect(SwissConfiguration::normalize(['max_players' => 8, 'tie_breakers' => []], $event)['tie_breakers'])->toBe([]);
});

test('published roster and settings lock while explanatory rules remain editable and audited', function () {
    [, , $category, $tournament, $service] = swissFixture();
    $service->draft($tournament, $tournament->fresh()->revision);
    $round = $tournament->rounds()->first();
    $service->publish($tournament, $tournament->fresh()->revision, $round->id);
    expect(fn () => $service->configure($category, ['round_count' => 2], $tournament->fresh()->revision))->toThrow(ValidationException::class);
    expect(fn () => $service->reorder($tournament, $tournament->fresh()->revision, $tournament->players()->pluck('id')->reverse()->all()))->toThrow(ValidationException::class);
    expect(fn () => $service->addPlayer($tournament, $tournament->fresh()->revision, 999))->toThrow(ValidationException::class);
    $service->configure($category, ['rules_guidelines' => 'Updated rules explanation.', 'time_control' => '10+5'], $tournament->fresh()->revision);
    expect($category->fresh()->rules_guidelines)->toBe('Updated rules explanation.')
        ->and($tournament->audits()->whereAction('configuration_updated')->first()->after['rules_guidelines'])->toBe('Updated rules explanation.');
});

test('round publication rejects stale revisions and keeps exactly one published round', function () {
    [, , , $tournament, $service] = swissFixture();
    $revision = $tournament->revision;
    $service->draft($tournament, $revision);
    $round = $tournament->rounds()->first();
    expect(fn () => $service->publish($tournament, $revision, $round->id))->toThrow(ValidationException::class);
    $revision = $tournament->fresh()->revision;
    $service->publish($tournament, $revision, $round->id);
    expect(fn () => $service->publish($tournament, $revision, $round->id))->toThrow(ValidationException::class);
    expect(fn () => $service->draft($tournament, $tournament->fresh()->revision))->toThrow(ValidationException::class);
    expect($tournament->rounds()->count())->toBe(1);
});

test('results corrections invalidate drafts preserve published pairings and require reasons', function () {
    [, , , $tournament, $service] = swissFixture();
    swissCompleteRound($tournament, $service, 'white_forfeit_win');
    $pair = $tournament->rounds()->first()->pairings()->first();
    $service->draft($tournament, $tournament->fresh()->revision);
    expect(fn () => $service->result($tournament, $tournament->fresh()->revision, $pair->id, 'draw', null))->toThrow(ValidationException::class);
    $service->result($tournament, $tournament->fresh()->revision, $pair->id, 'draw', 'Score sheet corrected.');
    expect($tournament->rounds()->whereNull('published_at')->count())->toBe(0)
        ->and($pair->fresh()->white_points)->toBe(50)
        ->and($pair->fresh()->black_points)->toBe(50)
        ->and($tournament->audits()->where('reason', 'Score sheet corrected.')->first()->before['result'])->toBe('white_forfeit_win');
});

test('fractional scoring forfeits and configured tie breakers use exact units', function () {
    [, , $category, $tournament, $service] = swissFixture(4, 1);
    $service->configure($category, ['win_points' => '1.25', 'draw_points' => '.25', 'loss_points' => '0', 'bye_points' => '1.25'], $tournament->fresh()->revision);
    swissCompleteRound($tournament, $service, 'white_forfeit_win');
    $rows = $service->standings($tournament->fresh());
    expect($rows[0]['points_units'])->toBe(125)->and($rows[0]['wins'])->toBe(1)->and($rows[0]['colours'])->toBe([]);
    $pairs = $tournament->rounds()->first()->pairings()->get();
    $service->result($tournament, $tournament->fresh()->revision, $pairs[0]->id, 'draw', 'Corrected draw result');
    $rows = collect($service->standings($tournament->fresh()))->keyBy('id');
    expect($rows[$pairs[0]->white_player_id]['buchholz_units'])->toBe(25)
        ->and($rows[$pairs[0]->white_player_id]['sonneborn_units'])->toBe(625);
    $service->result($tournament, $tournament->fresh()->revision, $pairs[1]->id, 'double_forfeit', 'Both players absent');
    expect($pairs[1]->fresh()->white_points)->toBe(0)->and($pairs[1]->fresh()->black_points)->toBe(0);
});

test('unresolved ties block early finalization and finalized corrections require audited reopening', function () {
    [, , , $tournament, $service] = swissFixture();
    swissCompleteRound($tournament, $service);
    expect(fn () => $service->finalize($tournament, $tournament->fresh()->revision, 'Weather closure'))->toThrow(ValidationException::class);
    $ids = $tournament->players()->pluck('id')->reverse()->values()->all();
    $service->ties($tournament, $tournament->fresh()->revision, [['player_ids' => $ids, 'reason' => 'Organizer playoff result.']]);
    expect(fn () => $service->finalize($tournament, $tournament->fresh()->revision, null))->toThrow(ValidationException::class);
    $service->finalize($tournament, $tournament->fresh()->revision, 'Weather closure');
    expect($service->view($tournament, true))->toMatchArray(['early_finish' => true, 'completed_rounds' => 1]);
    $pair = $tournament->rounds()->first()->pairings()->first();
    expect(fn () => $service->result($tournament, $tournament->fresh()->revision, $pair->id, 'white_win', 'Correction'))->toThrow(ValidationException::class);
    $service->reopen($tournament, $tournament->fresh()->revision, 'Review score sheets.');
    expect($tournament->fresh()->status)->toBe('active')->and($tournament->audits()->whereAction('tournament_reopened')->count())->toBe(1);
});

test('manual drafts enforce complete unique rosters repeat opponents and bye constraints', function () {
    [, , , $tournament, $service] = swissFixture(5, 5);
    swissCompleteRound($tournament, $service);
    $round = $tournament->rounds()->first();
    $old = $round->pairings()->get()->map->only(['white_player_id', 'black_player_id', 'bye_player_id'])->all();
    expect(fn () => $service->draft($tournament, $tournament->fresh()->revision, $old))->toThrow(ValidationException::class);
    $service->draft($tournament, $tournament->fresh()->revision);
    $draft = $tournament->rounds()->whereNull('published_at')->first();
    expect($draft->pairings()->whereNotNull('bye_player_id')->first()->bye_player_id)
        ->not->toBe($round->pairings()->whereNotNull('bye_player_id')->first()->bye_player_id);
    expect(fn () => $service->draft($tournament, $tournament->fresh()->revision, []))->toThrow(ValidationException::class);
    expect($draft->fresh())->not->toBeNull();
});

test('withdrawals retain results exclude future pairings and inadequate rosters cannot start', function () {
    [, , , $tournament, $service] = swissFixture(6, 3);
    swissCompleteRound($tournament, $service);
    $player = $tournament->players()->first();
    $service->withdraw($tournament, $tournament->fresh()->revision, $player->id, true);
    $service->draft($tournament, $tournament->fresh()->revision);
    $draft = $tournament->rounds()->whereNull('published_at')->first();
    expect($draft->pairings()->where('white_player_id', $player->id)->orWhere(fn ($q) => $q->where('swiss_round_id', $draft->id)->where('black_player_id', $player->id))->exists())->toBeFalse()
        ->and(collect($service->standings($tournament->fresh()))->firstWhere('id', $player->id)['points_units'])->toBe(50);
    [, , , $small, $service] = swissFixture(2, 7);
    expect(fn () => $service->draft($small, $small->fresh()->revision))->toThrow(ValidationException::class);
});

test('organization isolation officer duties and student visibility apply to Swiss endpoints', function () {
    [$organization, $event, $category, $tournament, $service] = swissFixture();
    $args = [$event, $category];
    $service->draft($tournament, $tournament->fresh()->revision);
    $student = Student::factory()->create();
    auth('organization')->logout();
    $this->actingAs($student, 'student')->get(route('student.events.swiss.show', $args))->assertInertia(fn (Assert $page) => $page
        ->has('tournament.rounds', 0)->has('tournament.audits', 0)->has('tournament.players', 0)->where('tournament.revision', null));
    $this->withSession([OrganizationContext::SESSION_KEY => $organization->id])->get(route('organization.events.swiss.show', $args))->assertForbidden();
    OrganizationOfficer::factory()->create(['organization_id' => $organization->id, 'student_id' => $student->id, 'duties' => []]);
    $this->get(route('organization.events.swiss.show', $args))->assertForbidden();
    OrganizationOfficer::whereStudentId($student->id)->update(['duties' => ['sports']]);
    $this->get(route('organization.events.swiss.show', $args))->assertOk();
    OrganizationOfficer::whereStudentId($student->id)->update(['duties' => []]);
    $this->post(route('organization.events.swiss.draft', $args), ['revision' => $tournament->fresh()->revision])->assertForbidden();
    auth('student')->logout();
    $this->actingAs(Organization::factory()->create(['status' => 'approved']), 'organization')->get(route('organization.events.swiss.show', $args))->assertForbidden();
    $this->actingAs($organization, 'organization');
    $this->post(route('organization.events.cultural.entries.store', $args), [])->assertNotFound();
});

test('named Swiss endpoints support the full reviewed publication and finalization workflow after the event ends', function () {
    [, $event, $category, $tournament] = swissFixture(0, 1);
    $event->update(['status' => 'completed', 'start_datetime' => now()->subDays(2), 'end_datetime' => now()->subDay()]);
    $args = [$event, $category];
    $revision = fn () => $tournament->fresh()->revision;
    $this->get(route('organization.events.swiss.show', $args))
        ->assertInertia(fn (Assert $page) => $page->where('canManage', true));
    $this->patch(route('organization.events.swiss.configuration', $args), [
        'revision' => $revision(), 'swiss' => ['max_players' => 4, 'round_count' => 1], 'rules_guidelines' => 'Swiss rules displayed to players.',
    ])->assertSessionHasNoErrors();
    for ($i = 0; $i < 4; $i++) {
        $student = Student::factory()->create(['department' => 'CCS']);
        EventRegistration::factory()->create(['student_id' => $student->id, 'event_id' => $event->id, 'status' => 'registered']);
        $this->post(route('organization.events.swiss.players', $args), ['revision' => $revision(), 'student_id' => $student->id])->assertSessionHasNoErrors();
    }
    $ids = $tournament->players()->pluck('id')->reverse()->values()->all();
    $this->put(route('organization.events.swiss.seeds', $args), ['revision' => $revision(), 'player_ids' => $ids])->assertSessionHasNoErrors();
    expect($tournament->players()->first()->id)->toBe($ids[0]);
    $this->post(route('organization.events.swiss.draft', $args), ['revision' => $revision(), 'pairings' => [
        ['white_player_id' => $ids[0], 'black_player_id' => $ids[1]], ['white_player_id' => $ids[2], 'black_player_id' => $ids[3]],
    ]])->assertSessionHasNoErrors();
    $round = $tournament->rounds()->firstOrFail();
    $this->post(route('organization.events.swiss.publish', [...$args, $round->id]), ['revision' => $revision()])->assertSessionHasNoErrors();
    foreach ($round->pairings()->get() as $pair) {
        $this->patch(route('organization.events.swiss.result', [...$args, $pair->id]), ['revision' => $revision(), 'result' => 'white_win'])->assertSessionHasNoErrors();
    }
    $service = app(SwissTournamentService::class);
    $decisions = array_map(fn ($ids) => ['player_ids' => $ids, 'reason' => 'Organizer playoff placing.'], $service->view($tournament, true)['tie_groups']);
    $this->put(route('organization.events.swiss.ties', $args), ['revision' => $revision(), 'decisions' => $decisions])->assertSessionHasNoErrors();
    $this->post(route('organization.events.swiss.finalize', $args), ['revision' => $revision()])->assertSessionHasNoErrors();
    expect($tournament->fresh()->status)->toBe('finalized')
        ->and($event->fresh()->status)->toBe('completed');
    $this->post(route('organization.events.swiss.reopen', $args), ['revision' => $revision(), 'reason' => 'Review tournament results.'])->assertSessionHasNoErrors();
    expect($tournament->fresh()->status)->toBe('active');
    auth('organization')->logout();
    $this->actingAs(Student::factory()->create(), 'student')->get(route('student.events.swiss.show', $args))->assertInertia(fn (Assert $page) => $page
        ->has('tournament.rounds', 1)->has('tournament.rounds.0.pairings', 2)->has('tournament.audits', 0)
        ->has('tournament.players', 0)->where('category.rules', 'Swiss rules displayed to players.'));
});

test('legacy edits preserve Swiss configuration and destructive category edits roll back the event', function () {
    [, $event, $category, $tournament] = swissFixture(2, 1);
    $base = [
        'title' => $event->title, 'competition_kind' => 'custom',
        'start_datetime' => $event->start_datetime->toDateTimeString(), 'end_datetime' => $event->end_datetime->toDateTimeString(),
        'culturals' => [['id' => $category->id, 'cultural_type' => $category->cultural_type, 'rules_guidelines' => $category->rules_guidelines]],
    ];
    $config = $tournament->configuration;
    $this->put(route('organization.sports.update', $event), $base)->assertSessionHasNoErrors();
    expect($tournament->fresh()->configuration)->toBe($config);
    $converted = $base;
    $converted['title'] = 'Must roll back';
    $converted['culturals'][0] = [...$base['culturals'][0], 'competition_format' => 'judged', 'max_slots' => 1, 'rubrics' => [['name' => 'Score', 'weight' => 100]]];
    $this->put(route('organization.sports.update', $event), $converted)->assertSessionHasErrors('culturals.0.competition_format');
    expect($event->fresh()->title)->toBe($base['title'])->and($category->fresh()->competition_format)->toBe('swiss');
    $removed = $base;
    $removed['culturals'] = [['cultural_type' => 'New judged category', 'max_slots' => 1, 'rules_guidelines' => 'Rules', 'rubrics' => [['name' => 'Score', 'weight' => 100]]]];
    $this->put(route('organization.sports.update', $event), $removed)->assertSessionHasErrors('culturals');
    expect($event->culturalEvents()->count())->toBe(1)->and($tournament->players()->count())->toBe(2);
    $foreign = CulturalEvent::factory()->create();
    $base['culturals'][0]['id'] = $foreign->id;
    $base['culturals'][0]['max_slots'] = 1;
    $base['culturals'][0]['rubrics'] = [['name' => 'Score', 'weight' => 100]];
    $this->put(route('organization.sports.update', $event), $base)->assertSessionHasErrors('culturals.0.id');
});

test('invalid Swiss creation rolls back all categories and focuses a category-specific validation key', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $this->actingAs($organization, 'organization')->post(route('organization.sports.store'), [
        'title' => 'Invalid Swiss event', 'competition_kind' => 'custom',
        'start_datetime' => now()->addDays(2)->toDateTimeString(), 'end_datetime' => now()->addDays(3)->toDateTimeString(),
        'culturals' => [
            ['cultural_type' => 'Valid judged', 'max_slots' => 1, 'rules_guidelines' => 'Rules', 'rubrics' => [['name' => 'Quality', 'weight' => 100]]],
            ['cultural_type' => 'Invalid Swiss', 'competition_format' => 'swiss', 'rules_guidelines' => 'Rules', 'swiss' => ['max_players' => 8, 'win_points' => '.25', 'draw_points' => '.5']],
        ],
    ])->assertSessionHasErrors('culturals.1.competition_format');
    expect(Event::whereTitle('Invalid Swiss event')->exists())->toBeFalse();
});

test('only confirmed registrants are eligible and cross-category mutation references are rejected', function () {
    [, $event, $category, $tournament, $service] = swissFixture(4, 1);
    $student = Student::factory()->create();
    expect(fn () => $service->addPlayer($tournament, $tournament->fresh()->revision, $student->id))->toThrow(ValidationException::class);
    $otherEvent = Event::factory()->create();
    EventRegistration::factory()->create(['student_id' => $student->id, 'event_id' => $otherEvent->id, 'status' => 'registered']);
    $this->post(route('organization.events.swiss.players', [$event, $category]), ['revision' => $tournament->fresh()->revision, 'student_id' => $student->id])->assertSessionHasErrors('student_id');
    $foreign = SwissPairing::factory()->create();
    $this->patch(route('organization.events.swiss.result', [$event, $category, $foreign->id]), ['revision' => $tournament->fresh()->revision, 'result' => 'white_win'])->assertNotFound();
    $this->get(route('organization.events.swiss.show', [$event, $foreign->round->tournament->category]))->assertNotFound();
    $this->get(route('organization.events.cultural.show', [$event, $category]))->assertRedirect(route('organization.events.swiss.show', [$event, $category]));
});

test('search failure preserves an existing pairing draft and history', function () {
    [, , , $tournament, $service] = swissFixture();
    swissCompleteRound($tournament, $service);
    $service->draft($tournament, $tournament->fresh()->revision);
    $draftId = $tournament->rounds()->whereNull('published_at')->first()->id;
    $revision = $tournament->fresh()->revision;
    app()->instance(SwissPairingGenerator::class, new SwissPairingGenerator(0));
    expect(fn () => $service->draft($tournament, $revision))->toThrow(ValidationException::class);
    expect($tournament->fresh()->revision)->toBe($revision)
        ->and($tournament->rounds()->whereNull('published_at')->first()->id)->toBe($draftId);
    app()->forgetInstance(SwissPairingGenerator::class);
});

test('manual opponent validation normalizes numeric string IDs before checking repeats', function () {
    [, , , $tournament, $service] = swissFixture(4, 3);
    swissCompleteRound($tournament, $service);
    $pairs = $tournament->rounds()->first()->pairings()->get()->map(fn ($pair) => [
        'white_player_id' => (string) $pair->white_player_id,
        'black_player_id' => (string) $pair->black_player_id,
    ])->all();
    expect(fn () => $service->draft($tournament, $tournament->fresh()->revision, $pairs))->toThrow(ValidationException::class);
    expect($tournament->rounds()->whereNull('published_at')->count())->toBe(0);
});

test('existing judged Free Form categories cannot introduce new Swiss tournaments', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->competition('custom')->create(['organization_id' => $organization->id]);
    $category = CulturalEvent::factory()->create(['event_id' => $event->id, 'competition_format' => 'judged', 'max_slots' => 10]);
    $this->actingAs($organization, 'organization')->put(route('organization.sports.update', $event), [
        'title' => $event->title, 'competition_kind' => 'custom', 'start_datetime' => $event->start_datetime->toDateTimeString(),
        'end_datetime' => $event->end_datetime->toDateTimeString(),
        'culturals' => [['id' => $category->id, 'cultural_type' => $category->cultural_type, 'competition_format' => 'swiss',
            'rules_guidelines' => 'Campus chess rules.', 'swiss' => ['max_players' => 32]]],
    ])->assertSessionHasErrors('culturals.0.competition_format');
    expect($category->fresh()->competition_format)->toBe('judged')->and($category->fresh()->max_slots)->toBe(10);
});
