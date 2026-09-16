<?php

use App\Models\Event;
use App\Models\Organization;

test('organization can view its profile page', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.profile'))
        ->assertOk();
});

test('organization can update its profile without officers payload', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.profile.update'), [
            'name' => 'Updated Org Name',
            'acronym' => 'UON',
            'description' => 'We do great things.',
        ])
        ->assertRedirect();

    $organization->refresh();

    expect($organization->name)->toBe('Updated Org Name');
    expect($organization->acronym)->toBe('UON');
    expect($organization->description)->toBe('We do great things.');
});

test('organization can switch its profile to institutional affiliation', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.profile.update'), [
            'name' => $organization->name,
            'acronym' => $organization->acronym,
            'affiliation_type' => 'institutional',
            'description' => $organization->description,
        ])
        ->assertRedirect();

    $organization->refresh();

    expect($organization->affiliation_type)->toBe('institutional');
    expect($organization->department)->toBeNull();
});

test('organization profile update validates required name', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.profile.update'), [
            'name' => '',
            'acronym' => 'OK',
        ])
        ->assertSessionHasErrors('name');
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
