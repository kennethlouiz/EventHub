<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;

test('organization can mark registration paid for its paid event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => 150.00,
    ]);
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.registrations.payment', [$event, $registration]))
        ->assertRedirect();

    expect($registration->fresh()->fee_paid_at)->not->toBeNull();

    expect($registration->student->notifications()->count())->toBe(1)
        ->and($registration->student->notifications()->first()->data['type'])->toBe('payment_updated');
});

test('organization can undo payment for a registration', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => 150.00,
    ]);
    $registration = EventRegistration::factory()->feePaid()->create([
        'event_id' => $event->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.registrations.payment', [$event, $registration]))
        ->assertRedirect();

    expect($registration->fresh()->fee_paid_at)->toBeNull();

    expect($registration->student->notifications()->count())->toBe(0);
});

test('organization cannot mark paid for another organizations event', function () {
    $organization = Organization::factory()->create();
    $otherOrganization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $otherOrganization->id,
        'fee' => 150.00,
    ]);
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.registrations.payment', [$event, $registration]))
        ->assertForbidden();
});

test('organization cannot mark paid for a free event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => null,
    ]);
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.registrations.payment', [$event, $registration]))
        ->assertRedirect()
        ->assertSessionHas('toast_error');

    expect($registration->fresh()->fee_paid_at)->toBeNull();
});

test('organization can waive fee for a registration with remarks', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => 150.00,
    ]);
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.registrations.payment', [$event, $registration]), [
            'payment_status' => 'waived',
            'payment_remarks' => 'Officer - Fee Waived',
        ])
        ->assertRedirect();

    $updated = $registration->fresh();
    expect($updated->payment_status)->toBe('waived')
        ->and($updated->payment_remarks)->toBe('Officer - Fee Waived');

    expect($registration->student->notifications()->count())->toBe(1)
        ->and($registration->student->notifications()->first()->data['type'])->toBe('payment_updated');
});
