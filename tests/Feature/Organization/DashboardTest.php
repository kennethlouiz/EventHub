<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;

test('organization dashboard loads with correct concluded events and stats', function () {
    $organization = Organization::factory()->create();

    // 1 active (published) event
    Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'start_datetime' => now()->addDays(2),
        'end_datetime' => now()->addDays(2)->addHours(3),
    ]);

    // 2 completed (concluded) events
    Event::factory()->completed()->count(2)->create([
        'organization_id' => $organization->id,
    ]);

    // 1 past event that transitions to completed on sync
    Event::factory()->create([
        'organization_id' => $organization->id,
        'status' => 'published',
        'start_datetime' => now()->subDays(3),
        'end_datetime' => now()->subDays(2),
    ]);

    // 1 draft event
    Event::factory()->draft()->create([
        'organization_id' => $organization->id,
    ]);

    $student = Student::factory()->create();
    $activeEvent = $organization->events()->where('status', 'published')->first();

    EventRegistration::factory()->create([
        'event_id' => $activeEvent->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.dashboard'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/dashboard')
            ->where('stats.active_events', 1)
            ->where('stats.concluded_events', 3)
            ->where('stats.total_events', 5)
            ->where('stats.participants', 1)
            ->has('stats.department_students')
        );
});
