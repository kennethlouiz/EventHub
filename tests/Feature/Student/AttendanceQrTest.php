<?php

use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Services\AttendanceQrService;
use Illuminate\Support\Carbon;

test('registered student can fetch attendance qr when a session is open', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'attendance_required' => true,
        'start_datetime' => now()->addDay(),
        'end_datetime' => now()->addDay()->addHours(3),
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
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
            'session' => ['id', 'name', 'status'],
            'sessions',
        ])
        ->assertJson([
            'ok' => true,
            'window_seconds' => AttendanceQrService::WINDOW_SECONDS,
            'event_title' => $event->title,
            'student_name' => $student->name,
            'session' => [
                'id' => $session->id,
                'name' => 'Morning',
                'status' => AttendanceSession::STATUS_OPEN,
            ],
        ]);
});

test('student cannot fetch attendance qr without an open session', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'attendance_required' => true,
        'start_datetime' => now()->addDay(),
        'end_datetime' => now()->addDay()->addHours(3),
    ]);
    AttendanceSession::factory()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
        'status' => AttendanceSession::STATUS_SCHEDULED,
    ]);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->getJson(route('student.events.attendance-qr', $event))
        ->assertForbidden()
        ->assertJson([
            'ok' => false,
            'code' => 'no_open_session',
        ]);
});

test('student cannot fetch attendance qr without registration', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create(['attendance_required' => true]);
    AttendanceSession::factory()->open()->create(['event_id' => $event->id]);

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

test('student cannot fetch attendance qr after already checking in for the open session', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'attendance_required' => true,
        'start_datetime' => now()->addDay(),
        'end_datetime' => now()->addDay()->addHours(3),
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
        'name' => 'Noon',
    ]);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $student->id,
    ]);

    $this->actingAs($student, 'student')
        ->getJson(route('student.events.attendance-qr', $event))
        ->assertForbidden()
        ->assertJson([
            'ok' => false,
            'code' => 'already_checked_in',
        ]);
});

test('attendance qr token changes across time windows', function () {
    Carbon::setTestNow('2026-06-26 12:00:00');

    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'attendance_required' => true,
        'start_datetime' => now()->addDay(),
        'end_datetime' => now()->addDay()->addHours(3),
    ]);
    $session = AttendanceSession::factory()->open()->create(['event_id' => $event->id]);

    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $service = app(AttendanceQrService::class);
    $firstToken = $service->generate($registration, $session)['token'];

    Carbon::setTestNow('2026-06-26 12:00:21');

    $secondToken = $service->generate($registration, $session)['token'];

    expect($firstToken)->not->toBe($secondToken);

    Carbon::setTestNow();
});

test('attendance qr token validates within the current window only', function () {
    Carbon::setTestNow('2026-06-26 12:00:05');

    $student = Student::factory()->create();
    $event = Event::factory()->published()->create(['attendance_required' => true]);
    $session = AttendanceSession::factory()->open()->create(['event_id' => $event->id]);
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $service = app(AttendanceQrService::class);
    $token = $service->generate($registration, $session)['token'];

    expect($service->validate($token))->not->toBeNull()
        ->and($service->validate($token)['attendance_session_id'])->toBe($session->id);

    Carbon::setTestNow('2026-06-26 12:00:25');

    expect($service->validate($token))->toBeNull();

    Carbon::setTestNow();
});

test('organization cannot access student attendance qr endpoint', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['attendance_required' => true]);
    AttendanceSession::factory()->open()->create(['event_id' => $event->id]);

    $this->actingAs($organization, 'organization')
        ->getJson(route('student.events.attendance-qr', $event))
        ->assertForbidden();
});
