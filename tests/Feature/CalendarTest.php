<?php

use App\Models\Admin;
use App\Models\Event;
use App\Models\Organization;
use App\Models\Student;

test('guest cannot access student calendar and is redirected', function () {
    $this->get(route('student.calendar'))
        ->assertRedirect(route('login'));
});

test('student can view their calendar with published events', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'start_datetime' => now()->addDays(2),
        'end_datetime' => now()->addDays(2)->addHours(3),
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.calendar'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/calendar')
            ->has('events.data', 1)
            ->where('events.data.0.id', $event->id)
            ->where('events.data.0.title', $event->title)
        );
});

test('organization can view their calendar', function () {
    $organization = Organization::factory()->create([
        'status' => 'approved',
    ]);
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'status' => 'published',
        'start_datetime' => now()->addDays(3),
        'end_datetime' => now()->addDays(3)->addHours(2),
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.calendar'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/calendar')
            ->has('events.data')
            ->where('organizationId', $organization->id)
        );
});

test('admin can view master calendar', function () {
    $admin = Admin::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
    ]);

    $this->actingAs($admin, 'admin')
        ->get(route('admin.calendar'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/calendar')
            ->has('events.data')
        );
});
