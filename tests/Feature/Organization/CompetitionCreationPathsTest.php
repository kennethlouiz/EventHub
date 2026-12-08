<?php

use App\Http\Requests\Organization\StoreEventRequest;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\SportEvent;
use App\Models\Student;
use App\Models\SwissTournament;
use App\Support\OrganizationContext;
use Inertia\Testing\AssertableInertia as Assert;

function activityCompetitionPayload(string $kind = 'sports'): array
{
    return ['title' => 'Configured campus competition', 'competition_kind' => $kind,
        'start_datetime' => now()->addDays(2)->toDateTimeString(), 'end_datetime' => now()->addDays(3)->toDateTimeString(),
        'is_published' => false, 'competition_ruleset' => null];
}
function swissChessActivity(): array
{
    return ['sport_type' => 'Chess (Open)', 'format' => 'individual', 'bracket_format' => 'swiss',
        'rules_guidelines' => 'Campus chess rules apply.', 'swiss' => ['max_players' => 32]];
}
function configuredCulturalActivity(): array
{
    return ['cultural_type' => 'Extemporaneous Speaking', 'max_slots' => 2, 'rules_guidelines' => 'Organizer rules.',
        'rubrics' => [['name' => 'Content', 'weight' => 60], ['name' => 'Delivery', 'weight' => 40]]];
}

beforeEach(function () {
    $this->organization = Organization::factory()->create(['status' => 'approved']);
    $this->actingAs($this->organization, 'organization');
});

test('selected activities create sport owned seven round Swiss and configurable cultural judging together', function () {
    $payload = [...activityCompetitionPayload('sports_and_cultural'), 'sports' => [swissChessActivity()], 'culturals' => [configuredCulturalActivity()],
        'declared_teams' => [['name' => 'CCS Team', 'department' => 'CCS', 'code' => 'CCS']]];
    $this->post(route('organization.sports.store'), $payload)->assertSessionHasNoErrors();
    $event = Event::whereTitle($payload['title'])->firstOrFail();
    $sport = $event->sportEvents()->firstOrFail();
    $swiss = $sport->swissTournament;
    expect($sport->format)->toBe('individual')->and($sport->teams()->count())->toBe(0)
        ->and($swiss->cultural_event_id)->toBeNull()->and($swiss->sport_event_id)->toBe($sport->id)
        ->and($swiss->configuration)->toMatchArray(['round_count' => 7, 'max_players' => 32, 'draw_points' => '0.50'])
        ->and($event->culturalEvents()->first()->rubrics[0]['weight'])->toEqual(60);
    $this->get(route('organization.sports.edit', $event))->assertInertia(fn (Assert $page) => $page
        ->where('event.data.sport_events.0.is_swiss', true)->where('event.data.sport_events.0.swiss.round_count', 7));
    $this->get(route('organization.events.tournament.show', [$event, $sport]))
        ->assertRedirect(route('organization.events.tournament.swiss.show', [$event, $sport]));
    $this->get(route('organization.events.tournament.swiss.show', [$event, $sport]))
        ->assertInertia(fn (Assert $page) => $page->where('ownerType', 'sport')->where('category.name', 'Chess (Open)'));
});

test('each selected activity group is required', function (string $kind, array $extra, string $missing) {
    $this->post(route('organization.sports.store'), [...activityCompetitionPayload($kind), ...$extra])->assertSessionHasErrors($missing);
})->with([
    ['sports', [], 'sports'], ['cultural', [], 'culturals'],
    ['sports_and_cultural', ['sports' => [swissChessActivity()]], 'culturals'],
    ['sports_and_cultural', ['culturals' => [configuredCulturalActivity()]], 'sports'],
]);

test('Swiss is rejected outside individual chess and Open Chess is not an official template', function (array $sport, ?string $ruleset, string $field) {
    $this->post(route('organization.sports.store'), [...activityCompetitionPayload(), 'competition_ruleset' => $ruleset, 'sports' => [$sport]])
        ->assertSessionHasErrors($field);
})->with([
    [[...swissChessActivity(), 'sport_type' => "Basketball (Men's)"], null, 'sports.0.bracket_format'],
    [[...swissChessActivity(), 'format' => 'team'], null, 'sports.0.format'],
    [swissChessActivity(), Event::RULESET_CSPC_INTRAMURALS_2025, 'sports.0.bracket_format'],
    [[...swissChessActivity(), 'bracket_format' => 'round_robin'], Event::RULESET_CSPC_INTRAMURALS_2025, 'sports.0.sport_type'],
]);

test('Free Form retains judged creation and rejects new Swiss records', function () {
    $judged = ['cultural_type' => 'Programming', 'max_slots' => 3, 'rules_guidelines' => 'Original work.',
        'rubrics' => [['name' => 'Quality', 'weight' => 100]]];
    $this->post(route('organization.sports.store'), [...activityCompetitionPayload('custom'), 'culturals' => [$judged]])
        ->assertSessionHasNoErrors();
    $category = CulturalEvent::whereCulturalType('Programming')->firstOrFail();
    expect($category->competition_format)->toBe('judged')->and($category->rubrics)->toHaveCount(1);
    $this->post(route('organization.sports.store'), [...activityCompetitionPayload('custom'), 'culturals' => [[
        ...$judged, 'competition_format' => 'swiss', 'swiss' => ['max_players' => 32],
    ]]])->assertSessionHasErrors('culturals.0.competition_format');
});

test('SIKLAB still provisions its official selections', function () {
    $this->post(route('organization.sports.store'), [...activityCompetitionPayload(), 'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        'selected_sports' => ["Chess (Men's)"], 'enforce_template_selection' => true])->assertSessionHasNoErrors();
    $sport = SportEvent::whereSportType("Chess (Men's)")->firstOrFail();
    expect($sport->bracket_format)->toBe('round_robin')->and($sport->format)->toBe('team')->and($sport->swissTournament)->toBeNull();
});

test('sport Swiss endpoints publish reviewed rounds reject stale writes and protect student visibility', function () {
    $this->post(route('organization.sports.store'), [...activityCompetitionPayload(), 'sports' => [[...swissChessActivity(), 'swiss' => ['max_players' => 32, 'round_count' => 1]]]])->assertSessionHasNoErrors();
    $sport = SportEvent::whereSportType('Chess (Open)')->firstOrFail();
    $event = $sport->event;
    $tournament = $sport->swissTournament;
    $args = [$event, $sport];
    $revision = fn (): int => $tournament->fresh()->revision;
    for ($index = 0; $index < 2; $index++) {
        $student = Student::factory()->create(['department' => 'CCS']);
        EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $student->id, 'status' => 'registered']);
        $this->post(route('organization.events.tournament.swiss.players', $args), ['revision' => $revision(), 'student_id' => $student->id])->assertSessionHasNoErrors();
    }
    $this->post(route('organization.events.tournament.swiss.draft', $args), ['revision' => $revision()])->assertSessionHasNoErrors();
    $round = $tournament->rounds()->firstOrFail();
    $old = $revision();
    $this->post(route('organization.events.tournament.swiss.publish', [...$args, $round->id]), ['revision' => $old])->assertSessionHasNoErrors();
    $this->post(route('organization.events.tournament.swiss.publish', [...$args, $round->id]), ['revision' => $old])->assertSessionHasErrors('revision');
    $pairing = $round->pairings()->firstOrFail();
    $this->patch(route('organization.events.tournament.swiss.result', [...$args, $pairing->id]), ['revision' => $revision(), 'result' => 'white_win'])->assertSessionHasNoErrors();
    $workspace = route('organization.events.tournament.swiss.show', $args);
    $this->get($workspace)->assertInertia(fn (Assert $page) => $page
        ->where('ownerType', 'sport')
        ->where('tournament.status', 'active')
        ->where('tournament.standings.0.id', $pairing->white_player_id)
        ->where('tournament.standings.0.rank', 1));
    $this->post(route('organization.events.tournament.swiss.finalize', $args), ['revision' => $revision()])->assertSessionHasNoErrors();
    $this->get($workspace)->assertInertia(fn (Assert $page) => $page
        ->where('tournament.status', 'finalized')
        ->where('tournament.standings.0.id', $pairing->white_player_id));
    $this->post(route('organization.events.tournament.generate-fixtures', $args), [])->assertForbidden();
    $this->post(route('organization.events.tournament.teams.store', $args), ['student_id' => $student->id, 'name' => 'Bypass'])->assertForbidden();
    auth('organization')->logout();
    $event->update(['verification_status' => 'verified', 'status' => 'published']);
    $this->actingAs(Student::factory()->create(), 'student')->get(route('student.events.tournament.swiss.show', $args))->assertInertia(fn (Assert $page) => $page
        ->where('ownerType', 'sport')->has('tournament.rounds', 1)->has('tournament.audits', 0)->has('tournament.players', 0));
});

test('sport Swiss repeated edits keep the owner and saved tournament ID', function () {
    $payload = [...activityCompetitionPayload(), 'sports' => [swissChessActivity()]];
    $this->post(route('organization.sports.store'), $payload)->assertSessionHasNoErrors();
    $sport = SportEvent::whereSportType('Chess (Open)')->firstOrFail();
    $tournament = $sport->swissTournament;
    foreach ([24, 48] as $capacity) {
        $payload['sports'][0] = [...swissChessActivity(), 'id' => $sport->id,
            'swiss' => ['max_players' => $capacity, 'revision' => $tournament->fresh()->revision]];
        $this->put(route('organization.sports.update', $sport->event), $payload)->assertSessionHasNoErrors();
        expect($sport->fresh()->swissTournament->id)->toBe($tournament->id)->and($tournament->fresh()->configuration['max_players'])->toBe($capacity);
    }
    expect(SwissTournament::count())->toBe(1);
});

test('multipart Swiss forms preserve empty configuration collections and validate malformed JSON', function () {
    $payload = [...activityCompetitionPayload(), 'sports' => [[
        ...swissChessActivity(),
        'swiss' => json_encode(['max_players' => 16, 'round_count' => 7, 'tie_breakers' => [], 'round_schedule' => []]),
    ]]];
    $this->post(route('organization.sports.store'), $payload)->assertSessionHasNoErrors();
    $sport = SportEvent::whereSportType('Chess (Open)')->firstOrFail();
    $tournament = $sport->swissTournament;
    expect($tournament->configuration['tie_breakers'])->toBe([])->and($tournament->configuration['round_schedule'])->toBe([]);
    $payload['sports'][0]['id'] = $sport->id;
    $payload['sports'][0]['swiss'] = json_encode(['max_players' => 16, 'revision' => $tournament->revision, 'tie_breakers' => [], 'round_schedule' => []]);
    $this->put(route('organization.sports.update', $sport->event), $payload)->assertSessionHasNoErrors();
    expect($tournament->fresh()->configuration['tie_breakers'])->toBe([]);
    $payload['sports'][0]['swiss'] = 'invalid-json';
    $this->put(route('organization.sports.update', $sport->event), $payload)->assertSessionHasErrors('sports.0.swiss');
});

test('sport Swiss ownership and officer duty checks cannot cross organization boundaries', function () {
    $this->post(route('organization.sports.store'), [...activityCompetitionPayload(), 'sports' => [swissChessActivity()]])->assertSessionHasNoErrors();
    $sport = SportEvent::whereSportType('Chess (Open)')->firstOrFail();
    $this->actingAs(Organization::factory()->create(['status' => 'approved']), 'organization')
        ->get(route('organization.events.tournament.swiss.show', [$sport->event, $sport]))->assertForbidden();
    auth('organization')->logout();
    $student = Student::factory()->create();
    OrganizationOfficer::factory()->create(['organization_id' => $sport->event->organization_id, 'student_id' => $student->id, 'duties' => []]);
    $this->actingAs($student, 'student')->withSession([OrganizationContext::SESSION_KEY => $sport->event->organization_id])
        ->get(route('organization.events.tournament.swiss.show', [$sport->event, $sport]))->assertForbidden();
    OrganizationOfficer::whereStudentId($student->id)->update(['duties' => ['sports']]);
    $this->get(route('organization.events.tournament.swiss.show', [$sport->event, $sport]))->assertOk();
});

test('configured quiz activities retain their existing round-based scoring workflow', function () {
    $type = collect(StoreEventRequest::allCulturalTypes())->first(fn (string $value): bool => str_contains(strtolower($value), 'quiz'));
    $this->post(route('organization.sports.store'), [...activityCompetitionPayload('cultural'), 'culturals' => [[
        'cultural_type' => $type, 'rules_guidelines' => 'Organizer quiz instructions.', 'max_slots' => 2,
    ]]])->assertSessionHasNoErrors();
    $category = CulturalEvent::whereCulturalType($type)->firstOrFail();
    $this->get(route('organization.events.cultural.show', [$category->event, $category]))
        ->assertInertia(fn (Assert $page) => $page->has('spec.rounds', 4)->where('spec.rules_guidelines', 'Organizer quiz instructions.'));
});
