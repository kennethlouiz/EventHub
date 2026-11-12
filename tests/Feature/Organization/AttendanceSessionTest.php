<?php

use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;

test('a future session cannot open or close another session or notify students', function (string $attemptAt) {
    $this->travelTo(Carbon::parse($attemptAt));
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id, 'attendance_required' => true,
        'start_datetime' => '2026-11-18 09:00:00', 'end_datetime' => '2026-11-19 02:00:00',
    ]);
    $morning = AttendanceSession::factory()->open()->create(['event_id' => $event->id, 'name' => 'Morning']);
    $evening = AttendanceSession::factory()->create([
        'event_id' => $event->id, 'name' => 'Evening', 'start_time' => '19:00', 'end_time' => '23:00',
    ]);
    EventRegistration::factory()->create(['event_id' => $event->id, 'status' => 'registered']);
    Notification::fake();
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.open', [$event, $evening]))
        ->assertRedirect()->assertSessionHas('toast_error', 'This attendance session has not started yet. It starts on November 18, 2026 at 7:00 PM.');
    expect($evening->fresh()->status)->toBe(AttendanceSession::STATUS_SCHEDULED)
        ->and($evening->fresh()->opened_at)->toBeNull()
        ->and($morning->fresh()->status)->toBe(AttendanceSession::STATUS_OPEN);
    Notification::assertNothingSent();
})->with(['2026-11-11 20:00:00', '2026-11-18 18:59:59']);

test('evening session can open at its exact start time', function () {
    $this->travelTo(Carbon::parse('2026-11-18 19:00:00'));
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id, 'attendance_required' => true,
        'start_datetime' => '2026-11-18 09:00:00', 'end_datetime' => '2026-11-19 02:00:00',
    ]);
    $session = AttendanceSession::factory()->create(['event_id' => $event->id, 'start_time' => '19:00', 'end_time' => '23:00']);
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.open', [$event, $session]))
        ->assertRedirect()->assertSessionHas('toast_success');
    expect($session->fresh()->isOpen())->toBeTrue();
});

test('future session resource explains the effective opening time', function () {
    $this->travelTo(Carbon::parse('2026-11-11 12:00:00'));
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id, 'attendance_required' => true,
        'start_datetime' => '2026-11-18 09:00:00', 'end_datetime' => '2026-11-19 02:00:00',
    ]);
    AttendanceSession::factory()->create(['event_id' => $event->id, 'start_time' => '19:00']);
    $this->actingAs($organization, 'organization')->get(route('organization.events.attendance', $event))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('sessions.0.has_started', false)
        ->where('sessions.0.scheduled_start_at', Carbon::parse('2026-11-18 19:00:00')->toIso8601String())
        ->where('sessions.0.opening_blocked_reason', fn ($message) => str_contains($message, 'November 18, 2026 at 7:00 PM'))
        );
});

test('organization can create attendance sessions for events with attendance required', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.store', $event), [
            'name' => 'Morning',
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $this->assertDatabaseHas('attendance_sessions', [
        'event_id' => $event->id,
        'name' => 'Morning',
        'status' => AttendanceSession::STATUS_SCHEDULED,
    ]);
});

test('organization cannot create attendance sessions when attendance is not required', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => false,
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.store', $event), [
            'name' => 'Morning',
        ])
        ->assertForbidden();
});

test('opening a session closes any previously open session on the same event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'start_datetime' => now()->startOfDay(),
        'end_datetime' => now()->addDays(2),
    ]);

    $morning = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
        'sort_order' => 1,
    ]);
    $noon = AttendanceSession::factory()->create([
        'event_id' => $event->id,
        'name' => 'Noon',
        'sort_order' => 2,
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.open', [$event, $noon]))
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($morning->fresh()->status)->toBe(AttendanceSession::STATUS_CLOSED)
        ->and($noon->fresh()->status)->toBe(AttendanceSession::STATUS_OPEN);
});

test('opening a session notifies active registrants', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'start_datetime' => now()->startOfDay(),
        'end_datetime' => now()->addDays(2),
    ]);
    $registered = Student::factory()->create();
    $waitlisted = Student::factory()->create();
    $cancelled = Student::factory()->create();

    foreach ([[$registered, 'registered'], [$waitlisted, 'waitlisted'], [$cancelled, 'cancelled']] as [$student, $status]) {
        $event->registrations()->create([
            'student_id' => $student->id,
            'status' => $status,
            'registered_at' => now(),
        ]);
    }

    $session = AttendanceSession::factory()->create(['event_id' => $event->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.open', [$event, $session]))
        ->assertRedirect();

    $this->assertDatabaseCount('notifications', 2);
    $this->assertDatabaseHas('notifications', [
        'notifiable_type' => Student::class,
        'notifiable_id' => $registered->id,
    ]);
    $this->assertDatabaseHas('notifications', [
        'notifiable_type' => Student::class,
        'notifiable_id' => $waitlisted->id,
    ]);
    $this->assertDatabaseMissing('notifications', [
        'notifiable_type' => Student::class,
        'notifiable_id' => $cancelled->id,
    ]);
});

test('organization can close an open attendance session', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
        'name' => 'Afternoon',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.close', [$event, $session]))
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($session->fresh()->status)->toBe(AttendanceSession::STATUS_CLOSED)
        ->and($session->fresh()->closed_at)->not->toBeNull();
});

test('organization cannot delete an open attendance session', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.attendance-sessions.destroy', [$event, $session]))
        ->assertRedirect()
        ->assertSessionHas('toast_error');

    $this->assertDatabaseHas('attendance_sessions', ['id' => $session->id]);
});

test('organization cannot modify the system competition roster session', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->create([
        'event_id' => $event->id,
        'name' => AttendanceSession::SYSTEM_COMPETITION_ROSTER,
        'status' => AttendanceSession::STATUS_CLOSED,
        'is_system' => true,
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.attendance-sessions.update', [$event, $session]), [
            'name' => 'Changed',
        ])
        ->assertForbidden();

    $this->post(route('organization.events.attendance-sessions.open', [$event, $session]))
        ->assertForbidden();

    $this->post(route('organization.events.attendance-sessions.close', [$event, $session]))
        ->assertForbidden();

    $this->delete(route('organization.events.attendance-sessions.destroy', [$event, $session]))
        ->assertForbidden();

    expect($session->fresh())
        ->name->toBe(AttendanceSession::SYSTEM_COMPETITION_ROSTER)
        ->status->toBe(AttendanceSession::STATUS_CLOSED);
});

test('attendance page lists events that require attendance', function () {
    $organization = Organization::factory()->create();
    $withAttendance = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'title' => 'Attendance Event',
    ]);
    Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => false,
        'title' => 'No Attendance Event',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.attendance', ['event' => $withAttendance->id]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/attendance')
            ->has('events', 1)
            ->where('selectedEventId', $withAttendance->id)
        );
});

test('attendance hub renders event cards grid first when no event is selected', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'title' => 'Sample Hub Event',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.attendance'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/attendance')
            ->where('selectedEventId', null)
            ->where('selectedEvent', null)
            ->has('events', 1)
            ->where('events.0.id', $event->id)
            ->where('events.0.title', 'Sample Hub Event')
            ->where('events.0.has_concluded', false)
            ->has('events.0.sessions_count')
            ->has('events.0.registered_count')
            ->has('events.0.attendances_count')
        );
});

test('attendance page lists session attendees sorted by department year and section', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
    ]);

    $later = Student::factory()->create([
        'name' => 'Zed Student',
        'department' => 'CAS',
        'year_level' => '2nd',
        'section' => 'B',
    ]);
    $earlier = Student::factory()->create([
        'name' => 'Ann Student',
        'department' => 'CAS',
        'year_level' => '1st',
        'section' => 'A',
    ]);
    $otherDept = Student::factory()->create([
        'name' => 'Bob Student',
        'department' => 'CCS',
        'year_level' => '1st',
        'section' => 'A',
    ]);

    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $later->id,
        'checked_in_at' => now()->subMinutes(5),
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $otherDept->id,
        'checked_in_at' => now()->subMinutes(3),
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $earlier->id,
        'checked_in_at' => now()->subMinutes(1),
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.attendance', [
            'event' => $event->id,
            'session' => $session->id,
        ]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/attendance')
            ->where('selectedSessionId', $session->id)
            ->has('sessionAttendances', 3)
            ->where('sessionAttendances.0.student.name', 'Ann Student')
            ->where('sessionAttendances.0.student.department', 'CAS')
            ->where('sessionAttendances.0.student.year_level', '1st')
            ->where('sessionAttendances.0.student.section', 'A')
            ->where('sessionAttendances.1.student.name', 'Zed Student')
            ->where('sessionAttendances.2.student.name', 'Bob Student')
            ->where('sessionAttendances.2.student.department', 'CCS')
            ->has('sessionAttendances.0.checked_in_at')
        );
});

test('event workspace attendance page stays nested under the event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'title' => 'Workspace Attendance Event',
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
    ]);
    $student = Student::factory()->create([
        'name' => 'Ann Student',
        'department' => 'CAS',
        'year_level' => '1st',
        'section' => 'A',
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $student->id,
        'checked_in_at' => now()->subMinutes(1),
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.attendance', [
            'event' => $event,
            'session' => $session->id,
        ]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/attendance')
            ->where('event.data.id', $event->id)
            ->where('event.data.title', 'Workspace Attendance Event')
            ->where('selectedSessionId', $session->id)
            ->has('sessionAttendances', 1)
            ->where('sessionAttendances.0.student.name', 'Ann Student')
        );
});

test('event workspace attendance page is forbidden when attendance is not required', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => false,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.attendance', $event))
        ->assertForbidden();
});

test('organization can download attendance records as CSV', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'title' => 'Export Event Test',
    ]);
    $session = AttendanceSession::factory()->create([
        'event_id' => $event->id,
        'name' => 'Morning Window',
    ]);
    $student = Student::factory()->create([
        'name' => 'Carla Diaz',
        'student_number' => '2026-00123',
        'department' => 'CCS',
        'course' => 'BSIT',
        'year_level' => '3rd',
        'section' => 'A',
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $student->id,
        'checked_in_at' => now(),
    ]);

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.attendance.export', [
            'event' => $event->id,
            'session' => $session->id,
        ]));

    $response->assertOk();
    $content = $response->streamedContent();
    expect($content)
        ->toContain('Event,Session,"Student Name"')
        ->toContain('Course')
        ->toContain('Signature')
        ->toContain('Export Event Test')
        ->toContain('Morning Window')
        ->toContain('Carla Diaz')
        ->toContain('2026-00123')
        ->toContain('CCS')
        ->toContain('BSIT');
});

test('organization can filter attendance export by department course year and section', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'title' => 'Filtered Attendance Export',
    ]);
    $session = AttendanceSession::factory()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
    ]);

    $matchingStudent = Student::factory()->create([
        'name' => 'Kenneth Bermido',
        'student_number' => '221001164',
        'department' => 'College of Computer Studies (CCS)',
        'course' => 'Bachelor of Science in Information Technology',
        'year_level' => '4th',
        'section' => 'E',
    ]);
    $otherSectionStudent = Student::factory()->create([
        'name' => 'Other Section Student',
        'student_number' => '221009999',
        'department' => 'College of Computer Studies (CCS)',
        'course' => 'Bachelor of Science in Information Technology',
        'year_level' => '4th',
        'section' => 'A',
    ]);
    $otherDeptStudent = Student::factory()->create([
        'name' => 'CEA Student',
        'student_number' => '221008888',
        'department' => 'CEA',
        'course' => 'BSCE',
        'year_level' => '4th',
        'section' => 'E',
    ]);

    foreach ([$matchingStudent, $otherSectionStudent, $otherDeptStudent] as $student) {
        Attendance::factory()->create([
            'event_id' => $event->id,
            'attendance_session_id' => $session->id,
            'student_id' => $student->id,
            'checked_in_at' => now(),
        ]);
    }

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.attendance.export', [
            'event' => $event->id,
            'session' => $session->id,
            'department' => 'CCS',
            'course' => 'BSIT',
            'year_level' => '4th',
            'section' => 'E',
            'include_signature' => '1',
        ]));

    $response->assertOk();
    $content = $response->streamedContent();
    expect($content)
        ->toContain('Kenneth Bermido')
        ->toContain('221001164')
        ->toContain('Signature')
        ->not->toContain('Other Section Student')
        ->not->toContain('CEA Student');
});

test('organization can download attendance records as PDF with signature column', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'title' => 'PDF Attendance Event',
    ]);
    $session = AttendanceSession::factory()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
    ]);
    $student = Student::factory()->create([
        'name' => 'Mechelle Villamero',
        'student_number' => '221007977',
        'department' => 'CCS',
        'course' => 'BSIT',
        'year_level' => '4th',
        'section' => 'E',
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $student->id,
        'checked_in_at' => now(),
    ]);

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.attendance.export', [
            'event' => $event->id,
            'session' => $session->id,
            'format' => 'pdf',
            'department' => 'CCS',
            'course' => 'BSIT',
            'year_level' => '4th',
            'section' => 'E',
            'include_signature' => '1',
        ]));

    $response->assertOk();
    expect($response->headers->get('content-type'))->toContain('application/pdf');
});

test('organization can configure session timeframe and updating end_time recalculates late status', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'start_datetime' => now()->startOfDay(),
        'end_datetime' => now()->addDays(2),
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.store', $event), [
            'name' => 'Morning',
            'start_time' => '07:00',
            'end_time' => '09:00',
        ])
        ->assertRedirect();

    $session = AttendanceSession::query()
        ->where('event_id', $event->id)
        ->where('name', 'Morning')
        ->firstOrFail();

    expect($session->normalizedStartTime())->toBe('07:00')
        ->and($session->normalizedEndTime())->toBe('09:00')
        ->and($session->formattedTimeframe())->toBe('7:00 AM – 9:00 AM');

    $student = Student::factory()->create(['name' => 'Zed Student']);
    $attendance = Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $student->id,
        'status' => Attendance::STATUS_CHECKED_IN,
        'checked_in_at' => now()->setTime(8, 45, 0),
    ]);

    // Tighten the session end_time to 08:30 so the 08:45 check-in becomes late
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.attendance-sessions.update', [$event, $session]), [
            'name' => 'Morning',
            'start_time' => '07:00',
            'end_time' => '08:30',
        ])
        ->assertRedirect();

    expect($attendance->fresh()->status)->toBe(Attendance::STATUS_LATE);
});

test('organization can sort and filter attendance export by late status and alphabetical order', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
        'start_time' => '07:00',
        'end_time' => '09:00',
    ]);

    $studentZ = Student::factory()->create([
        'name' => 'Zara Bautista',
        'department' => 'CCS',
    ]);
    $studentA = Student::factory()->create([
        'name' => 'Aaron Abad',
        'department' => 'CEA',
    ]);

    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $studentZ->id,
        'status' => Attendance::STATUS_CHECKED_IN,
        'checked_in_at' => now()->setTime(8, 0, 0),
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $studentA->id,
        'status' => Attendance::STATUS_LATE,
        'checked_in_at' => now()->setTime(9, 15, 0),
    ]);

    $sortedResponse = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.attendance.export', [
            'event' => $event->id,
            'session' => $session->id,
            'sort' => 'name_asc',
        ]));

    $sortedContent = $sortedResponse->streamedContent();
    expect(strpos($sortedContent, 'Aaron Abad'))->toBeLessThan(strpos($sortedContent, 'Zara Bautista'));

    $lateOnlyResponse = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.attendance.export', [
            'event' => $event->id,
            'session' => $session->id,
            'attendance_status' => 'late',
        ]));

    $lateContent = $lateOnlyResponse->streamedContent();
    expect($lateContent)
        ->toContain('Aaron Abad')
        ->toContain('Check-in, Late')
        ->not->toContain('Zara Bautista');
});
