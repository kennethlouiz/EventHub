<?php

use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\Student;

function rosterAttendanceTournament(
    Organization $organization,
    bool $attendanceRequired = true,
): array {
    $event = Event::factory()->competition('sports')->create([
        'organization_id' => $organization->id,
        'attendance_required' => $attendanceRequired,
        'status' => 'published',
    ]);
    $sport = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Basketball (Men's)",
        'format' => 'team',
    ]);

    return [$event, $sport];
}

test('adding linked players records competition roster attendance', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    [$event, $sport] = rosterAttendanceTournament($organization);
    $students = Student::factory()->count(2)->create();

    foreach ($students as $student) {
        EventRegistration::factory()->create([
            'event_id' => $event->id,
            'student_id' => $student->id,
            'status' => 'registered',
        ]);
    }

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sport]), [
            'name' => 'CCS Titans',
            'student_ids' => $students->modelKeys(),
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $session = AttendanceSession::query()->where('event_id', $event->id)->sole();
    expect($session->name)->toBe(AttendanceSession::SYSTEM_COMPETITION_ROSTER)
        ->and($session->is_system)->toBeTrue()
        ->and($session->status)->toBe(AttendanceSession::STATUS_CLOSED)
        ->and(Attendance::query()
            ->where('attendance_session_id', $session->id)
            ->where('method', 'competition_roster')
            ->count())->toBe(2);
});

test('roster updates revoke automatic presence only when no real check in remains', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    [$event, $sport] = rosterAttendanceTournament($organization);
    $students = Student::factory()->count(3)->create();

    foreach ($students as $student) {
        EventRegistration::factory()->create([
            'event_id' => $event->id,
            'student_id' => $student->id,
            'status' => 'registered',
        ]);
    }

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sport]), [
            'name' => 'CCS Titans',
            'student_ids' => [$students[0]->id, $students[1]->id],
        ])
        ->assertRedirect();

    $team = $sport->teams()->sole();
    $qrSession = AttendanceSession::factory()->create([
        'event_id' => $event->id,
        'name' => 'Game day',
        'status' => AttendanceSession::STATUS_CLOSED,
    ]);
    Attendance::factory()->viaQrCode()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $qrSession->id,
        'student_id' => $students[0]->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sport, $team]), [
            'name' => 'CCS Titans',
            'student_ids' => [$students[2]->id],
        ])
        ->assertRedirect();

    expect(Attendance::query()
        ->where('event_id', $event->id)
        ->where('student_id', $students[0]->id)
        ->where('method', 'competition_roster')
        ->exists())->toBeTrue()
        ->and(Attendance::query()
            ->where('event_id', $event->id)
            ->where('student_id', $students[1]->id)
            ->exists())->toBeFalse()
        ->and(Attendance::query()
            ->where('event_id', $event->id)
            ->where('student_id', $students[2]->id)
            ->where('method', 'competition_roster')
            ->exists())->toBeTrue();
});

test('roster attendance is skipped when attendance is disabled', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    [$event, $sport] = rosterAttendanceTournament($organization, false);
    $student = Student::factory()->create();
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sport]), [
            'name' => 'CCS Titans',
            'student_ids' => [$student->id],
        ])
        ->assertRedirect();

    expect($event->attendanceSessions()->count())->toBe(0)
        ->and($event->attendances()->count())->toBe(0);
});
