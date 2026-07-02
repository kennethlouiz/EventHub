<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Services\AttendanceQrService;
use Illuminate\Support\Carbon;

test('registered student can fetch attendance qr for event with attendance required', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'attendance_required' => true,
        'start_datetime' => now()->addDay(),
        'end_datetime' => now()->addDay()->addHours(3),
    ]);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->getJson(route('student.events.attendance-qr', $event))
        ->assertOk()
        ->assertJsonStructure([
            'token',
            'expires_in',
            'window_seconds',
            'event_title',
            'student_name',
        ])
        ->assertJson([
            'window_seconds' => AttendanceQrService::WINDOW_SECONDS,
            'event_title' => $event->title,
            'student_name' => $student->name,
        ]);
});

test('student cannot fetch attendance qr without registration', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create(['attendance_required' => true]);

    $this->actingAs($student, 'student')
        ->getJson(route('student.events.attendance-qr', $event))
        ->assertForbidden();
});

test('student cannot fetch attendance qr when attendance is not required', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'attendance_required' => false,
        'start_datetime' => now()->addDay(),
        'end_datetime' => now()->addDay()->addHours(3),
    ]);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->getJson(route('student.events.attendance-qr', $event))
        ->assertForbidden();
});

test('attendance qr token changes across time windows', function () {
    Carbon::setTestNow('2026-06-26 12:00:00');

    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'attendance_required' => true,
        'start_datetime' => now()->addDay(),
        'end_datetime' => now()->addDay()->addHours(3),
    ]);

    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $service = app(AttendanceQrService::class);
    $firstToken = $service->generate($registration)['token'];

    Carbon::setTestNow('2026-06-26 12:00:21');

    $secondToken = $service->generate($registration)['token'];

    expect($firstToken)->not->toBe($secondToken);

    Carbon::setTestNow();
});

test('attendance qr token validates within the current window only', function () {
    Carbon::setTestNow('2026-06-26 12:00:05');

    $student = Student::factory()->create();
    $event = Event::factory()->published()->create(['attendance_required' => true]);
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $service = app(AttendanceQrService::class);
    $token = $service->generate($registration)['token'];

    expect($service->validate($token))->not->toBeNull();

    Carbon::setTestNow('2026-06-26 12:00:25');

    expect($service->validate($token))->toBeNull();

    Carbon::setTestNow();
});

test('organization cannot access student attendance qr endpoint', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['attendance_required' => true]);

    $this->actingAs($organization, 'organization')
        ->getJson(route('student.events.attendance-qr', $event))
        ->assertForbidden();
});
