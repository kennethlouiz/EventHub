<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\Student;
use Inertia\Testing\AssertableInertia as Assert;

test('landing page receives live counts for active organizations, hosted events, and students', function () {
    $activeOrganization = Organization::factory()->create([
        'status' => 'approved',
        'suspended_at' => null,
    ]);
    $secondActiveOrganization = Organization::factory()->create([
        'status' => 'approved',
        'suspended_at' => null,
    ]);

    // Excluded organizations: pending, rejected, and suspended
    Organization::factory()->pending()->create();
    Organization::factory()->create(['status' => 'rejected']);
    Organization::factory()->create([
        'status' => 'approved',
        'suspended_at' => now(),
    ]);

    // Hosted events: published, ongoing, completed (including archived completed events)
    Event::factory()->published()->for($activeOrganization)->create();
    Event::factory()->for($activeOrganization)->create(['status' => 'ongoing']);
    Event::factory()->completed()->for($secondActiveOrganization)->create(['archived_at' => now()]);

    // Excluded events: draft and cancelled
    Event::factory()->draft()->for($activeOrganization)->create();
    Event::factory()->for($secondActiveOrganization)->create(['status' => 'cancelled']);

    // Active students vs suspended students
    Student::factory()->count(3)->create(['suspended_at' => null]);
    Student::factory()->create(['suspended_at' => now()]);

    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->where('canRegister', true)
            ->where('stats.activeOrganizations', 2)
            ->where('stats.eventsHosted', 3)
            ->where('stats.students', 3)
        );
});

test('landing page returns zero counts when database has no active records', function () {
    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->where('stats.activeOrganizations', 0)
            ->where('stats.eventsHosted', 0)
            ->where('stats.students', 0)
        );
});
