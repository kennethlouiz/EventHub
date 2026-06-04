<?php

use App\Models\Event;
use App\Models\Organization;

test('organization can view its events index', function () {
    $organization = Organization::factory()->create();
    Event::factory()->count(3)->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.index'))
        ->assertOk();
});

test('organization only sees its own events', function () {
    $organization = Organization::factory()->create();
    $other = Organization::factory()->create();

    Event::factory()->count(2)->create(['organization_id' => $organization->id]);
    Event::factory()->count(4)->create(['organization_id' => $other->id]);

    expect($organization->events()->count())->toBe(2);
});

test('organization can create an event', function () {
    $organization = Organization::factory()->create();

    $response = $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Tech Summit 2026',
            'description' => 'A great event.',
            'category' => 'academic',
            'status' => 'published',
            'venue' => 'Main Auditorium',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
        ]);

    $response->assertRedirect(route('organization.events.index'));

    $this->assertDatabaseHas('events', [
        'title' => 'Tech Summit 2026',
        'organization_id' => $organization->id,
        'status' => 'published',
    ]);
});

test('event creation fails when end is before start', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Bad Event',
            'category' => 'academic',
            'status' => 'draft',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addDay()->format('Y-m-d H:i:s'),
        ])
        ->assertSessionHasErrors('end_datetime');
});

test('organization can update its own event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), [
            'title' => 'Updated Title',
            'category' => $event->category,
            'status' => $event->status,
            'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
            'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
            'is_featured' => '0',
        ])
        ->assertRedirect(route('organization.events.index'));

    expect($event->fresh()->title)->toBe('Updated Title');
});

test('organization cannot update another organization event', function () {
    $organization = Organization::factory()->create();
    $other = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $other->id]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), [
            'title' => 'Hijacked',
            'category' => $event->category,
            'status' => $event->status,
            'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
            'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
        ])
        ->assertForbidden();

    expect($event->fresh()->title)->not->toBe('Hijacked');
});

test('organization can delete its own event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.destroy', $event))
        ->assertRedirect(route('organization.events.index'));

    $this->assertDatabaseMissing('events', ['id' => $event->id]);
});

test('organization cannot delete another organization event', function () {
    $organization = Organization::factory()->create();
    $other = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $other->id]);

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.destroy', $event))
        ->assertForbidden();

    $this->assertDatabaseHas('events', ['id' => $event->id]);
});
