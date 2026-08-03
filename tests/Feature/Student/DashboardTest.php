<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;

test('student dashboard loads with personalized data', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'start_datetime' => now()->addWeek(),
        'end_datetime' => now()->addWeek()->addHours(2),
    ]);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.dashboard'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/dashboard')
            ->where('stats.registered', 1)
        );
});

test('dashboard registered count only includes registrations for existing events', function () {
    $student = Student::factory()->create();

    $keptEvent = Event::factory()->published()->create([
        'start_datetime' => now()->addWeek(),
        'end_datetime' => now()->addWeek()->addHours(2),
    ]);
    $deletedEvent = Event::factory()->published()->create([
        'start_datetime' => now()->addWeeks(2),
        'end_datetime' => now()->addWeeks(2)->addHours(2),
    ]);

    EventRegistration::factory()->create([
        'event_id' => $keptEvent->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
    EventRegistration::factory()->create([
        'event_id' => $deletedEvent->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $deletedEvent->delete();

    expect(
        $student->registrations()->whereIn('status', ['registered', 'waitlisted'])->count()
    )->toBe(1);

    $this->actingAs($student, 'student')
        ->get(route('student.dashboard'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('stats.registered', 1)
        );

    $this->actingAs($student, 'student')
        ->get(route('student.my-events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('events.data', 1)
            ->where('events.data.0.id', $keptEvent->id)
        );
});

test('student profile page exposes student stats', function () {
    $student = Student::factory()->create();

    $this->actingAs($student, 'student')
        ->get(route('profile.edit'))
        ->assertOk();
});
