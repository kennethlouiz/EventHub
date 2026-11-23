<?php

use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\EvaluationForm;
use App\Models\EvaluationQuestion;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Notifications\CertificateIssuedNotification;
use App\Services\AttendanceQrService;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;

test('evening scans respect the event date and session start before assigning attendance status', function (string $scanTime, ?string $expectedStatus, string $errorCode = 'session_not_started') {
    $this->travelTo(Carbon::parse($scanTime));
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'start_datetime' => '2026-11-18 09:00:00',
        'end_datetime' => '2026-11-19 02:00:00',
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id, 'name' => 'Evening', 'start_time' => '19:00', 'end_time' => '23:00',
    ]);
    $registration = EventRegistration::factory()->create(['event_id' => $event->id, 'status' => 'registered']);
    $token = app(AttendanceQrService::class)->generate($registration, $session)['token'];
    $response = $this->actingAs($organization, 'organization')->postJson(route('organization.attendance.scan'), [
        'event_id' => $event->id, 'token' => $token,
    ]);
    if ($expectedStatus === null) {
        $response->assertUnprocessable()->assertJsonPath('code', $errorCode);
        $this->assertDatabaseCount('attendances', 0);
    } else {
        $response->assertCreated()->assertJsonPath('attendance.status', $expectedStatus);
        $this->assertDatabaseCount('attendances', 1);
        $this->assertDatabaseHas('attendances', [
            'attendance_session_id' => $session->id,
            'student_id' => $registration->student_id,
            'checked_in_at' => $scanTime,
            'status' => $expectedStatus,
        ]);
    }
})->with([
    ['2026-11-11 20:00:00', null],
    ['2026-11-17 23:30:00', null],
    ['2026-11-18 18:59:59', null],
    ['2026-11-18 19:00:00', Attendance::STATUS_CHECKED_IN],
    ['2026-11-18 20:00:00', Attendance::STATUS_CHECKED_IN],
    ['2026-11-18 23:00:59', Attendance::STATUS_CHECKED_IN],
    ['2026-11-18 23:01:00', Attendance::STATUS_LATE],
    ['2026-11-19 00:30:00', null, 'session_wrong_date'],
]);

test('a session cannot accept scans before the event start even when its start time is earlier', function () {
    $this->travelTo(Carbon::parse('2026-11-18 19:30:00'));
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id, 'attendance_required' => true,
        'start_datetime' => '2026-11-18 20:00:00', 'end_datetime' => '2026-11-19 02:00:00',
    ]);
    $session = AttendanceSession::factory()->open()->create(['event_id' => $event->id, 'start_time' => '19:00']);
    $registration = EventRegistration::factory()->create(['event_id' => $event->id]);
    $this->actingAs($organization, 'organization')->postJson(route('organization.attendance.scan'), [
        'event_id' => $event->id, 'token' => app(AttendanceQrService::class)->generate($registration, $session)['token'],
    ])->assertUnprocessable()->assertJsonPath('code', 'session_not_started');
    $this->assertDatabaseCount('attendances', 0);
});

test('sessions without a start time use the event start and compare instants across timezones', function () {
    $event = Event::factory()->published()->create([
        'start_datetime' => '2026-11-18 19:00:00', 'end_datetime' => '2026-11-19 02:00:00',
    ]);
    $session = AttendanceSession::factory()->create(['event_id' => $event->id]);
    $start = Carbon::parse('2026-11-18 19:00:00', config('app.timezone'));
    expect($session->hasStarted($start->copy()->subSecond()->utc()))->toBeFalse()
        ->and($session->hasStarted($start->copy()->utc()))->toBeTrue();
});

test('organization can scan a valid qr token for an open session', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'start_datetime' => now()->startOfDay(),
        'end_datetime' => now()->addDays(2),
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
        'start_datetime' => now()->startOfDay(),
        'end_datetime' => now()->addDays(2),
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

test('qr check-in issues a participation certificate after an earlier evaluation', function () {
    Notification::fake();
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->for($organization)->create([
        'attendance_required' => true,
        'start_datetime' => now()->subHour(),
        'end_datetime' => now()->addHours(2),
    ]);
    $session = AttendanceSession::factory()->open()->for($event)->create();
    $student = Student::factory()->create();
    $registration = EventRegistration::factory()->for($event)->for($student)->create(['status' => 'registered']);
    $form = EvaluationForm::factory()->for($event)->create(['allows_evaluation_without_attendance' => true]);
    $rating = EvaluationQuestion::factory()->rating()->for($form, 'form')->create();

    $this->actingAs($student, 'student')
        ->post(route('student.events.evaluations.store', $event), ['answers' => [$rating->id => 4]])
        ->assertRedirect(route('student.evaluations'));

    expect($student->certificates()->exists())->toBeFalse();
    Notification::assertNotSentTo($student, CertificateIssuedNotification::class);

    $form->update(['is_active' => false, 'allows_evaluation_without_attendance' => false]);
    $scan = [
        'token' => app(AttendanceQrService::class)->generate($registration, $session)['token'],
        'event_id' => $event->id,
    ];

    $this->actingAs($organization, 'organization')
        ->postJson(route('organization.attendance.scan'), $scan)
        ->assertCreated();
    $this->postJson(route('organization.attendance.scan'), $scan)->assertOk();

    expect($student->certificates()->sole()->event_id)->toBe($event->id);
    Notification::assertSentToTimes($student, CertificateIssuedNotification::class, 1);
});

test('scan rejects invalid tokens', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'start_datetime' => now()->startOfDay(),
        'end_datetime' => now()->addDays(2),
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
        'start_datetime' => now()->startOfDay(),
        'end_datetime' => now()->addDays(2),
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
        'start_datetime' => now()->startOfDay(),
        'end_datetime' => now()->addDays(2),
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
        'start_datetime' => now()->startOfDay(),
        'end_datetime' => now()->addDays(2),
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
