<?php

use App\Models\Event;
use App\Models\Organization;

test('organization can view its profile page', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.profile'))
        ->assertOk();
});

test('organization can update its profile and officers', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.profile.update'), [
            'organization_name' => 'Updated Org Name',
            'acronym' => 'UON',
            'description' => 'We do great things.',
            'officers' => [
                ['name' => 'Alice', 'role' => 'President'],
                ['name' => 'Bob', 'role' => 'Secretary'],
            ],
        ])
        ->assertRedirect();

    $organization->refresh();

    expect($organization->organization_name)->toBe('Updated Org Name');
    expect($organization->acronym)->toBe('UON');
    expect($organization->officers)->toHaveCount(2);
    expect($organization->officers[0]['name'])->toBe('Alice');
});

test('organization profile update validates officers', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.profile.update'), [
            'organization_name' => 'Valid Name',
            'officers' => [
                ['name' => '', 'role' => 'President'],
            ],
        ])
        ->assertSessionHasErrors('officers.0.name');
});

test('organization can view participants for its event', function () {
    $organization = Organization::factory()->create();
    Event::factory()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.participants'))
        ->assertOk();
});

test('organization dashboard loads with aggregates', function () {
    $organization = Organization::factory()->create();
    Event::factory()->count(2)->published()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.dashboard'))
        ->assertOk();
});
