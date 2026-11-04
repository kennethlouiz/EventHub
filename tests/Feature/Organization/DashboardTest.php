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

test('institutional organizations get participant based data instead of department students', function () {
    $organization = Organization::factory()->institutional()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);
    $joined = Student::factory()->create(['department' => 'CCS']);
    Student::factory()->count(3)->create(['department' => 'CEA']);
    Student::factory()->incompleteProfile()->create(['department' => null]);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $joined->id,
        'status' => 'registered',
    ]);

    expect($organization->departmentStudentsQuery())->toBeNull();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.dashboard'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('stats.is_institutional', true)
            ->where('stats.department_students', null)
            ->where('stats.unique_participants', 1)
        );

    $this->actingAs($organization, 'organization')
        ->get(route('organization.participants'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('isInstitutional', true)
            ->has('organizationStudents.data', 0)
        );
});

test('college organizations only count department students with completed profiles', function () {
    $organization = Organization::factory()->create(['department' => 'CCS', 'affiliation_type' => 'college']);
    Student::factory()->count(2)->create(['department' => 'College of Computer Studies (CCS)']);
    Student::factory()->create(['department' => 'CCS']);
    Student::factory()->incompleteProfile()->create(['department' => 'CCS']);
    Student::factory()->incompleteProfile()->create(['department' => null]);
    Student::factory()->create(['department' => 'CEA']);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.dashboard'))
        ->assertInertia(fn ($page) => $page
            ->where('stats.is_institutional', false)
            ->where('stats.department_students', 3)
        );

    $this->actingAs($organization, 'organization')
        ->get(route('organization.participants'))
        ->assertInertia(fn ($page) => $page
            ->where('isInstitutional', false)
            ->has('organizationStudents.data', 3)
        );
});
