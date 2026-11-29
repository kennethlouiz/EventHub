<?php

use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\EvaluationForm;
use App\Models\EvaluationResponse;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\Student;
use App\Notifications\CertificateIssuedNotification;
use Illuminate\Support\Facades\Notification;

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
    Notification::fake();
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

    $form = EvaluationForm::factory()->for($event)->create(['allows_evaluation_without_attendance' => true]);
    EvaluationResponse::factory()->for($form, 'form')->for($students[0])->create();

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

    expect($students[0]->certificates()->sole()->event_id)->toBe($event->id)
        ->and($students[1]->certificates()->exists())->toBeFalse();
    Notification::assertSentToTimes($students[0], CertificateIssuedNotification::class, 1);
    Notification::assertNotSentTo($students[1], CertificateIssuedNotification::class);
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

test('roster changes after the event ends preserve recorded attendance', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    [$event, $sport] = rosterAttendanceTournament($organization);
    [$previous, $replacement] = Student::factory()->count(2)->create();

    foreach ([$previous, $replacement] as $student) {
        EventRegistration::factory()->for($event)->for($student)->create(['status' => 'registered']);
    }

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sport]), [
            'name' => 'CCS Titans',
            'student_ids' => [$previous->id],
        ])->assertSessionHasNoErrors();

    $event->update(['status' => 'completed', 'start_datetime' => now()->subDays(2), 'end_datetime' => now()->subDay()]);
    $team = $sport->teams()->sole();

    $this->patch(route('organization.events.tournament.teams.update', [$event, $sport, $team]), [
        'name' => $team->name,
        'student_ids' => [$replacement->id],
    ])->assertSessionHasNoErrors();

    expect($team->memberships()->sole()->student_id)->toBe($replacement->id)
        ->and($event->attendances()->sole()->student_id)->toBe($previous->id);

    $this->delete(route('organization.events.tournament.teams.destroy', [$event, $sport, $team]))
        ->assertSessionHasNoErrors();

    $this->assertModelMissing($team);
    expect($event->attendances()->sole()->student_id)->toBe($previous->id);
});
