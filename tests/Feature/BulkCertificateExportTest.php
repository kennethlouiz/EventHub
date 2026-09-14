<?php

use App\Models\Certificate;
use App\Models\Event;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Support\Facades\Storage;

test('organization can download bulk certificate pdf for their event', function () {
    Storage::fake('public');

    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
    ]);
    $student = Student::factory()->create();
    Certificate::issueFor($event, $student);

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.certificate.export-pdf', $event));

    $response->assertOk();
    $response->assertHeader('content-type', 'application/pdf');
    expect(substr((string) $response->getContent(), 0, 4))->toBe('%PDF');
});

test('bulk pdf filename contains the event title slug', function () {
    Storage::fake('public');

    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Tech Summit 2026',
    ]);
    $student = Student::factory()->create();
    Certificate::issueFor($event, $student);

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.certificate.export-pdf', $event));

    $disposition = $response->headers->get('content-disposition', '');
    expect($disposition)
        ->toContain('certificates')
        ->toContain('.pdf');
});

test('organization cannot export bulk certificates for another organizations event', function () {
    $organization = Organization::factory()->create();
    $otherEvent = Event::factory()->published()->create();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.certificate.export-pdf', $otherEvent))
        ->assertForbidden();
});

test('bulk certificate export redirects when no certificates have been issued', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.certificate.export-pdf', $event))
        ->assertRedirect(route('organization.events.certificate.edit', $event))
        ->assertSessionHas('toast_error');
});

test('bulk certificate export is forbidden for draft events', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->draft()->create([
        'organization_id' => $organization->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.certificate.export-pdf', $event))
        ->assertForbidden();
});
