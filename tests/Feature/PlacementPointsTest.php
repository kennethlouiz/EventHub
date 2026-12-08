<?php

use App\Http\Resources\CulturalEventResource;
use App\Models\AthleticsResult;
use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\Student;
use App\Support\DepartmentStandingsCalculator;
use Inertia\Testing\AssertableInertia as Assert;

/** @param array<string, mixed> $overrides @return array<string, mixed> */
function placementCompetitionPayload(array $overrides = []): array
{
    return array_replace([
        'title' => 'Placement points competition',
        'competition_kind' => 'sports_and_cultural',
        'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        'start_datetime' => now()->addDays(2)->toDateTimeString(),
        'end_datetime' => now()->addDays(3)->toDateTimeString(),
        'is_published' => false,
        'selected_sports' => ["Basketball (Men's)"],
        'selected_culturals' => ['Pop Solo'],
        'sports' => [[
            'sport_type' => "Basketball (Men's)", 'format' => 'team',
            'placement_points' => ['champion' => '40', 'participation' => '0'],
        ]],
        'culturals' => [[
            'cultural_type' => 'Pop Solo', 'placement_points' => ['champion' => '12'],
        ]],
    ], $overrides);
}

/** @param array<string, mixed> $overrides @return array<string, mixed> */
function placementUpdatePayload(Event $event, array $overrides = []): array
{
    return placementCompetitionPayload(array_replace([
        'sports' => $event->sportEvents()->get()->map(fn (SportEvent $sport): array => [
            'id' => $sport->id, 'sport_type' => $sport->sport_type, 'format' => $sport->format,
        ])->all(),
        'culturals' => $event->culturalEvents()->get()->map(fn (CulturalEvent $cultural): array => [
            'id' => $cultural->id, 'cultural_type' => $cultural->cultural_type,
        ])->all(),
    ], $overrides));
}

beforeEach(function () {
    $this->organization = Organization::factory()->create(['status' => 'approved']);
    $this->actingAs($this->organization, 'organization');
});

test('placement overrides survive official provisioning and reload with defaults', function () {
    $this->post(route('organization.sports.store'), placementCompetitionPayload())->assertSessionHasNoErrors();
    $event = Event::whereTitle('Placement points competition')->firstOrFail();
    expect($event->sportEvents()->first()->placement_points)->toBe(['champion' => 40, 'participation' => 0])
        ->and($event->culturalEvents()->first()->placement_points)->toBe(['champion' => 12]);

    $event->provisionOfficialTemplates();
    $this->get(route('organization.sports.edit', $event))->assertInertia(fn (Assert $page) => $page
        ->where('event.data.sport_events.0.placement_points.champion', 40)
        ->where('event.data.sport_events.0.default_placement_points.champion', 25)
        ->where('event.data.sport_events.0.effective_placement_points.participation', 0)
        ->where('event.data.sport_events.0.effective_placement_points.first_runner_up', 20)
        ->where('event.data.cultural_events.0.effective_placement_points.champion', 12)
        ->where('placementPointDefaults.Pop Solo.champion', 5));

    $this->put(route('organization.sports.update', $event), placementUpdatePayload($event))->assertSessionHasNoErrors();
    expect($event->sportEvents()->first()->placement_points['champion'])->toBe(40);

    $payload = placementUpdatePayload($event);
    $payload['sports'][0]['placement_points'] = null;
    $payload['culturals'][0]['placement_points'] = null;
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
    expect($event->sportEvents()->first()->placement_points)->toBeNull()
        ->and($event->culturalEvents()->first()->placement_points)->toBeNull();
});

test('ordinary competition settings accept partial overrides', function () {
    $payload = placementCompetitionPayload(['competition_ruleset' => null]);
    unset($payload['selected_sports'], $payload['selected_culturals']);
    $this->post(route('organization.sports.store'), $payload)->assertSessionHasNoErrors();
    $event = Event::whereTitle($payload['title'])->firstOrFail();
    expect($event->sportEvents()->first()->placement_points['champion'])->toBe(40)
        ->and($event->culturalEvents()->first()->placement_points['champion'])->toBe(12);
});

test('placement settings reject invalid values and unsupported keys', function (array $points, string $field) {
    $payload = placementCompetitionPayload();
    $payload['sports'][0]['placement_points'] = $points;
    $this->post(route('organization.sports.store'), $payload)->assertSessionHasErrors("sports.0.placement_points$field");
    expect(Event::whereTitle($payload['title'])->exists())->toBeFalse();
})->with([
    'negative' => [['champion' => -1], '.champion'],
    'decimal' => [['champion' => 2.5], '.champion'],
    'text' => [['champion' => 'many'], '.champion'],
    'null placement' => [['champion' => null], '.champion'],
    'unsupported placement' => [['sixth_place' => 8], ''],
    'pageant-only placement' => [['third_runner_up' => 8], ''],
]);

test('changing settings immediately updates eligible results student views and reports without changing ranks', function () {
    $this->post(route('organization.sports.store'), placementCompetitionPayload())->assertSessionHasNoErrors();
    $event = Event::whereTitle('Placement points competition')->firstOrFail();
    $sport = $event->sportEvents()->firstOrFail();
    $winner = SportTeam::factory()->create(['sport_event_id' => $sport->id, 'department' => 'CCS', 'name' => 'CCS']);
    SportTeam::factory()->create(['sport_event_id' => $sport->id, 'department' => 'CHS', 'name' => 'CHS']);
    $sport->update(['champion_team_id' => $winner->id]);
    $contest = $event->culturalEvents()->firstOrFail();
    $entry = CulturalEntry::create(['cultural_event_id' => $contest->id, 'department' => 'CCS', 'contestant_name' => 'Singer', 'rank' => 1, 'participation_status' => 'participated']);
    $contest->update(['finalized_at' => now()]);
    $calculator = app(DepartmentStandingsCalculator::class);
    expect(collect($calculator->calculateForEvent($event->fresh())['departments'])->firstWhere('department_code', 'CCS')['total_points'])->toBe(52);

    $payload = placementUpdatePayload($event);
    $payload['sports'][0]['placement_points'] = ['champion' => 0];
    $payload['culturals'][0]['placement_points'] = ['champion' => 70];
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
    expect(collect($calculator->calculateForEvent($event->fresh())['departments'])->firstWhere('department_code', 'CCS')['total_points'])->toBe(70)
        ->and($entry->fresh()->rank)->toBe(1)->and($sport->fresh()->champion_team_id)->toBe($winner->id);

    $this->get(route('organization.reports.events.show', $event))->assertInertia(fn (Assert $page) => $page
        ->where('report.overall_department_standings.departments.0.total_points', 70));

    $this->get(route('organization.events.cultural.show', [$event, $contest]))->assertInertia(fn (Assert $page) => $page
        ->where('culturalEvent.effective_placement_points.champion', 70));

    $event->update(['verification_status' => 'verified', 'status' => 'published']);
    $this->actingAs(Student::factory()->create(), 'student')->get(route('student.sports'))->assertInertia(fn (Assert $page) => $page
        ->where('tournaments.0.effective_placement_points.champion', 0)
        ->where('events.data.0.cultural_events.0.entries.0.points', 70));
});

test('unfinalized contests show configured tables without awarding points', function () {
    $event = Event::factory()->cultural()->create(['competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025]);
    $contest = CulturalEvent::factory()->create(['event_id' => $event->id, 'cultural_type' => 'Pop Solo', 'max_slots' => 1, 'placement_points' => ['champion' => 22]]);
    $entry = CulturalEntry::create(['cultural_event_id' => $contest->id, 'department' => 'CCS', 'contestant_name' => 'Singer']);
    $resource = (new CulturalEventResource($contest->load('entries')))->resolve();
    expect($resource['points_table'][0]['points'])->toBe(22)->and($resource['entries'][0]['points'])->toBeNull();
    $entry->update(['rank' => 1, 'participation_status' => 'participated']);
    $contest->update(['finalized_at' => now()]);
    expect((new CulturalEventResource($contest->fresh()->load('entries')))->resolve()['entries'][0]['points'])->toBe(22);
});

test('placement overrides do not change athletics and combat subpoints', function (string $type) {
    $event = Event::factory()->sports()->create(['competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025]);
    $sport = SportEvent::factory()->create(['event_id' => $event->id, 'sport_type' => $type, 'bracket_format' => 'single_elimination']);
    $winner = SportTeam::factory()->create(['sport_event_id' => $sport->id, 'name' => 'CCS', 'department' => 'CCS']);
    $runnerUp = SportTeam::factory()->create(['sport_event_id' => $sport->id, 'name' => 'CHS', 'department' => 'CHS']);
    if (str_contains($type, 'Athletics')) {
        AthleticsResult::factory()->create(['sport_event_id' => $sport->id, 'sport_team_id' => $winner->id, 'place' => 1]);
        AthleticsResult::factory()->create(['sport_event_id' => $sport->id, 'sport_team_id' => $runnerUp->id, 'place' => 2]);
    } else {
        SportMatch::factory()->create(['sport_event_id' => $sport->id, 'score_details' => ['division' => '63kg'], 'round' => 1, 'home_team_id' => $winner->id, 'away_team_id' => $runnerUp->id, 'home_score' => 5, 'away_score' => 1, 'status' => SportMatch::STATUS_COMPLETED, 'phase' => SportMatch::PHASE_WINNERS_BRACKET]);
    }
    $calculator = app(DepartmentStandingsCalculator::class);
    $before = $calculator->calculateSubpointStandings($sport->fresh());
    $sport->update(['placement_points' => ['champion' => 90, 'first_runner_up' => 0]]);
    $after = $calculator->calculateSubpointStandings($sport->fresh());
    expect($after['tier_points']['champion'])->toBe(90)
        ->and(array_column($after['department_totals'], 'subpoints'))->toBe(array_column($before['department_totals'], 'subpoints'))
        ->and($after['placements'])->toBe($before['placements'])
        ->and($after['department_totals'][0]['general_points'])->toBe(90)
        ->and($after['department_totals'][1]['general_points'])->toBe(0);
})->with(["Athletics (Men's)", "Taekwondo (Men's)"]);

test('another organization cannot change placement settings', function () {
    $event = Event::factory()->sports()->create(['organization_id' => Organization::factory()->create()->id]);
    $sport = SportEvent::factory()->create(['event_id' => $event->id]);
    $payload = placementUpdatePayload($event, ['competition_kind' => 'sports']);
    $payload['sports'][0]['placement_points'] = ['champion' => 99];
    unset($payload['selected_culturals'], $payload['culturals']);
    $this->put(route('organization.sports.update', $event), $payload)->assertForbidden();
    expect($sport->fresh()->placement_points)->toBeNull();
});

test('ordinary sports retain match points and only use the configured champion bonus', function () {
    $event = Event::factory()->sports()->create();
    $sport = SportEvent::factory()->create(['event_id' => $event->id, 'sport_type' => 'Basketball', 'placement_points' => ['champion' => 40, 'first_runner_up' => 100]]);
    $winner = SportTeam::factory()->create(['sport_event_id' => $sport->id, 'name' => 'CCS', 'department' => 'CCS']);
    $runnerUp = SportTeam::factory()->create(['sport_event_id' => $sport->id, 'name' => 'CHS', 'department' => 'CHS']);
    SportMatch::factory()->create(['sport_event_id' => $sport->id, 'home_team_id' => $winner->id, 'away_team_id' => $runnerUp->id, 'status' => SportMatch::STATUS_COMPLETED, 'home_score' => 20, 'away_score' => 10]);
    $sport->update(['champion_team_id' => $winner->id]);
    $rows = collect(app(DepartmentStandingsCalculator::class)->calculateForEvent($event->fresh())['departments'])->keyBy('department_code');
    expect($rows['CCS']['placement_points'])->toBe(40)->and($rows['CCS']['match_points'])->toBe(3)
        ->and($rows['CCS']['total_points'])->toBe(43)->and($rows['CHS']['placement_points'])->toBe(0);
});

test('pageant points accept additional placements', function () {
    $payload = placementCompetitionPayload(['selected_culturals' => ['Mr. and Ms. Intramurals'], 'culturals' => [[
        'cultural_type' => 'Mr. and Ms. Intramurals', 'placement_points' => ['third_runner_up' => 0, 'fourth_runner_up' => 19],
    ]]]);
    $this->post(route('organization.sports.store'), $payload)->assertSessionHasNoErrors();
    $contest = CulturalEvent::whereCulturalType('Mr. and Ms. Intramurals')->firstOrFail();
    expect($contest->placement_points)->toBe(['third_runner_up' => 0, 'fourth_runner_up' => 19]);
});

test('concluded competition settings retain the existing lock', function () {
    $event = Event::factory()->sports()->completed()->create(['organization_id' => $this->organization->id]);
    $sport = SportEvent::factory()->create(['event_id' => $event->id, 'placement_points' => ['champion' => 30]]);
    $payload = placementUpdatePayload($event, ['competition_kind' => 'sports']);
    $payload['sports'][0]['placement_points'] = ['champion' => 99];
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
    expect($sport->fresh()->placement_points)->toBe(['champion' => 30]);
});
