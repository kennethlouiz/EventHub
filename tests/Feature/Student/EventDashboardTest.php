<?php

use App\Models\Announcement;
use App\Models\Attendance;
use App\Models\EvaluationForm;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;

test('student can view a published event dashboard', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);
    Announcement::factory()->recycle($event)->create([
        'title' => 'Bring your ID',
        'body' => 'IDs are required at the entrance.',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->where('event.data.id', $event->id)
            ->where('event.data.title', $event->title)
            ->where('event.data.is_registered', false)
            ->where('event.data.can_register', true)
            ->where('event.data.announcements.0.title', 'Bring your ID')
            ->has('event.data.registration_questions')
            ->has('event.data.registrations_count')
        );
});

test('draft events are not viewable on the student dashboard', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->draft()->create(['organization_id' => $organization->id]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertNotFound();
});

test('cancelled events are not viewable on the student dashboard', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'status' => 'cancelled',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertNotFound();
});

test('registered student sees participation data on the dashboard', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->where('event.data.is_registered', true)
            ->where('event.data.registration_status', 'registered')
            ->where('event.data.my_status', 'upcoming')
            ->has('event.data.attendance_sessions')
        );
});

test('dashboard reports evaluation state for completed attended events', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => null,
        'student_id' => $student->id,
    ]);
    EvaluationForm::factory()->create(['event_id' => $event->id]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->where('event.data.my_status', 'attended')
            ->where('event.data.has_attended', true)
            ->where('event.data.is_evaluated', false)
            ->where('event.data.has_pending_evaluation', true)
        );
});
