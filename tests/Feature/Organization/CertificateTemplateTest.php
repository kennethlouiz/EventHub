<?php

use App\Models\Event;
use App\Models\Organization;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('organization can upload a certificate template for their event', function () {
    Storage::fake('public');

    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
    ]);
    $file = UploadedFile::fake()->image('certificate.png', 1200, 800);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.certificate.update', $event), [
            'certificate_template' => $file,
            'certificate_name_offset_y' => 52,
            'certificate_name_font_size' => 56,
        ])
        ->assertRedirect(route('organization.events.certificate.edit', $event))
        ->assertSessionHas('toast_success');

    $event->refresh();

    expect($event->certificate_name_offset_y)->toBe(52)
        ->and($event->certificate_name_font_size)->toBe(56)
        ->and($event->certificate_template)->toStartWith('certificate-templates/');

    Storage::disk('public')->assertExists($event->certificate_template);
});

test('organization cannot manage another organization certificate template', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.certificate.edit', $event))
        ->assertForbidden();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.certificate.update', $event), [
            'certificate_name_offset_y' => 48,
            'certificate_name_font_size' => 48,
        ])
        ->assertForbidden();
});

test('organization cannot manage certificate template for a draft event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->draft()->create([
        'organization_id' => $organization->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.certificate.edit', $event))
        ->assertForbidden();
});

test('organization can update certificate horizontal name offset', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'certificate_name_offset_x' => 50,
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.certificate.update', $event), [
            'certificate_name_offset_y' => 52,
            'certificate_name_offset_x' => 38,
            'certificate_name_font_size' => 44,
        ])
        ->assertRedirect(route('organization.events.certificate.edit', $event))
        ->assertSessionHas('toast_success');

    $event->refresh();

    expect($event->certificate_name_offset_x)->toBe(38)
        ->and($event->certificate_name_offset_y)->toBe(52)
        ->and($event->certificate_name_font_size)->toBe(44);
});

test('organization can view certificates hub page with event list', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Tech Summit 2026',
    ]);
    Event::factory()->published()->create([
        'title' => 'Other Org Summit',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.certificates'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/certificates')
            ->has('events', 1)
            ->where('events.0.id', $event->id)
            ->where('events.0.title', 'Tech Summit 2026')
            ->where('selectedEventId', null)
            ->where('selectedEvent', null)
        );
});

test('organization can select an event in certificates hub', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Art Fair 2026',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.certificates', ['event' => $event->id]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/certificates')
            ->where('selectedEventId', $event->id)
            ->where('selectedEvent.id', $event->id)
            ->where('selectedEvent.title', 'Art Fair 2026')
        );
});

test('organization cannot select another organization event in certificates hub', function () {
    $organization = Organization::factory()->create();
    $otherOrg = Organization::factory()->create();
    $otherEvent = Event::factory()->published()->create([
        'organization_id' => $otherOrg->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.certificates', ['event' => $otherEvent->id]))
        ->assertNotFound();
});

test('organization can update certificate template with redirect_to preserved', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
    ]);

    $redirectUrl = route('organization.certificates', ['event' => $event->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.certificate.update', $event), [
            'certificate_name_offset_y' => 60,
            'certificate_name_offset_x' => 45,
            'certificate_name_font_size' => 50,
            'redirect_to' => $redirectUrl,
        ])
        ->assertRedirect($redirectUrl)
        ->assertSessionHas('toast_success');
});
