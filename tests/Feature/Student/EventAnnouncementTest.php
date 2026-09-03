<?php

use App\Models\Announcement;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;

test('students see event announcements while browsing events', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);
    Announcement::factory()->recycle($event)->create([
        'title' => 'Bring your ID',
        'body' => 'IDs are required at the entrance.',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events')
            ->where('events.data.0.id', $event->id)
            ->where('events.data.0.announcements.0.title', 'Bring your ID')
            ->where('events.data.0.announcements.0.body', 'IDs are required at the entrance.')
        );
});

test('registered students see announcements on my events', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
    Announcement::factory()->recycle($event)->create([
        'title' => 'Schedule moved',
        'body' => 'The program now starts at 1 PM.',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.my-events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/my-events')
            ->where('events.data.0.id', $event->id)
            ->where('events.data.0.announcements.0.title', 'Schedule moved')
        );
});
