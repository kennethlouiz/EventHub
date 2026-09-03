<?php

use App\Models\Announcement;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;

test('organization can post an announcement on their event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.announcements.store', $event), [
            'title' => 'Venue change',
            'body' => 'The event moves to Room 301.',
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $this->assertDatabaseHas('event_announcements', [
        'event_id' => $event->id,
        'title' => 'Venue change',
        'body' => 'The event moves to Room 301.',
    ]);
});

test('posting an announcement notifies active event registrants', function () {
    $organization = Organization::factory()->create();
    $registeredStudent = Student::factory()->create();
    $waitlistedStudent = Student::factory()->create();
    $cancelledStudent = Student::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);

    foreach ([[$registeredStudent, 'registered'], [$waitlistedStudent, 'waitlisted'], [$cancelledStudent, 'cancelled']] as [$student, $status]) {
        EventRegistration::factory()->create([
            'event_id' => $event->id,
            'student_id' => $student->id,
            'status' => $status,
        ]);
    }

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.announcements.store', $event), [
            'title' => 'Bring your ID',
            'body' => 'IDs are required at the entrance.',
        ])
        ->assertRedirect();

    $this->assertDatabaseCount('notifications', 2);
    $this->assertDatabaseHas('notifications', [
        'notifiable_type' => Student::class,
        'notifiable_id' => $registeredStudent->id,
        'read_at' => null,
    ]);
    $this->assertDatabaseHas('notifications', [
        'notifiable_type' => Student::class,
        'notifiable_id' => $waitlistedStudent->id,
        'read_at' => null,
    ]);
    $this->assertDatabaseMissing('notifications', [
        'notifiable_type' => Student::class,
        'notifiable_id' => $cancelledStudent->id,
    ]);
});

test('announcement requires a title and body', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.announcements.store', $event), [])
        ->assertSessionHasErrors(['title', 'body']);

    expect($event->announcements()->count())->toBe(0);
});

test('unrelated organization cannot post an announcement', function () {
    $owner = Organization::factory()->create();
    $other = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $owner->id]);

    $this->actingAs($other, 'organization')
        ->post(route('organization.events.announcements.store', $event), [
            'title' => 'Hijacked',
            'body' => 'This should not be stored.',
        ])
        ->assertForbidden();

    expect($event->announcements()->count())->toBe(0);
});

test('collaborator organization can manage announcements', function () {
    $owner = Organization::factory()->create();
    $collaborator = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $owner->id]);
    $event->collaborators()->attach($collaborator);
    $announcement = Announcement::factory()->create(['event_id' => $event->id]);

    $this->actingAs($collaborator, 'organization')
        ->patch(route('organization.events.announcements.update', [$event, $announcement]), [
            'title' => 'Updated title',
            'body' => 'Updated body.',
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($announcement->fresh()->title)->toBe('Updated title');

    $this->actingAs($collaborator, 'organization')
        ->delete(route('organization.events.announcements.destroy', [$event, $announcement]))
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $this->assertDatabaseMissing('event_announcements', ['id' => $announcement->id]);
});

test('announcements can be posted after an event has concluded', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.announcements.store', $event), [
            'title' => 'Certificates ready',
            'body' => 'Claim your certificates at the student affairs office.',
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($event->announcements()->count())->toBe(1);
});

test('announcement update rejects announcements belonging to another event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);
    $otherEvent = Event::factory()->published()->create();
    $announcement = Announcement::factory()->create(['event_id' => $otherEvent->id]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.announcements.update', [$event, $announcement]), [
            'title' => 'Sneaky edit',
            'body' => 'Cross-event edit attempt.',
        ])
        ->assertNotFound();
});

test('announcement board lists event announcements', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);
    Announcement::factory()->create([
        'event_id' => $event->id,
        'title' => 'Room swap',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.announcements.index', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/announcements')
            ->where('event.data.id', $event->id)
            ->where('event.data.announcements.0.title', 'Room swap')
        );
});
