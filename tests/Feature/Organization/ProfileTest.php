<?php

use App\Models\Event;
use App\Models\Organization;

test('organization can view its profile page', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.profile'))
        ->assertOk();
});

test('organization description updates immediately without creating update request', function () {
    $organization = Organization::factory()->create([
        'name' => 'Existing Name',
        'acronym' => 'EN',
        'description' => 'Old description.',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.profile.update'), [
            'name' => 'Existing Name',
            'acronym' => 'EN',
            'affiliation_type' => $organization->affiliation_type,
            'department' => $organization->department,
            'description' => 'Updated fresh description.',
        ])
        ->assertRedirect();

    $organization->refresh();

    expect($organization->description)->toBe('Updated fresh description.');
    expect($organization->updateRequests()->count())->toBe(0);
});

test('organization office location updates immediately without creating update request', function () {
    $organization = Organization::factory()->create([
        'name' => 'Existing Name',
        'acronym' => 'EN',
        'office_location' => 'Old Room 101',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.profile.update'), [
            'name' => 'Existing Name',
            'acronym' => 'EN',
            'affiliation_type' => $organization->affiliation_type,
            'department' => $organization->department,
            'office_location' => 'Student Center Rm 204, OSAS Hub Desk 3',
        ])
        ->assertRedirect();

    $organization->refresh();

    expect($organization->office_location)->toBe('Student Center Rm 204, OSAS Hub Desk 3');
    expect($organization->updateRequests()->count())->toBe(0);
});

test('organization core detail changes create pending update request and leave active details unchanged', function () {
    $organization = Organization::factory()->create([
        'name' => 'Original Org Name',
        'acronym' => 'OON',
        'affiliation_type' => 'college',
        'department' => 'CCS',
        'description' => 'Old bio.',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.profile.update'), [
            'name' => 'Requested Org Name',
            'acronym' => 'RON',
            'affiliation_type' => 'institutional',
            'description' => 'New bio.',
        ])
        ->assertRedirect();

    $organization->refresh();

    // Active core identity remains untouched until approved
    expect($organization->name)->toBe('Original Org Name');
    expect($organization->acronym)->toBe('OON');
    expect($organization->affiliation_type)->toBe('college');
    expect($organization->department)->toBe('CCS');
    // Description updates immediately
    expect($organization->description)->toBe('New bio.');

    // A pending update request was recorded
    $request = $organization->pendingUpdateRequest;
    expect($request)->not->toBeNull();
    expect($request->name)->toBe('Requested Org Name');
    expect($request->acronym)->toBe('RON');
    expect($request->affiliation_type)->toBe('institutional');
    expect($request->department)->toBeNull();
    expect($request->old_name)->toBe('Original Org Name');
    expect($request->status)->toBe('pending');
});

test('submitting profile changes while a request is pending updates the existing pending request', function () {
    $organization = Organization::factory()->create([
        'name' => 'Original Name',
        'acronym' => 'ON',
    ]);

    $pending = $organization->updateRequests()->create([
        'name' => 'First Request',
        'acronym' => 'FR',
        'affiliation_type' => 'college',
        'department' => 'CCS',
        'old_name' => 'Original Name',
        'old_acronym' => 'ON',
        'old_affiliation_type' => 'college',
        'old_department' => 'CCS',
        'status' => 'pending',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.profile.update'), [
            'name' => 'Second Revised Request',
            'acronym' => 'SRR',
            'affiliation_type' => 'college',
            'department' => 'CCS',
        ])
        ->assertRedirect();

    expect($organization->updateRequests()->count())->toBe(1);
    $pending->refresh();
    expect($pending->name)->toBe('Second Revised Request');
    expect($pending->acronym)->toBe('SRR');
});

test('organization can cancel its pending update request', function () {
    $organization = Organization::factory()->create();

    $request = $organization->updateRequests()->create([
        'name' => 'Requested Name',
        'acronym' => 'RN',
        'affiliation_type' => 'college',
        'department' => 'CCS',
        'status' => 'pending',
    ]);

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.profile.update-requests.cancel', $request))
        ->assertRedirect();

    $request->refresh();
    expect($request->status)->toBe('cancelled');
    expect($organization->pendingUpdateRequest)->toBeNull();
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
