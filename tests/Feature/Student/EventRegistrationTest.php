<?php

use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\Student;

test('student can browse published events', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    Event::factory()->count(3)->published()->create(['organization_id' => $organization->id]);
    Event::factory()->draft()->create(['organization_id' => $organization->id]);

    $this->actingAs($student, 'student')
        ->get(route('student.events'))
        ->assertOk();
});

test('browse events prioritizes the authenticated students department then institutional events', function () {
    $ccsStudent = Student::factory()->create([
        'department' => 'College of Computer Studies (CCS)',
    ]);
    $chsStudent = Student::factory()->create(['department' => 'CHS']);

    $ccsOrganization = Organization::factory()->create(['department' => 'CCS']);
    $chsOrganization = Organization::factory()->create(['department' => 'CHS']);
    $institutionalOrganization = Organization::factory()->institutional()->create();

    $baseDate = now()->addWeeks(2);
    $chsEvent = Event::factory()->published()->create([
        'organization_id' => $chsOrganization->id,
        'start_datetime' => $baseDate,
        'end_datetime' => $baseDate->copy()->addHours(2),
    ]);
    $institutionalEvent = Event::factory()->published()->create([
        'organization_id' => $institutionalOrganization->id,
        'start_datetime' => $baseDate->copy()->addDay(),
        'end_datetime' => $baseDate->copy()->addDay()->addHours(2),
    ]);
    $ccsEvent = Event::factory()->published()->create([
        'organization_id' => $ccsOrganization->id,
        'start_datetime' => $baseDate->copy()->addDays(2),
        'end_datetime' => $baseDate->copy()->addDays(2)->addHours(2),
    ]);

    $this->actingAs($ccsStudent, 'student')
        ->get(route('student.events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('studentDepartment.code', 'CCS')
            ->where('events.data', fn ($events) => collect($events)->pluck('id')->all() === [
                $ccsEvent->id,
                $institutionalEvent->id,
                $chsEvent->id,
            ])
            ->where('events.data', fn ($events) => collect($events)->pluck('browse_group')->all() === [
                'department',
                'institutional',
                'other',
            ])
        );

    $this->actingAs($chsStudent, 'student')
        ->get(route('student.events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('studentDepartment.code', 'CHS')
            ->where('events.data', fn ($events) => collect($events)->pluck('id')->all() === [
                $chsEvent->id,
                $institutionalEvent->id,
                $ccsEvent->id,
            ])
            ->where('events.data', fn ($events) => collect($events)->pluck('browse_group')->all() === [
                'department',
                'institutional',
                'other',
            ])
        );
});

test('student browse payload includes complete event details', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $collaborator = Organization::factory()->create();
    $event = Event::factory()->competition('sports_and_cultural')->published()->create([
        'organization_id' => $organization->id,
        'location_url' => 'https://maps.google.com/?q=CSPC',
        'max_participants' => 100,
        'fee' => 50,
        'allowed_departments' => ['CCS'],
        'registration_deadline' => now()->addWeek(),
    ]);
    $event->collaborators()->attach($collaborator);
    SportEvent::factory()->create(['event_id' => $event->id]);
    CulturalEvent::factory()->create(['event_id' => $event->id]);

    $this->actingAs($student, 'student')
        ->get(route('student.events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('events.data.0.id', $event->id)
            ->where('events.data.0.location_url', 'https://maps.google.com/?q=CSPC')
            ->where('events.data.0.max_participants', 100)
            ->where('events.data.0.fee', 50)
            ->has('events.data.0.collaborators', 1)
            ->has('events.data.0.sport_events', 1)
            ->has('events.data.0.cultural_events', 1)
        );
});

test('browse events includes registration_closed flag', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    $openEvent = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'registration_deadline' => now()->addWeek(),
        'start_datetime' => now()->addWeeks(2),
        'end_datetime' => now()->addWeeks(2)->addHours(3),
    ]);

    $closedEvent = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'registration_deadline' => now()->subDay(),
        'start_datetime' => now()->addWeeks(2),
        'end_datetime' => now()->addWeeks(2)->addHours(3),
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events')
            ->has('events.data', 2)
            ->where('events.data', fn ($events) => collect($events)->contains(fn ($event) => $event['id'] === $openEvent->id && $event['registration_closed'] === false)
                && collect($events)->contains(fn ($event) => $event['id'] === $closedEvent->id && $event['registration_closed'] === true))
        );
});

test('past events are marked completed on student browse', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    $pastEvent = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'start_datetime' => now()->subDays(2),
        'end_datetime' => now()->subDay(),
        'registration_deadline' => now()->subDays(3),
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events')
            ->where('events.data', fn ($events) => collect($events)->contains(
                fn ($event) => $event['id'] === $pastEvent->id && $event['status'] === 'completed'
            ))
        );

    expect($pastEvent->fresh()->status)->toBe('completed');
});

test('student can register for a published event', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'registration_deadline' => now()->addWeek(),
        'start_datetime' => now()->addWeeks(2),
        'end_datetime' => now()->addWeeks(2)->addHours(3),
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event))
        ->assertRedirect();

    $this->assertDatabaseHas('event_registrations', [
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
    $this->assertDatabaseHas('notifications', [
        'notifiable_type' => Student::class,
        'notifiable_id' => $student->id,
    ]);
});

test('student cannot register twice for the same event', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'registration_deadline' => now()->addWeek(),
    ]);

    $this->actingAs($student, 'student')->post(route('student.events.register', $event));
    $this->actingAs($student, 'student')->post(route('student.events.register', $event));

    expect(EventRegistration::where('event_id', $event->id)->where('student_id', $student->id)->count())->toBe(1);
});

test('student cannot register for a full event', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'max_participants' => 1,
        'registration_deadline' => now()->addWeek(),
    ]);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => Student::factory()->create()->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event))
        ->assertSessionHas('toast_error');

    $this->assertDatabaseMissing('event_registrations', [
        'event_id' => $event->id,
        'student_id' => $student->id,
    ]);
});

test('student cannot register after the deadline', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'registration_deadline' => now()->subDay(),
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event))
        ->assertSessionHas('toast_error');
});

test('student can register for department-restricted event in allowed department', function () {
    $student = Student::factory()->create(['department' => 'College of Computer Studies (CCS)']);
    $event = Event::factory()->published()->create([
        'allowed_departments' => ['CCS'],
        'registration_deadline' => now()->addWeek(),
        'start_datetime' => now()->addWeeks(2),
        'end_datetime' => now()->addWeeks(2)->addHours(3),
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event))
        ->assertRedirect();

    $this->assertDatabaseHas('event_registrations', [
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
});

test('student cannot register for department-restricted event outside allowed department', function () {
    $student = Student::factory()->create(['department' => 'CHS']);
    $event = Event::factory()->published()->create([
        'allowed_departments' => ['CCS'],
        'registration_deadline' => now()->addWeek(),
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event))
        ->assertSessionHas('toast_error');

    $this->assertDatabaseMissing('event_registrations', [
        'event_id' => $event->id,
        'student_id' => $student->id,
    ]);
});

test('student can register when event is open to all departments', function () {
    $student = Student::factory()->create(['department' => 'CEA']);
    $event = Event::factory()->published()->create([
        'allowed_departments' => null,
        'registration_deadline' => now()->addWeek(),
        'start_datetime' => now()->addWeeks(2),
        'end_datetime' => now()->addWeeks(2)->addHours(3),
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event))
        ->assertRedirect();

    $this->assertDatabaseHas('event_registrations', [
        'event_id' => $event->id,
        'student_id' => $student->id,
    ]);
});

test('student can view my events', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create();
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.my-events'))
        ->assertOk();
});

test('student can register when their program is allowed under department restriction', function () {
    $student = Student::factory()->create([
        'department' => 'CCS',
        'course' => 'BSIT',
    ]);
    $event = Event::factory()->published()->create([
        'allowed_departments' => ['CCS'],
        'allowed_programs' => ['BSIT'],
        'registration_deadline' => now()->addWeek(),
        'start_datetime' => now()->addWeeks(2),
        'end_datetime' => now()->addWeeks(2)->addHours(3),
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event))
        ->assertRedirect();

    $this->assertDatabaseHas('event_registrations', [
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
});

test('student cannot register when department matches but their program is not allowed', function () {
    $student = Student::factory()->create([
        'department' => 'CCS',
        'course' => 'BSCS',
    ]);
    $event = Event::factory()->published()->create([
        'allowed_departments' => ['CCS'],
        'allowed_programs' => ['BSIT'],
        'registration_deadline' => now()->addWeek(),
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event))
        ->assertSessionHas('toast_error');

    $this->assertDatabaseMissing('event_registrations', [
        'event_id' => $event->id,
        'student_id' => $student->id,
    ]);
});

test('student from another department without program restrictions can register if that department is allowed', function () {
    $cbaStudent = Student::factory()->create([
        'department' => 'CTHBM',
        'course' => 'BSBA-FM',
    ]);
    $event = Event::factory()->published()->create([
        'allowed_departments' => ['CCS', 'CTHBM'],
        'allowed_programs' => ['BSIT'], // Only restricts CCS to BSIT; CTHBM has no program restrictions
        'registration_deadline' => now()->addWeek(),
        'start_datetime' => now()->addWeeks(2),
        'end_datetime' => now()->addWeeks(2)->addHours(3),
    ]);

    $this->actingAs($cbaStudent, 'student')
        ->post(route('student.events.register', $event))
        ->assertRedirect();

    $this->assertDatabaseHas('event_registrations', [
        'event_id' => $event->id,
        'student_id' => $cbaStudent->id,
        'status' => 'registered',
    ]);
});

test('student event show page displays exclusivity restriction information when student is ineligible', function () {
    $student = Student::factory()->create([
        'department' => 'CCS',
        'course' => 'BSCS',
    ]);
    $event = Event::factory()->published()->create([
        'allowed_departments' => ['CCS'],
        'allowed_programs' => ['BSIT'],
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->where('event.data.can_register', false)
            ->where('event.data.is_open_to_all_departments', false)
            ->has('event.data.registration_blocked_reason')
        );
});
