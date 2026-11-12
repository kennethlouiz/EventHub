<?php

use App\Http\Resources\AttendanceSessionResource;
use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Services\AttendanceQrService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->travelTo(Carbon::parse('2026-11-18 09:00:00', 'Asia/Manila'));
    $this->organization = Organization::factory()->create();
    $this->event = Event::factory()->published()->create([
        'organization_id' => $this->organization->id,
        'attendance_required' => true,
        'start_datetime' => '2026-11-18 08:00:00',
        'end_datetime' => '2026-11-19 17:00:00',
    ]);
    $this->registration = EventRegistration::factory()->create(['event_id' => $this->event->id, 'status' => 'registered']);
});

test('one student can attend four independently dated sessions with repeated names', function () {
    $this->actingAs($this->organization, 'organization');
    $ids = [];
    foreach ([
        ['2026-11-18', 'Morning', '08:00', '10:00', '09:00', Attendance::STATUS_CHECKED_IN],
        ['2026-11-18', 'Afternoon', '13:00', '15:00', '14:00', Attendance::STATUS_CHECKED_IN],
        ['2026-11-19', 'Morning', '08:00', '10:00', '09:00', Attendance::STATUS_CHECKED_IN],
        ['2026-11-19', 'Afternoon', '13:00', '15:00', '15:01', Attendance::STATUS_LATE],
    ] as [$date, $name, $start, $end, $scanTime, $status]) {
        $this->post(route('organization.events.attendance-sessions.store', $this->event), [
            'name' => $name, 'session_date' => $date, 'start_time' => $start, 'end_time' => $end,
        ])->assertRedirect()->assertSessionHasNoErrors();
        $session = AttendanceSession::query()->latest('id')->firstOrFail();
        $this->travelTo(Carbon::parse($date.' '.$scanTime));
        $this->post(route('organization.events.attendance-sessions.open', [$this->event, $session]))
            ->assertRedirect()->assertSessionHas('toast_success');
        $token = app(AttendanceQrService::class)->generate($this->registration, $session)['token'];
        $payload = ['event_id' => $this->event->id, 'token' => $token];
        $this->postJson(route('organization.attendance.scan'), $payload)
            ->assertCreated()->assertJsonPath('attendance.status', $status)->assertJsonPath('already_checked_in', false);
        $this->postJson(route('organization.attendance.scan'), $payload)
            ->assertOk()->assertJsonPath('already_checked_in', true);
        $ids[] = $session->id;
    }

    expect(Attendance::query()->where('student_id', $this->registration->student_id)->pluck('attendance_session_id')->all())->toBe($ids);
    $this->assertDatabaseCount('attendances', 4);
});

test('session dates must fall within the event local dates on create and update', function (string $date) {
    $session = AttendanceSession::factory()->create(['event_id' => $this->event->id, 'session_date' => '2026-11-18']);
    $this->actingAs($this->organization, 'organization');
    $payload = ['name' => 'Morning', 'session_date' => $date];
    $this->post(route('organization.events.attendance-sessions.store', $this->event), $payload)
        ->assertRedirect()->assertSessionHasErrors('session_date');
    $this->patch(route('organization.events.attendance-sessions.update', [$this->event, $session]), $payload)
        ->assertRedirect()->assertSessionHasErrors('session_date');
    expect($session->fresh()->session_date->format('Y-m-d'))->toBe('2026-11-18');
    $this->assertDatabaseCount('attendance_sessions', 1);
})->with(['2026-11-17', '2026-11-20', '2026-02-30', '19/11/2026', '']);

test('an unused scheduled session can move to day two and reload with its date', function () {
    $session = AttendanceSession::factory()->create(['event_id' => $this->event->id, 'start_time' => '08:00', 'end_time' => '10:00']);
    $this->actingAs($this->organization, 'organization')
        ->patch(route('organization.events.attendance-sessions.update', [$this->event, $session]), ['name' => 'Morning', 'session_date' => '2026-11-19'])
        ->assertRedirect()->assertSessionHasNoErrors();
    $this->get(route('organization.events.attendance', $this->event))->assertOk()->assertInertia(fn ($page) => $page
        ->where('sessions.0.id', $session->id)
        ->where('sessions.0.session_date', '2026-11-19')
        ->where('sessions.0.scheduled_start_at', Carbon::parse('2026-11-19 08:00:00')->toIso8601String())
        ->where('sessions.0.is_available', false)
        ->where('sessions.0.schedule_label', fn ($label) => str_contains($label, 'Nov 19, 2026'))
    );
});

test('date changes cannot move existing attendance or an open session to another day', function (bool $hasAttendance) {
    $session = AttendanceSession::factory()->create([
        'event_id' => $this->event->id, 'session_date' => '2026-11-18',
        'status' => $hasAttendance ? AttendanceSession::STATUS_CLOSED : AttendanceSession::STATUS_OPEN,
    ]);
    $attendance = $hasAttendance ? Attendance::factory()->create([
        'event_id' => $this->event->id, 'attendance_session_id' => $session->id, 'student_id' => $this->registration->student_id,
        'checked_in_at' => now(), 'status' => Attendance::STATUS_CHECKED_IN,
    ]) : null;
    $this->actingAs($this->organization, 'organization')
        ->patch(route('organization.events.attendance-sessions.update', [$this->event, $session]), ['name' => 'Moved', 'session_date' => '2026-11-19'])
        ->assertRedirect()->assertSessionHasErrors('session_date');
    expect($session->fresh()->session_date->format('Y-m-d'))->toBe('2026-11-18');
    if ($attendance !== null) {
        expect($attendance->fresh()->attendance_session_id)->toBe($session->id)
            ->and($attendance->fresh()->status)->toBe(Attendance::STATUS_CHECKED_IN);
    }
})->with([true, false]);

test('wrong day opening cannot close the current session or send notifications', function (string $sessionDate) {
    $this->travelTo(Carbon::parse('2026-11-19 09:00:00'));
    $current = AttendanceSession::factory()->open()->create(['event_id' => $this->event->id, 'session_date' => '2026-11-19']);
    $other = AttendanceSession::factory()->create(['event_id' => $this->event->id, 'session_date' => $sessionDate, 'start_time' => '13:00']);
    Notification::fake();
    $this->actingAs($this->organization, 'organization')
        ->post(route('organization.events.attendance-sessions.open', [$this->event, $other]))
        ->assertRedirect()->assertSessionHas('toast_error');
    expect($current->fresh()->isOpen())->toBeTrue()->and($other->fresh()->status)->toBe(AttendanceSession::STATUS_SCHEDULED);
    Notification::assertNothingSent();
})->with(['2026-11-18', '2026-11-19']);

test('an overnight stale open session cannot issue student qr or accept scans', function () {
    $this->travelTo(Carbon::parse('2026-11-19 09:00:00'));
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $this->event->id, 'session_date' => '2026-11-18', 'start_time' => '08:00', 'end_time' => '10:00',
    ]);
    $this->actingAs($this->registration->student, 'student')->getJson(route('student.events.attendance-qr', $this->event))
        ->assertForbidden()->assertJsonPath('code', 'session_wrong_date')->assertJsonMissingPath('token')
        ->assertJsonPath('session.is_available', false);
    $token = app(AttendanceQrService::class)->generate($this->registration, $session)['token'];
    $this->actingAs($this->organization, 'organization')->postJson(route('organization.attendance.scan'), ['event_id' => $this->event->id, 'token' => $token])
        ->assertUnprocessable()->assertJsonPath('code', 'session_wrong_date');
    $this->assertDatabaseCount('attendances', 0);
});

test('day two qr and per session summaries distinguish late and missing attendance', function () {
    $this->travelTo(Carbon::parse('2026-11-19 09:00:00'));
    $dayOne = AttendanceSession::factory()->closed()->create(['event_id' => $this->event->id, 'name' => 'Morning', 'session_date' => '2026-11-18']);
    $dayTwo = AttendanceSession::factory()->open()->create(['event_id' => $this->event->id, 'name' => 'Morning', 'session_date' => '2026-11-19', 'start_time' => '08:00', 'end_time' => '10:00']);
    Attendance::factory()->create([
        'event_id' => $this->event->id, 'attendance_session_id' => $dayOne->id, 'student_id' => $this->registration->student_id,
        'checked_in_at' => Carbon::parse('2026-11-18 10:01:00'), 'status' => Attendance::STATUS_LATE,
    ]);
    AttendanceSession::factory()->closed()->create(['event_id' => $this->event->id, 'is_system' => true]);
    $this->actingAs($this->registration->student, 'student')->getJson(route('student.events.attendance-qr', $this->event))
        ->assertOk()->assertJsonPath('session.id', $dayTwo->id)->assertJsonStructure(['token'])
        ->assertJsonCount(2, 'sessions')
        ->assertJsonPath('sessions.0.session_date', '2026-11-18')->assertJsonPath('sessions.0.has_checked_in', true)
        ->assertJsonPath('sessions.0.attendance_status', 'late')
        ->assertJsonPath('sessions.1.session_date', '2026-11-19')->assertJsonPath('sessions.1.has_checked_in', false)
        ->assertJsonPath('sessions.1.attendance_status', null);
});

test('day two cutoff uses its own date including the entire cutoff minute', function (string $moment, string $status) {
    $session = AttendanceSession::factory()->create(['event_id' => $this->event->id, 'session_date' => '2026-11-19', 'start_time' => '08:00', 'end_time' => '10:00']);
    expect($session->determineAttendanceStatus(Carbon::parse($moment)))->toBe($status);
})->with([
    ['2026-11-19 09:00:00', Attendance::STATUS_CHECKED_IN],
    ['2026-11-19 10:00:59', Attendance::STATUS_CHECKED_IN],
    ['2026-11-19 10:01:00', Attendance::STATUS_LATE],
]);

test('session date checks use Manila days rather than UTC dates', function () {
    $session = AttendanceSession::factory()->create(['event_id' => $this->event->id, 'session_date' => '2026-11-19']);
    expect($session->availabilityError(CarbonImmutable::parse('2026-11-18T16:05:00Z')))->toBeNull()
        ->and($session->scheduledStartAt()->format('Y-m-d H:i'))->toBe('2026-11-19 00:00');
});

test('legacy sessions retain the start date fallback without changing recorded attendance', function () {
    $session = AttendanceSession::factory()->closed()->create(['event_id' => $this->event->id]);
    $attendance = Attendance::factory()->create(['event_id' => $this->event->id, 'attendance_session_id' => $session->id, 'status' => Attendance::STATUS_LATE]);
    $resource = (new AttendanceSessionResource($session))->resolve();
    expect($resource['session_date'])->toBe('2026-11-18')->and($session->fresh()->session_date)->toBeNull()
        ->and($attendance->fresh()->status)->toBe(Attendance::STATUS_LATE);
});

test('rescheduled events block sessions whose explicit date is outside the new event dates', function () {
    $session = AttendanceSession::factory()->create(['event_id' => $this->event->id, 'session_date' => '2026-11-18']);
    $this->event->update(['start_datetime' => '2026-11-20 08:00:00', 'end_datetime' => '2026-11-21 17:00:00']);
    $this->actingAs($this->organization, 'organization')->post(route('organization.events.attendance-sessions.open', [$this->event, $session]))
        ->assertRedirect()->assertSessionHas('toast_error', 'This session date is outside the event schedule. Update its date before opening attendance.');
    expect($session->fresh()->status)->toBe(AttendanceSession::STATUS_SCHEDULED);
});

test('exports and attendance notifications identify a repeated session name by date', function () {
    $this->travelTo(Carbon::parse('2026-11-19 09:00:00'));
    $session = AttendanceSession::factory()->create(['event_id' => $this->event->id, 'name' => 'Morning', 'session_date' => '2026-11-19']);
    $this->actingAs($this->organization, 'organization')->post(route('organization.events.attendance-sessions.open', [$this->event, $session]))->assertRedirect();
    expect($this->registration->student->notifications()->firstOrFail()->data['body'])->toContain('Morning (Nov 19, 2026)');
    Attendance::factory()->create(['event_id' => $this->event->id, 'attendance_session_id' => $session->id, 'student_id' => $this->registration->student_id]);
    $response = $this->get(route('organization.events.attendance.export', $this->event))->assertOk();
    expect($response->streamedContent())->toContain('Morning (Nov 19, 2026)');
});

test('foreign organizations cannot assign dates to another organizations sessions', function () {
    $session = AttendanceSession::factory()->create(['event_id' => $this->event->id, 'session_date' => '2026-11-18']);
    $this->actingAs(Organization::factory()->create(), 'organization')
        ->patch(route('organization.events.attendance-sessions.update', [$this->event, $session]), ['name' => 'Morning', 'session_date' => '2026-11-19'])
        ->assertForbidden();
    expect($session->fresh()->session_date->format('Y-m-d'))->toBe('2026-11-18');
});

test('dated sessions are listed by date even when day two was created first', function () {
    $dayTwo = AttendanceSession::factory()->create(['event_id' => $this->event->id, 'session_date' => '2026-11-19', 'sort_order' => 1]);
    $dayOne = AttendanceSession::factory()->create(['event_id' => $this->event->id, 'session_date' => '2026-11-18', 'sort_order' => 2]);
    $this->actingAs($this->organization, 'organization')->get(route('organization.events.attendance', $this->event))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('sessions.0.id', $dayOne->id)->where('sessions.1.id', $dayTwo->id)
        );
});

test('a future day two open session cannot issue a student qr', function () {
    AttendanceSession::factory()->open()->create(['event_id' => $this->event->id, 'session_date' => '2026-11-19', 'start_time' => '08:00']);
    $this->actingAs($this->registration->student, 'student')->getJson(route('student.events.attendance-qr', $this->event))
        ->assertForbidden()->assertJsonPath('code', 'session_not_started')->assertJsonMissingPath('token');
});

test('wrong day rejection takes precedence over a previous checkin', function () {
    $this->travelTo(Carbon::parse('2026-11-19 09:00:00'));
    $session = AttendanceSession::factory()->open()->create(['event_id' => $this->event->id, 'session_date' => '2026-11-18']);
    Attendance::factory()->create(['event_id' => $this->event->id, 'attendance_session_id' => $session->id, 'student_id' => $this->registration->student_id]);
    $token = app(AttendanceQrService::class)->generate($this->registration, $session)['token'];
    $this->actingAs($this->organization, 'organization')->postJson(route('organization.attendance.scan'), ['event_id' => $this->event->id, 'token' => $token])
        ->assertUnprocessable()->assertJsonPath('code', 'session_wrong_date');
    $this->assertDatabaseCount('attendances', 1);
});

test('student event pages include individual session statuses before the qr refresh', function () {
    $dayOne = AttendanceSession::factory()->closed()->create(['event_id' => $this->event->id, 'session_date' => '2026-11-18']);
    $dayTwo = AttendanceSession::factory()->create(['event_id' => $this->event->id, 'session_date' => '2026-11-19']);
    Attendance::factory()->create([
        'event_id' => $this->event->id, 'attendance_session_id' => $dayOne->id,
        'student_id' => $this->registration->student_id, 'status' => Attendance::STATUS_LATE,
    ]);
    Attendance::factory()->create(['event_id' => $this->event->id, 'attendance_session_id' => $dayTwo->id]);
    $this->actingAs($this->registration->student, 'student')->get(route('student.events.show', $this->event))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('event.data.attendance_sessions.0.attendance_status', 'late')
        ->where('event.data.attendance_sessions.0.has_checked_in', true)
        ->where('event.data.attendance_sessions.1.attendance_status', null)
        ->where('event.data.attendance_sessions.1.has_checked_in', false)
        );
    $this->get(route('student.my-events'))->assertOk()->assertInertia(fn ($page) => $page
        ->where('events.data.0.attendance_sessions.0.attendance_status', 'late')
        ->where('events.data.0.attendance_sessions.1.attendance_status', null)
    );
});
