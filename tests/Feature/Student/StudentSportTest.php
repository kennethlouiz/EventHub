<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\Student;

test('student sports page lists published sport events only', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    $sportEvent = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Campus Basketball Finals',
    ]);

    SportEvent::factory()->create([
        'event_id' => $sportEvent->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
    ]);

    Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Regular Seminar',
    ]);

    Event::factory()->draft()->create([
        'organization_id' => $organization->id,
        'title' => 'Draft Sport Event',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.sports'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/sports')
            ->has('events.data', 1)
            ->where('events.data.0.id', $sportEvent->id)
            ->where('events.data.0.title', 'Campus Basketball Finals')
            ->where('events.data.0.sport_event.sport_type', 'Basketball')
        );
});

test('student sports page excludes non-sport published events', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Academic Workshop',
        'category' => 'academic',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.sports'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/sports')
            ->has('events.data', 0)
        );
});
