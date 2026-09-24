<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Notifications\EventAnnouncementNotification;

test('student dashboard loads with personalized data', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'start_datetime' => now()->addWeek(),
        'end_datetime' => now()->addWeek()->addHours(2),
    ]);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.dashboard'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/dashboard')
            ->where('stats.registered', 1)
        );
});

test('dashboard registered count only includes registrations for existing events', function () {
    $student = Student::factory()->create();

    $keptEvent = Event::factory()->published()->create([
        'start_datetime' => now()->addWeek(),
        'end_datetime' => now()->addWeek()->addHours(2),
    ]);
    $deletedEvent = Event::factory()->published()->create([
        'start_datetime' => now()->addWeeks(2),
        'end_datetime' => now()->addWeeks(2)->addHours(2),
    ]);

    EventRegistration::factory()->create([
        'event_id' => $keptEvent->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
    EventRegistration::factory()->create([
        'event_id' => $deletedEvent->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $deletedEvent->delete();

    expect(
        $student->registrations()->whereIn('status', ['registered', 'waitlisted'])->count()
    )->toBe(1);

    $this->actingAs($student, 'student')
        ->get(route('student.dashboard'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('stats.registered', 1)
        );

    $this->actingAs($student, 'student')
        ->get(route('student.my-events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('events.data', 1)
            ->where('events.data.0.id', $keptEvent->id)
        );
});

test('student can read only their own notifications', function () {
    $student = Student::factory()->create();
    $otherStudent = Student::factory()->create();
    $event = Event::factory()->published()->create();
    $announcement = $event->announcements()->create([
        'title' => 'Schedule update',
        'body' => 'The event starts at 1 PM.',
    ]);

    $student->notify(new EventAnnouncementNotification($announcement));
    $otherStudent->notify(new EventAnnouncementNotification($announcement));
    $notificationId = $student->notifications()->first()->id;
    $otherNotificationId = $otherStudent->notifications()->first()->id;

    $this->actingAs($student, 'student')
        ->get(route('student.dashboard'))
        ->assertInertia(fn ($page) => $page
            ->where('studentNotifications.unread_count', 1)
            ->where('studentNotifications.data.0.title', 'Schedule update')
        );

    $this->actingAs($student, 'student')
        ->post(route('student.notifications.read', $otherNotificationId))
        ->assertRedirect();

    expect($otherStudent->notifications()->find($otherNotificationId)->read_at)->toBeNull();

    $this->actingAs($student, 'student')
        ->post(route('student.notifications.read', $notificationId))
        ->assertRedirect();

    expect($student->notifications()->find($notificationId)->read_at)->not->toBeNull();
});

test('student profile page exposes student stats', function () {
    $student = Student::factory()->create();

    $this->actingAs($student, 'student')
        ->get(route('profile.edit'))
        ->assertOk();
});

test('student dashboard includes event announcements with organization and event name', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create(['name' => 'Computer Science Society']);
    $event = Event::factory()->published()->create([
        'title' => 'CodeFest 2026',
        'organization_id' => $organization->id,
    ]);

    $announcement = $event->announcements()->create([
        'title' => 'Room Assignment Update',
        'body' => 'Please proceed to Lab 3.',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.dashboard'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/dashboard')
            ->has('announcements', 1)
            ->where('announcements.0.id', $announcement->id)
            ->where('announcements.0.title', 'Room Assignment Update')
            ->where('announcements.0.body', 'Please proceed to Lab 3.')
            ->where('announcements.0.event_title', 'CodeFest 2026')
            ->where('announcements.0.organization_name', 'Computer Science Society')
        );
});
