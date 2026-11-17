<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Illuminate\Http\Request;

test('overview only officers can enter workspace and browse own events', function () {
    $membership = OrganizationOfficer::factory()->withDuties([])->create();
    $event = Event::factory()->create(['organization_id' => $membership->organization_id]);
    $this->actingAs($membership->student, 'student')
        ->post(route('student.organizations.workspace', $membership->organization_id))
        ->assertRedirect(route('organization.events.index'));
    $this->get(route('organization.events.index'))->assertOk()
        ->assertInertia(fn ($page) => $page->where('auth.workspace.duties', []));
    $this->get(route('organization.events.show', $event))->assertOk();
    $this->get(route('organization.events.show', Event::factory()->create()))->assertForbidden();
});

test('event tab duties are independent and restricted panels retain safe event context', function (string $routeName, string $duty) {
    $membership = OrganizationOfficer::factory()->withDuties([])->create();
    $event = Event::factory()->published()->create(['organization_id' => $membership->organization_id]);
    $this->actingAs($membership->student, 'student')->withSession([OrganizationContext::SESSION_KEY => $membership->organization_id]);

    $this->get(route($routeName, $event))
        ->assertForbidden()->assertInertia(fn ($page) => $page
        ->component('organization/events/restricted')
        ->where('event.data.id', $event->id)
        ->where('duty', $duty)
        ->where('duty_label', OfficerDuties::LABELS[$duty])
        ->missing('questions')->missing('participants')->missing('form')
        );

    $this->get(route($routeName, $event), ['X-Inertia' => 'true', 'Accept' => 'text/html', 'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(Request::create('/'))])
        ->assertForbidden()->assertHeader('X-Inertia', 'true')
        ->assertJsonPath('component', 'organization/events/restricted')
        ->assertJsonPath('props.duty', $duty)
        ->assertJsonPath('props.event.data.id', $event->id)
        ->assertJsonMissingPath('props.form')->assertJsonMissingPath('props.questions');

    $membership->update(['duties' => [$duty]]);
    $this->get(route($routeName, $event))->assertOk();

    $membership->update(['duties' => []]);
    $this->get(route($routeName, $event))->assertForbidden();
})->with([
    ['organization.events.registration-form.edit', 'registration_form'],
    ['organization.events.registration-responses', 'registration_responses'],
    ['organization.events.participants', 'participants'],
    ['organization.events.announcements.index', 'announcements'],
    ['organization.events.attendance', 'attendance'],
    ['organization.events.evaluation-form.edit', 'evaluations'],
    ['organization.events.evaluation-responses', 'evaluations'],
    ['organization.events.certificate.edit', 'certificates'],
    ['organization.events.edit', 'events'],
]);

test('unassigned exports are protected', function (string $routeName) {
    $membership = OrganizationOfficer::factory()->withDuties([])->create();
    $event = Event::factory()->create(['organization_id' => $membership->organization_id]);
    $this->actingAs($membership->student, 'student')->withSession([OrganizationContext::SESSION_KEY => $membership->organization_id])
        ->get(route($routeName, $event))->assertForbidden();
})->with([
    'organization.events.registration-responses.export',
    'organization.events.participants.export',
    'organization.events.attendance.export',
    'organization.events.evaluations.export',
    'organization.events.certificate.export-pdf',
]);

test('restricted actions cannot mutate an event or its forms', function () {
    $membership = OrganizationOfficer::factory()->withDuties(['registration_responses'])->create();
    $event = Event::factory()->create(['organization_id' => $membership->organization_id, 'accepts_registrations' => true]);
    $this->actingAs($membership->student, 'student')->withSession([OrganizationContext::SESSION_KEY => $membership->organization_id]);
    $this->patch(route('organization.events.toggle-registration', $event))->assertForbidden();
    $this->put(route('organization.events.registration-form.update', $event), ['questions' => []])->assertForbidden();
    $this->put(route('organization.events.update', $event), ['title' => 'Changed'])->assertForbidden();
    $this->post(route('organization.events.announcements.store', $event), ['title' => 'Unauthorized'])->assertForbidden();
    $this->delete(route('organization.events.destroy', $event))->assertForbidden();
    expect($event->fresh()->accepts_registrations)->toBeTrue()
        ->and($event->fresh()->title)->toBe($event->title);
});

test('registration duty permits switch without granting event editing', function () {
    $membership = OrganizationOfficer::factory()->withDuties(['registration_form'])->create();
    $event = Event::factory()->create(['organization_id' => $membership->organization_id, 'accepts_registrations' => true]);
    $this->actingAs($membership->student, 'student')->withSession([OrganizationContext::SESSION_KEY => $membership->organization_id]);
    $this->patch(route('organization.events.toggle-registration', $event))->assertRedirect();
    expect($event->fresh()->accepts_registrations)->toBeFalse();
    $this->get(route('organization.events.edit', $event))->assertForbidden();
});

test('a foreign event is never included in a restricted panel', function () {
    $membership = OrganizationOfficer::factory()->withDuties([])->create();
    $this->actingAs($membership->student, 'student')->withSession([OrganizationContext::SESSION_KEY => $membership->organization_id])
        ->get(route('organization.events.registration-form.edit', Event::factory()->create()))
        ->assertForbidden()->assertInertia(fn ($page) => $page->component('error')->missing('event'));
});

test('organization account retains all tab access', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);
    $this->actingAs($organization, 'organization');
    foreach (['organization.events.registration-form.edit', 'organization.events.registration-responses', 'organization.events.participants', 'organization.events.announcements.index', 'organization.events.attendance', 'organization.events.evaluation-form.edit', 'organization.events.certificate.edit', 'organization.events.edit'] as $routeName) {
        $this->get(route($routeName, $event))->assertOk();
    }
});

test('migration expands legacy events duty without changing other assignments', function () {
    $legacy = OrganizationOfficer::factory()->withDuties(['events', 'attendance'])->create();
    $other = OrganizationOfficer::factory()->withDuties(['participants'])->create();
    $migration = require database_path('migrations/2026_11_11_140420_expand_officer_event_duties.php');
    $migration->up();
    $migration->up();
    expect($legacy->fresh()->assignedDuties())->toBe(['events', 'attendance', 'registration_form', 'registration_responses', 'announcements'])
        ->and($other->fresh()->assignedDuties())->toBe(['participants']);
});
