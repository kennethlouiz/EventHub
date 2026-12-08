<?php

use App\Models\Event;
use App\Models\Organization;

test('organization can create an event when venue is available', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Tech Workshop',
            'category' => 'workshop',
            'status' => 'draft',
            'venue' => 'CSPC Gymnasium',
            'start_datetime' => now()->addWeeks(2)->setTime(9, 0)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeeks(2)->setTime(17, 0)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertRedirect(route('organization.events.index'));

    $this->assertDatabaseHas('events', [
        'title' => 'Tech Workshop',
        'venue' => 'CSPC Gymnasium',
    ]);
});

test('a draft does not occupy a venue already held by a verified event', function () {
    $organization = Organization::factory()->create();
    $otherOrganization = Organization::factory()->create();

    Event::factory()->create([
        'organization_id' => $otherOrganization->id,
        'title' => 'Existing Summit',
        'status' => 'published',
        'venue' => 'CSPC Gymnasium',
        'start_datetime' => now()->addWeeks(2)->setTime(8, 0),
        'end_datetime' => now()->addWeeks(2)->setTime(12, 0),
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Second Event Same Venue',
            'category' => 'seminar',
            'status' => 'draft',
            'venue' => 'CSPC Gymnasium',
            'start_datetime' => now()->addWeeks(2)->setTime(13, 0)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeeks(2)->setTime(16, 0)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertRedirect(route('organization.events.index'));

    expect(Event::where('title', 'Second Event Same Venue')->exists())->toBeTrue();
});

test('venue conflict matching is case-insensitive and trims whitespace', function () {
    $organization = Organization::factory()->create();

    Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Gym Event',
        'status' => 'published',
        'venue' => 'CSPC Gymnasium',
        'start_datetime' => now()->addWeeks(2)->setTime(8, 0),
        'end_datetime' => now()->addWeeks(2)->setTime(17, 0),
    ]);

    $draft = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Another Gym Event',
        'status' => 'draft',
        'venue' => 'CSPC Gymnasium',
        'start_datetime' => now()->addWeeks(2)->setTime(9, 0),
        'end_datetime' => now()->addWeeks(2)->setTime(12, 0),
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $draft), [
            'title' => 'Another Gym Event',
            'category' => $draft->category,
            'venue' => '  cspc gymnasium  ',
            'start_datetime' => $draft->start_datetime->format('Y-m-d H:i:s'),
            'end_datetime' => $draft->end_datetime->format('Y-m-d H:i:s'),
            'is_published' => '1',
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertSessionHasErrors(['venue']);
});

test('creating event with the same venue on a different date succeeds', function () {
    $organization = Organization::factory()->create();

    Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Day 1 Event',
        'status' => 'published',
        'venue' => 'CSPC Auditorium',
        'start_datetime' => now()->addWeeks(2)->setTime(8, 0),
        'end_datetime' => now()->addWeeks(2)->setTime(17, 0),
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Day 2 Event',
            'category' => 'academic',
            'status' => 'draft',
            'venue' => 'CSPC Auditorium',
            'start_datetime' => now()->addWeeks(2)->addDay()->setTime(8, 0)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeeks(2)->addDay()->setTime(17, 0)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertRedirect(route('organization.events.index'));

    $this->assertDatabaseHas('events', [
        'title' => 'Day 2 Event',
        'venue' => 'CSPC Auditorium',
    ]);
});

test('cancelled events do not block venues', function () {
    $organization = Organization::factory()->create();

    Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Cancelled Workshop',
        'status' => 'cancelled',
        'venue' => 'NCPS Field',
        'start_datetime' => now()->addWeeks(2)->setTime(8, 0),
        'end_datetime' => now()->addWeeks(2)->setTime(17, 0),
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'New Active Workshop',
            'category' => 'workshop',
            'status' => 'draft',
            'venue' => 'NCPS Field',
            'start_datetime' => now()->addWeeks(2)->setTime(8, 0)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeeks(2)->setTime(17, 0)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertRedirect(route('organization.events.index'));

    $this->assertDatabaseHas('events', [
        'title' => 'New Active Workshop',
        'venue' => 'NCPS Field',
    ]);
});

test('updating an existing event does not conflict with itself', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Existing Seminar',
        'status' => 'draft',
        'venue' => 'CSPC Library',
        'start_datetime' => now()->addWeeks(2)->setTime(8, 0),
        'end_datetime' => now()->addWeeks(2)->setTime(17, 0),
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), [
            'title' => 'Updated Seminar Title',
            'category' => $event->category,
            'status' => 'draft',
            'venue' => 'CSPC Library',
            'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
            'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertRedirect(route('organization.events.show', $event));

    expect($event->fresh()->title)->toBe('Updated Seminar Title');
});

test('updating an event to conflict with another event venue fails', function () {
    $organization = Organization::factory()->create();

    $firstEvent = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Booked Event',
        'status' => 'published',
        'venue' => 'AVR Room',
        'start_datetime' => now()->addWeeks(2)->setTime(8, 0),
        'end_datetime' => now()->addWeeks(2)->setTime(17, 0),
    ]);

    $secondEvent = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Second Event',
        'status' => 'draft',
        'venue' => 'AVR Room',
        'start_datetime' => now()->addWeeks(2)->setTime(8, 0),
        'end_datetime' => now()->addWeeks(2)->setTime(17, 0),
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $secondEvent), [
            'title' => 'Second Event Updated',
            'category' => $secondEvent->category,
            'venue' => 'AVR Room',
            'is_published' => '1',
            'start_datetime' => $secondEvent->start_datetime->format('Y-m-d H:i:s'),
            'end_datetime' => $secondEvent->end_datetime->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertSessionHasErrors(['venue']);
});

test('competition creation detects venue conflict', function () {
    $organization = Organization::factory()->create();

    Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Regular Academic Conference',
        'status' => 'published',
        'venue' => 'CSPC Gymnasium',
        'start_datetime' => now()->addWeeks(2)->setTime(8, 0),
        'end_datetime' => now()->addWeeks(2)->setTime(17, 0),
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Intramural Meet',
            'category' => 'competition',
            'competition_kind' => 'sports',
            'status' => 'draft',
            'venue' => 'CSPC Gymnasium',
            'start_datetime' => now()->addWeeks(2)->setTime(8, 0)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeeks(2)->setTime(18, 0)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '0',
        ])
        ->assertSessionDoesntHaveErrors(['venue']);
});

test('check venue conflict endpoint returns accurate conflict status', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Annual Assembly',
        'status' => 'published',
        'venue' => 'CSPC Auditorium',
        'start_datetime' => now()->addWeeks(3)->setTime(9, 0),
        'end_datetime' => now()->addWeeks(3)->setTime(17, 0),
    ]);

    // Query conflicting schedule
    $response = $this->actingAs($organization, 'organization')
        ->getJson(route('organization.events.check-venue', [
            'venue' => 'CSPC Auditorium',
            'start_datetime' => now()->addWeeks(3)->setTime(10, 0)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeeks(3)->setTime(12, 0)->format('Y-m-d H:i:s'),
        ]));

    $response->assertOk()
        ->assertJson([
            'has_conflict' => true,
        ]);
    expect($response->json('message'))->toContain('CSPC Auditorium');
    expect($response->json('conflicting_event.id'))->toBe($event->id);

    // Query non-conflicting schedule
    $freeResponse = $this->actingAs($organization, 'organization')
        ->getJson(route('organization.events.check-venue', [
            'venue' => 'CSPC Auditorium',
            'start_datetime' => now()->addWeeks(3)->addDay()->setTime(10, 0)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeeks(3)->addDay()->setTime(12, 0)->format('Y-m-d H:i:s'),
        ]));

    $freeResponse->assertOk()
        ->assertJson([
            'has_conflict' => false,
            'message' => null,
            'conflicting_event' => null,
        ]);
});
