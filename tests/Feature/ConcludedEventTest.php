<?php

use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\Student;

test('completed events stay visible on student browse and cannot be registered', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->completed()->create([
        'title' => 'Concluded Campus Fair',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events')
            ->where('events.data', fn ($events) => collect($events)->contains(
                fn ($item) => $item['id'] === $event->id && $item['status'] === 'completed'
            ))
        );

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event))
        ->assertRedirect()
        ->assertSessionHas('toast_error');
});

test('registered students see concluded events in my-events history', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->completed()->create();

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.my-events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/my-events')
            ->where('events.data', fn ($events) => collect($events)->contains(
                fn ($item) => $item['id'] === $event->id && $item['my_status'] === 'missed'
            ))
        );
});

test('student attendance qr is rejected after the event ends', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->completed()->create([
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
    ]);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->getJson(route('student.events.attendance-qr', $event))
        ->assertForbidden();

    expect($session)->not->toBeNull();
});

test('student sports page still lists completed tournaments', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->sports()->create([
        'organization_id' => $organization->id,
        'title' => 'Finished Basketball Cup',
    ]);

    SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.sports'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/sports')
            ->where('events.data', fn ($events) => collect($events)->contains(
                fn ($item) => $item['id'] === $event->id && $item['status'] === 'completed'
            ))
            ->where('tournaments', fn ($tournaments) => collect($tournaments)->contains(
                fn ($item) => $item['event_id'] === $event->id
            ))
        );
});

test('organization can still view a concluded event and evaluation form', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
        'title' => 'Ended Workshop',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/show')
            ->where('event.data.id', $event->id)
            ->where('event.data.status', 'completed')
        );

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.evaluation-form.edit', $event))
        ->assertOk();
});

test('tournament management stays available after attendance and registration form close', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->sports()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
        'bracket_format' => 'round_robin',
    ]);
    $session = AttendanceSession::factory()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.store', $event), [
            'name' => 'Noon',
        ])
        ->assertForbidden();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.open', [$event, $session]))
        ->assertForbidden();

    $this->actingAs($organization, 'organization')
        ->postJson(route('organization.attendance.scan'), [
            'token' => 'invalid',
            'event_id' => $event->id,
        ])
        ->assertForbidden();

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'questions' => [],
        ])
        ->assertForbidden();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Late Team',
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    expect($sportEvent->teams()->where('name', 'Late Team')->exists())->toBeTrue()
        ->and($event->fresh()->status)->toBe('completed');
});

test('organization can reschedule a concluded event to reopen it', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
        'category' => 'workshop',
        'venue' => 'Main Hall',
        'registration_deadline' => null,
    ]);
    $student = Student::factory()->create();

    $start = now()->addWeek();
    $end = (clone $start)->addHours(3);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), [
            'start_datetime' => $start->format('Y-m-d H:i:s'),
            'end_datetime' => $end->format('Y-m-d H:i:s'),
            'venue' => 'Gymnasium',
            'location_url' => 'https://maps.google.com/?q=gym',
        ])
        ->assertRedirect(route('organization.events.show', $event));

    $event->refresh();

    expect($event->status)->toBe('draft')
        ->and($event->verification_status)->toBe('not_submitted')
        ->and($event->venue)->toBe('Gymnasium')
        ->and($event->hasConcluded())->toBeFalse();

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event))
        ->assertRedirect();

    $this->assertDatabaseMissing('event_registrations', [
        'event_id' => $event->id,
        'student_id' => $student->id,
    ]);
});

test('organization can extend an ongoing concluded event back to ongoing', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
        'category' => 'seminar',
        'start_datetime' => now()->subHours(2),
        'end_datetime' => now()->subHour(),
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), [
            'start_datetime' => now()->subHours(2)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addHours(4)->format('Y-m-d H:i:s'),
            'venue' => $event->venue,
        ])
        ->assertRedirect(route('organization.events.show', $event));

    expect($event->fresh()->status)->toBe('draft')
        ->and($event->fresh()->verification_status)->toBe('not_submitted');
});
