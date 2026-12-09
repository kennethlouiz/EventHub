<?php

use App\Models\AttendanceSession;
use App\Models\Certificate;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\Student;
use App\Notifications\AttendanceClosedNotification;
use App\Notifications\AttendanceOpenedNotification;
use App\Notifications\CertificateIssuedNotification;
use App\Notifications\EvaluationOpenedNotification;
use App\Notifications\EventRescheduledNotification;
use App\Notifications\EventStartedNotification;
use App\Notifications\OfficerDutyNotification;
use App\Notifications\PaymentUpdatedNotification;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

/**
 * Assert the notification was sent to the student over both the in-app and email channels.
 *
 * @param  class-string  $notification
 */
function assertSentByMailAndDatabase(Student $student, string $notification): void
{
    Notification::assertSentTo(
        $student,
        $notification,
        fn ($sent, array $channels) => in_array('mail', $channels, true) && in_array('database', $channels, true),
    );
}

function registerStudentFor(Event $event, string $status = 'registered'): Student
{
    $student = Student::factory()->create();

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => $status,
    ]);

    return $student;
}

test('opening an attendance session emails active registrants', function () {
    Notification::fake();

    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'start_datetime' => now()->startOfDay(),
        'end_datetime' => now()->endOfDay(),
    ]);
    $registered = registerStudentFor($event);
    $cancelled = registerStudentFor($event, 'cancelled');
    $session = AttendanceSession::factory()->create(['event_id' => $event->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.open', [$event, $session]))
        ->assertRedirect();

    assertSentByMailAndDatabase($registered, AttendanceOpenedNotification::class);
    Notification::assertNotSentTo($cancelled, AttendanceOpenedNotification::class);
});

test('closing an attendance session emails active registrants', function () {
    Notification::fake();

    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $registered = registerStudentFor($event);
    $cancelled = registerStudentFor($event, 'cancelled');
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
        'name' => 'Afternoon',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.close', [$event, $session]))
        ->assertRedirect();

    assertSentByMailAndDatabase($registered, AttendanceClosedNotification::class);
    Notification::assertNotSentTo($cancelled, AttendanceClosedNotification::class);

    $mail = (new AttendanceClosedNotification($session->fresh('event')))->toMail($registered);

    expect($mail->subject)->toContain('Attendance is closed')
        ->and(implode(' ', $mail->introLines))->toContain('Afternoon');
});

test('an event that reaches its start time emails registrants exactly once', function () {
    Notification::fake();

    $event = Event::factory()->published()->create([
        'start_datetime' => now()->subMinutes(5),
        'end_datetime' => now()->addHours(3),
    ]);
    $registered = registerStudentFor($event);
    $cancelled = registerStudentFor($event, 'cancelled');

    Event::syncLifecycleStatuses();
    Event::syncLifecycleStatuses();

    expect($event->fresh()->status)->toBe('ongoing');
    assertSentByMailAndDatabase($registered, EventStartedNotification::class);
    Notification::assertSentToTimes($registered, EventStartedNotification::class, 1);
    Notification::assertNotSentTo($cancelled, EventStartedNotification::class);
});

test('an event that has not started yet does not send a started email', function () {
    Notification::fake();

    $event = Event::factory()->published()->create([
        'start_datetime' => now()->addDay(),
        'end_datetime' => now()->addDays(2),
    ]);
    registerStudentFor($event);

    Event::syncLifecycleStatuses();

    expect($event->fresh()->status)->toBe('published');
    Notification::assertNothingSent();
});

test('marking a registration paid emails an acknowledgement receipt', function () {
    Notification::fake();

    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => 150.00,
    ]);
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.registrations.payment', [$event, $registration]))
        ->assertRedirect();

    assertSentByMailAndDatabase($registration->student, PaymentUpdatedNotification::class);

    $registration->refresh()->load(['event', 'student']);
    $mail = (new PaymentUpdatedNotification($registration))->toMail($registration->student);
    $receiptNumber = sprintf('EH-%06d', $registration->id);

    expect($mail->subject)->toContain('Acknowledgement receipt issued')
        ->and(implode(' ', $mail->introLines))->toContain($receiptNumber)->toContain('150.00')
        ->and($mail->actionText)->toBe('View receipt')
        ->and($mail->actionUrl)->toBe(route('student.receipts'));
});

test('rescheduling an event emails registrants the previous and new schedule', function () {
    Notification::fake();

    $event = Event::factory()->published()->create([
        'start_datetime' => now()->addDays(3)->startOfHour(),
        'end_datetime' => now()->addDays(3)->startOfHour()->addHours(2),
        'venue' => 'Gymnasium',
    ]);
    $registered = registerStudentFor($event);
    $cancelled = registerStudentFor($event, 'cancelled');

    $previous = $event->scheduleSnapshot();

    $event->update([
        'start_datetime' => now()->addDays(10)->startOfHour(),
        'end_datetime' => now()->addDays(10)->startOfHour()->addHours(2),
    ]);
    $event->notifyRegistrantsIfRescheduled($previous);

    assertSentByMailAndDatabase($registered, EventRescheduledNotification::class);
    Notification::assertNotSentTo($cancelled, EventRescheduledNotification::class);

    $mail = (new EventRescheduledNotification($event->fresh(), $previous))->toMail($registered);

    expect($mail->subject)->toContain('Event rescheduled')
        ->and(implode(' ', $mail->introLines))->toContain('Previously')->toContain('Now');
});

test('changing only the venue emails registrants about the venue', function () {
    Notification::fake();

    $event = Event::factory()->published()->create(['venue' => 'Gymnasium']);
    $registered = registerStudentFor($event);

    $previous = $event->scheduleSnapshot();
    $event->update(['venue' => 'Auditorium']);
    $event->notifyRegistrantsIfRescheduled($previous);

    Notification::assertSentTo($registered, EventRescheduledNotification::class, function ($sent) use ($registered) {
        $payload = $sent->toDatabase($registered);

        return $payload['title'] === 'Event venue changed' && str_contains($payload['body'], 'Auditorium');
    });
});

test('saving an event without schedule changes does not email registrants', function () {
    Notification::fake();

    $event = Event::factory()->published()->create();
    registerStudentFor($event);

    $previous = $event->scheduleSnapshot();
    $event->update(['title' => 'A brand new title']);
    $event->notifyRegistrantsIfRescheduled($previous);

    Notification::assertNothingSent();
});

test('draft and cancelled events never send reschedule emails', function (string $status) {
    Notification::fake();

    $event = Event::factory()->create(['status' => $status]);
    registerStudentFor($event);

    $previous = $event->scheduleSnapshot();
    $event->update(['start_datetime' => now()->addDays(20), 'end_datetime' => now()->addDays(21)]);
    $event->notifyRegistrantsIfRescheduled($previous);

    Notification::assertNothingSent();
})->with(['draft', 'cancelled']);

test('opening an evaluation and issuing a certificate use the email channel', function () {
    Storage::fake('private');

    $event = Event::factory()->published()->create();
    $student = Student::factory()->create();
    $certificate = Certificate::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
    ]);

    $evaluation = new EvaluationOpenedNotification($event);
    $issued = new CertificateIssuedNotification($certificate->load('event'));

    expect($evaluation->via($student))->toBe(['database', 'mail'])
        ->and($issued->via($student))->toBe(['database', 'mail'])
        ->and($evaluation->toMail($student)->actionText)->toBe('Answer evaluation')
        ->and($issued->toMail($student)->actionText)->toBe('View certificate');
});

test('organization adding a student as officer emails the student', function () {
    Notification::fake();

    $organization = Organization::factory()->create(['name' => 'Computer Society']);
    $student = Student::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.officers.store'), [
            'student_id' => $student->id,
            'position' => 'Vice President',
            'duties' => ['events', 'attendance'],
        ])
        ->assertRedirect();

    assertSentByMailAndDatabase($student, OfficerDutyNotification::class);

    $officer = OrganizationOfficer::where('student_id', $student->id)->firstOrFail();
    $mail = (new OfficerDutyNotification($officer, 'officer_assigned'))->toMail($student);

    expect($mail->subject)->toContain('Officer assignment')
        ->and(implode(' ', $mail->introLines))->toContain('Computer Society')
        ->and(implode(' ', $mail->introLines))->toContain('Vice President')
        ->and($mail->actionText)->toBe('View organization');
});

test('middle event day changes appear in reschedule notification and email details', function () {
    $event = Event::factory()->create([
        'start_datetime' => '2027-11-17 08:00:00',
        'end_datetime' => '2027-11-24 17:00:00',
        'schedule_mode' => 'specific_days',
        'schedule_days' => [
            ['date' => '2027-11-17', 'start_time' => '08:00', 'end_time' => '17:00'],
            ['date' => '2027-11-20', 'start_time' => '09:00', 'end_time' => '16:00'],
            ['date' => '2027-11-24', 'start_time' => '08:00', 'end_time' => '17:00'],
        ],
    ]);
    $previous = $event->scheduleSnapshot();
    $days = $event->scheduleDaysPayload();
    $days[1]['date'] = '2027-11-21';
    $event->update(['schedule_days' => $days]);
    $student = Student::factory()->create();
    $notification = new EventRescheduledNotification($event, $previous);

    expect($notification->toDatabase($student)['title'])->toBe('Event rescheduled')
        ->and($notification->toDatabase($student)['body'])->toContain('Nov 21, 2027');
    $mail = implode(' ', $notification->toMail($student)->introLines);
    expect($mail)->toContain('Nov 20, 2027')->toContain('Nov 21, 2027')->toContain('Nov 24, 2027');
});
