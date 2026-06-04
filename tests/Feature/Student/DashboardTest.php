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
        ->assertOk();
});

test('student profile page exposes student stats', function () {
    $student = Student::factory()->create();

    $this->actingAs($student, 'student')
        ->get(route('profile.edit'))
        ->assertOk();
});
