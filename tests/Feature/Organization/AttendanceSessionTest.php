<?php

use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\Organization;
use App\Models\Student;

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
        ->toContain('Export Event Test')
        ->toContain('Morning Window')
        ->toContain('Carla Diaz')
        ->toContain('2026-00123')
        ->toContain('CCS');
});
