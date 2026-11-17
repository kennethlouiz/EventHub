<?php

use App\Broadcasting\CompetitionChannel;
use App\Http\Requests\Organization\StoreEventRequest;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\SportEvent;
use App\Support\EventCollaboration;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Illuminate\Support\Facades\DB;

/** @return array{Event, Organization, Organization} */
function dutyCollaboration(array $duties = []): array
{
    $owner = Organization::factory()->create();
    $collaborator = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $owner->id, 'attendance_required' => true]);
    $event->collaborators()->attach($collaborator, ['duties' => json_encode($duties)]);

    return [$event, $owner, $collaborator];
}

test('collaborator organization event modules enforce assigned duties', function (string $route, string $duty) {
    [$event, $owner, $collaborator] = dutyCollaboration();
    $this->actingAs($collaborator, 'organization')->get(route($route, $event))->assertForbidden();
    $event->collaborators()->updateExistingPivot($collaborator->id, ['duties' => json_encode([$duty])]);
    $this->get(route($route, $event))->assertOk();
    $event->collaborators()->updateExistingPivot($collaborator->id, ['duties' => '[]']);
    $this->get(route($route, $event))->assertForbidden();
})->with([
    ['organization.events.registration-form.edit', OfficerDuties::REGISTRATION_FORM],
    ['organization.events.registration-responses', OfficerDuties::REGISTRATION_RESPONSES],
    ['organization.events.participants', OfficerDuties::PARTICIPANTS],
    ['organization.events.attendance', OfficerDuties::ATTENDANCE],
    ['organization.events.evaluation-form.edit', OfficerDuties::EVALUATIONS],
    ['organization.events.evaluation-responses', OfficerDuties::EVALUATIONS],
    ['organization.events.certificate.edit', OfficerDuties::CERTIFICATES],
    ['organization.events.receipt-template.edit', EventCollaboration::RECEIPTS],
    ['organization.events.announcements.index', OfficerDuties::ANNOUNCEMENTS],
    ['organization.events.edit', OfficerDuties::EVENTS],
    ['organization.reports.events.show', OfficerDuties::REPORTS],
]);

test('owner can assign different duties and collaborators cannot delegate or alter ownership controls', function () {
    [$event, $owner, $collaborator] = dutyCollaboration([OfficerDuties::EVENTS]);
    $second = Organization::factory()->create();
    $url = route('organization.events.collaborators.update', $event);
    $payload = ['collaborator_ids' => [$collaborator->id, $second->id], 'collaborator_duties' => [$collaborator->id => ['attendance'], $second->id => ['sports', 'announcements']]];
    $this->actingAs($owner, 'organization')->put($url, $payload)->assertRedirect()->assertSessionHasNoErrors();
    expect(EventCollaboration::grants($event, $collaborator))->toBe(['attendance'])
        ->and(EventCollaboration::grants($event, $second))->toBe(['sports', 'announcements']);
    $this->actingAs($collaborator, 'organization')->put($url, $payload)->assertForbidden();
    $this->post(route('organization.events.archive', $event))->assertForbidden();
    $this->get(route('organization.events.show', $event))->assertOk()->assertInertia(fn ($page) => $page
        ->where('event.data.event_access.effective_duties', ['attendance'])
        ->where('event.data.event_access.can_manage_collaborators', false)
    );
    $this->actingAs($owner, 'organization')->put($url, ['collaborator_ids' => [], 'collaborator_duties' => []])->assertRedirect()->assertSessionHasNoErrors();
    $this->actingAs($collaborator, 'organization')->get(route('organization.events.show', $event))->assertForbidden();
});

test('new collaborators require known nonempty duties and approved distinct organizations', function () {
    [$event, $owner, $collaborator] = dutyCollaboration();
    $new = Organization::factory()->create();
    $url = route('organization.events.collaborators.update', $event);
    $this->actingAs($owner, 'organization')->put($url, ['collaborator_ids' => [$new->id]])->assertSessionHasErrors('collaborator_duties.'.$new->id);
    $this->put($url, ['collaborator_ids' => [$new->id], 'collaborator_duties' => [$new->id => []]])->assertSessionHasErrors();
    $this->put($url, ['collaborator_ids' => [$new->id], 'collaborator_duties' => [$new->id => ['administrator']]])->assertSessionHasErrors();
    $this->put($url, ['collaborator_ids' => [$new->id], 'collaborator_duties' => [$collaborator->id => ['attendance']]])->assertSessionHasErrors('collaborator_duties');
    $this->put($url, ['collaborator_ids' => [$owner->id], 'collaborator_duties' => [$owner->id => ['attendance']]])->assertSessionHasErrors('collaborator_ids.0');
    $this->put($url, ['collaborator_ids' => [$new->id], 'collaborator_duties' => ['0'.$new->id => ['attendance']]])->assertSessionHasErrors('collaborator_duties');
});

test('officers need both their personal duty and their organization event duty', function () {
    [$event, $owner, $collaborator] = dutyCollaboration(['attendance']);
    $membership = OrganizationOfficer::factory()->withDuties(['participants'])->create(['organization_id' => $collaborator->id]);
    $this->actingAs($membership->student, 'student')->withSession([OrganizationContext::SESSION_KEY => $collaborator->id]);
    $this->get(route('organization.events.attendance', $event))->assertForbidden();
    $this->get(route('organization.events.participants', $event))->assertForbidden();
    $membership->update(['duties' => ['attendance']]);
    $this->get(route('organization.events.attendance', $event))->assertOk();
    $this->get(route('organization.events.show', $event))->assertOk()->assertInertia(fn ($page) => $page->where('event.data.event_access.effective_duties', ['attendance']));
    $this->get(route('organization.events.receipt-template.edit', $event))->assertForbidden();
});

test('hub queries and reports exclude events without the relevant collaborator duty', function () {
    [$event, $owner, $collaborator] = dutyCollaboration(['attendance']);
    $registration = EventRegistration::factory()->create(['event_id' => $event->id]);
    $this->actingAs($collaborator, 'organization')->get(route('organization.participants'))->assertOk()->assertInertia(fn ($page) => $page->has('events.data', 0));
    $this->get(route('organization.evaluations', ['event' => $event->id]))->assertNotFound();
    $this->get(route('organization.reports'))->assertOk()->assertInertia(fn ($page) => $page->has('eventOptions', 0));
    $this->get(route('organization.events.participants.export', $event))->assertForbidden();
    $this->get(route('organization.events.evaluations.export', $event))->assertForbidden();
    $this->actingAs($owner, 'organization')->get(route('organization.events.participants', $event))->assertOk();
});

test('QR scanning and receipt writes cannot bypass collaborator event duties', function () {
    [$event, $owner, $collaborator] = dutyCollaboration(['announcements']);
    $this->actingAs($collaborator, 'organization')->postJson(route('organization.attendance.scan'), ['event_id' => $event->id, 'token' => 'invalid'])->assertForbidden();
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'default'])->assertForbidden();
    expect($event->fresh()->receipt_template_mode)->toBe('default');
});

test('competition organization broadcast authorization requires its event competition duty', function () {
    [$event, $owner, $collaborator] = dutyCollaboration(['attendance']);
    $event->update(['category' => 'competition', 'competition_kind' => 'sports']);
    $this->actingAs($collaborator, 'organization');
    expect(app(CompetitionChannel::class)->join($collaborator, $event))->toBeFalse();
    $event->collaborators()->updateExistingPivot($collaborator->id, ['duties' => json_encode(['sports'])]);
    expect(app(CompetitionChannel::class)->join($collaborator, $event))->toBeTrue();
});

test('legacy collaborator backfill preserves full access but null or empty new grants deny operational access', function () {
    [$event, $owner, $collaborator] = dutyCollaboration();
    DB::table('event_collaborators')->where('event_id', $event->id)->update(['duties' => null]);
    $migration = require database_path('migrations/2026_11_17_071041_backfill_event_collaborator_duties.php');
    $migration->up();
    expect(EventCollaboration::grants($event, $collaborator))->toBe(EventCollaboration::all());
    $event->collaborators()->updateExistingPivot($collaborator->id, ['duties' => '[]']);
    expect(EventCollaboration::grants($event, $collaborator))->toBe([]);
});

test('editing competition metadata and competition setup requires the corresponding duties', function () {
    [$event, $owner, $collaborator] = dutyCollaboration(['sports']);
    $event->update(['category' => 'competition', 'competition_kind' => 'sports', 'is_featured' => false, 'registration_deadline' => null]);
    $sport = SportEvent::factory()->team()->create(['event_id' => $event->id, 'sport_type' => StoreEventRequest::SPORT_TYPES[0]]);
    $payload = [
        'title' => $event->title, 'category' => 'competition', 'competition_kind' => 'sports', 'status' => $event->status,
        'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'), 'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
        'attendance_required' => true, 'is_featured' => false,
        'sports' => [['id' => $sport->id, 'sport_type' => StoreEventRequest::SPORT_TYPES[0], 'format' => 'team', 'sport_venue' => 'Assigned court']],
    ];
    $this->actingAs($collaborator, 'organization')->put(route('organization.sports.update', $event), [...$payload, 'title' => 'Unauthorized rename'])->assertForbidden();
    expect($event->fresh()->title)->toBe($event->title);
    $this->put(route('organization.sports.update', $event), $payload)->assertRedirect()->assertSessionHasNoErrors();
    expect($sport->fresh()->sport_venue)->toBe('Assigned court');
    $event->collaborators()->updateExistingPivot($collaborator->id, ['duties' => json_encode(['events'])]);
    $this->put(route('organization.sports.update', $event), [...$payload, 'title' => 'Allowed rename'])->assertForbidden();
    unset($payload['sports']);
    $this->put(route('organization.sports.update', $event), [...$payload, 'title' => 'Allowed rename'])->assertRedirect()->assertSessionHasNoErrors();
    expect($event->fresh()->title)->toBe('Allowed rename')->and($sport->fresh()->sport_venue)->toBe('Assigned court');
});

test('organization duties do not carry into another event and membership without grants is restricted', function () {
    [$event, $owner, $collaborator] = dutyCollaboration(['participants']);
    $other = Event::factory()->published()->create(['organization_id' => $owner->id]);
    $other->collaborators()->attach($collaborator);
    $this->actingAs($collaborator, 'organization')->get(route('organization.events.participants', $event))->assertOk();
    $this->get(route('organization.events.participants', $other))->assertForbidden();
    $this->get(route('organization.events.show', $other))->assertOk();
});

test('backfill preserves legacy collaborator permissions without overriding explicit restrictions', function () {
    [$event, $owner, $collaborator] = dutyCollaboration(['attendance']);
    $legacy = Organization::factory()->create();
    $event->collaborators()->attach($legacy);
    $migration = require database_path('migrations/2026_11_17_071041_backfill_event_collaborator_duties.php');
    $migration->up();
    expect(EventCollaboration::grants($event, $legacy))->toBe(EventCollaboration::all())
        ->and(EventCollaboration::grants($event, $collaborator))->toBe(['attendance']);
});

test('legacy collaborator assignments survive unrelated updates and omitted collaborator fields', function () {
    [$event, $owner, $collaborator] = dutyCollaboration(['attendance']);
    $this->actingAs($owner, 'organization')->put(route('organization.events.update', $event), [
        'title' => 'Owner updated', 'category' => $event->category, 'status' => $event->status,
        'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'), 'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
        'is_featured' => false, 'attendance_required' => true,
    ])->assertRedirect()->assertSessionHasNoErrors();
    expect(EventCollaboration::grants($event, $collaborator))->toBe(['attendance']);
});

test('multipart event editing preserves empty collaborator choices and validates empty duty selections', function () {
    [$event, $owner, $collaborator] = dutyCollaboration(['attendance']);
    $payload = [
        'title' => $event->title, 'category' => $event->category, 'status' => $event->status,
        'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
        'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
        '_method' => 'put', 'collaborator_ids' => json_encode([$collaborator->id]),
        'collaborator_duties' => json_encode([$collaborator->id => []]),
    ];
    $this->actingAs($owner, 'organization')->post(route('organization.events.update', $event), $payload)
        ->assertSessionHasErrors('collaborator_duties.'.$collaborator->id);
    expect(EventCollaboration::grants($event, $collaborator))->toBe(['attendance']);
    $this->post(route('organization.events.update', $event), [...$payload, 'collaborator_ids' => '[]', 'collaborator_duties' => '{}'])
        ->assertRedirect()->assertSessionHasNoErrors();
    expect($event->collaborators()->exists())->toBeFalse();
});
