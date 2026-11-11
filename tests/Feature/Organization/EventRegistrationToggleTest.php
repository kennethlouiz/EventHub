<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\Student;

test('organization owner can toggle accepting registrations for an event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'accepts_registrations' => true,
    ]);

    expect($event->accepts_registrations)->toBeTrue();

    // Toggle off
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.toggle-registration', $event))
        ->assertRedirect()
        ->assertSessionHas('toast_success', 'Registration has been closed for this event.');

    expect($event->fresh()->accepts_registrations)->toBeFalse();

    // Toggle back on
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.toggle-registration', $event))
        ->assertRedirect()
        ->assertSessionHas('toast_success', 'Registration is now open for this event.');

    expect($event->fresh()->accepts_registrations)->toBeTrue();
});

test('another organization cannot toggle registrations for an event they do not own', function () {
    $owner = Organization::factory()->create();
    $otherOrg = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $owner->id,
        'accepts_registrations' => true,
    ]);

    $this->actingAs($otherOrg, 'organization')
        ->patch(route('organization.events.toggle-registration', $event))
        ->assertForbidden();

    expect($event->fresh()->accepts_registrations)->toBeTrue();
});

test('student cannot register when an event is not accepting registrations', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'accepts_registrations' => false,
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event), [
            'answers' => [],
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_error', 'This event is currently not accepting registrations.');

    expect($event->registrations()->count())->toBe(0);
});

test('student can register when an event is accepting registrations', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'accepts_registrations' => true,
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event), [
            'answers' => [],
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($event->registrations()->where('student_id', $student->id)->exists())->toBeTrue();
});
