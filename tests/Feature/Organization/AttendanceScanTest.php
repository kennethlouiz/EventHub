<?php

use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Services\AttendanceQrService;

test('organization can scan a valid qr token for an open session', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
    ]);
    $student = Student::factory()->create([
        'department' => 'CCS',
        'year_level' => '3rd',
        'section' => 'B',
    ]);
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $token = app(AttendanceQrService::class)->generate($registration, $session)['token'];

    $this->actingAs($organization, 'organization')
        ->postJson(route('organization.attendance.scan'), [
            'token' => $token,
            'event_id' => $event->id,
        ])
        ->assertCreated()
        ->assertJson([
            'ok' => true,
            'already_checked_in' => false,
            'code' => 'checked_in',
            'attendance' => [
                'student' => [
                    'id' => $student->id,
                    'department' => 'CCS',
                    'year_level' => '3rd',
                    'section' => 'B',
                ],
            ],
        ]);

    $this->assertDatabaseHas('attendances', [
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $student->id,
        'method' => 'qr_code',
    ]);
});

test('duplicate scan returns already checked in without creating another row', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
    ]);
    $student = Student::factory()->create();
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $student->id,
        'method' => 'qr_code',
    ]);

    $token = app(AttendanceQrService::class)->generate($registration, $session)['token'];

    $this->actingAs($organization, 'organization')
        ->postJson(route('organization.attendance.scan'), [
            'token' => $token,
            'event_id' => $event->id,
        ])
        ->assertOk()
        ->assertJson([
            'ok' => true,
            'already_checked_in' => true,
            'code' => 'already_checked_in',
        ]);

    expect(Attendance::query()->where('attendance_session_id', $session->id)->where('student_id', $student->id)->count())
        ->toBe(1);
});

test('scan rejects invalid tokens', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    AttendanceSession::factory()->open()->create(['event_id' => $event->id]);

    $this->actingAs($organization, 'organization')
        ->postJson(route('organization.attendance.scan'), [
            'token' => 'not-a-valid-token',
            'event_id' => $event->id,
        ])
        ->assertUnprocessable()
        ->assertJson([
            'ok' => false,
            'code' => 'invalid_token',
        ]);
});

test('scan rejects tokens when the session is closed', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->closed()->create([
        'event_id' => $event->id,
    ]);
    $student = Student::factory()->create();
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $token = app(AttendanceQrService::class)->generate($registration, $session)['token'];

    $this->actingAs($organization, 'organization')
        ->postJson(route('organization.attendance.scan'), [
            'token' => $token,
            'event_id' => $event->id,
        ])
        ->assertUnprocessable()
        ->assertJson([
            'ok' => false,
            'code' => 'session_closed',
        ]);
});

test('scan accepts tokens longer than 255 characters', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'id' => 98765,
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'id' => 87654,
        'event_id' => $event->id,
    ]);
    $student = Student::factory()->create([
        'id' => 76543,
    ]);
    $registration = EventRegistration::factory()->create([
        'id' => 65432,
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $token = app(AttendanceQrService::class)->generate($registration, $session)['token'];

    // Ensure the token is longer than 255 characters
    expect(strlen($token))->toBeGreaterThan(255);

    $this->actingAs($organization, 'organization')
        ->postJson(route('organization.attendance.scan'), [
            'token' => $token,
            'event_id' => $event->id,
        ])
        ->assertCreated()
        ->assertJson([
            'ok' => true,
            'code' => 'checked_in',
        ]);
});

test('scanning within session timeframe records status as checked_in and scanning after end_time records status as late', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
        'start_time' => '07:00',
        'end_time' => '09:00',
    ]);

    $onTimeStudent = Student::factory()->create(['name' => 'Early Bird']);
    $onTimeRegistration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $onTimeStudent->id,
        'status' => 'registered',
    ]);

    $lateStudent = Student::factory()->create(['name' => 'Late Comer']);
    $lateRegistration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $lateStudent->id,
        'status' => 'registered',
    ]);

    $this->travelTo(now()->setTime(8, 30, 0));
    $onTimeToken = app(AttendanceQrService::class)->generate($onTimeRegistration, $session)['token'];

    $this->actingAs($organization, 'organization')
        ->postJson(route('organization.attendance.scan'), [
            'token' => $onTimeToken,
            'event_id' => $event->id,
        ])
        ->assertCreated()
        ->assertJsonPath('attendance.status', 'checked_in')
        ->assertJsonPath('attendance.status_label', 'Check-in');

    $this->assertDatabaseHas('attendances', [
        'attendance_session_id' => $session->id,
        'student_id' => $onTimeStudent->id,
        'status' => 'checked_in',
    ]);

    $this->travelTo(now()->setTime(9, 10, 0));
    $lateToken = app(AttendanceQrService::class)->generate($lateRegistration, $session)['token'];

    $this->actingAs($organization, 'organization')
        ->postJson(route('organization.attendance.scan'), [
            'token' => $lateToken,
            'event_id' => $event->id,
        ])
        ->assertCreated()
        ->assertJsonPath('attendance.status', 'late')
        ->assertJsonPath('attendance.status_label', 'Check-in, Late');

    $this->assertDatabaseHas('attendances', [
        'attendance_session_id' => $session->id,
        'student_id' => $lateStudent->id,
        'status' => 'late',
    ]);
});
