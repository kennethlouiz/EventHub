<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;

/**
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function eventUpdatePayload(Event $event, array $overrides = []): array
{
    return array_merge([
        'title' => $event->title,
        'category' => $event->category,
        'competition_kind' => $event->category === 'competition' ? ($event->competition_kind ?? 'sports') : null,
        'status' => $event->status,
        'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
        'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
        'is_featured' => '0',
        'attendance_required' => '1',
    ], $overrides);
}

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
            'attendance_required' => '1',
            'fee' => '150.00',
        ]);

    $response->assertRedirect(route('organization.events.index'));

    $this->assertDatabaseHas('events', [
        'title' => 'Tech Summit 2026',
        'organization_id' => $organization->id,
        'status' => 'published',
        'attendance_required' => true,
        'fee' => '150.00',
    ]);
});

test('organization can create a free event without a fee', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Free Workshop',
            'category' => 'workshop',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(2)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertRedirect(route('organization.events.index'));

    $this->assertDatabaseHas('events', [
        'title' => 'Free Workshop',
        'organization_id' => $organization->id,
        'fee' => null,
    ]);
});

test('organization can remove an event fee on update', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'fee' => 200.00,
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), eventUpdatePayload($event, [
            'fee' => '',
        ]))
        ->assertRedirect(route('organization.events.index'));

    expect($event->fresh()->fee)->toBeNull();
});

test('event creation rejects a negative fee', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Paid Event',
            'category' => 'academic',
            'status' => 'draft',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'fee' => '-10',
        ])
        ->assertSessionHasErrors('fee');
});

test('organization can create a sports competition event', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Intramurals Basketball',
            'category' => 'competition',
            'competition_kind' => 'sports',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'is_sport_event' => '1',
            'sport_type' => 'Basketball',
            'sport_format' => 'team',
        ])
        ->assertRedirect(route('organization.events.index'));

    $event = Event::query()->where('title', 'Intramurals Basketball')->first();

    expect($event)->not->toBeNull();

    $this->assertDatabaseHas('sport_events', [
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
    ]);

    $this->assertDatabaseHas('events', [
        'id' => $event->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
    ]);
});

test('organization can remove sports flag on update', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);
    SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Volleyball',
        'format' => 'team',
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), eventUpdatePayload($event, [
            'is_sport_event' => '0',
        ]))
        ->assertRedirect(route('organization.events.index'));

    $this->assertDatabaseMissing('sport_events', ['event_id' => $event->id]);
});

test('sport event creation requires sport type when toggle is on', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Incomplete Sport Event',
            'category' => 'competition',
            'competition_kind' => 'sports',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'is_sport_event' => '1',
            'sport_format' => 'team',
        ])
        ->assertSessionHasErrors('sport_type');
});

test('competition event requires competition kind', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Incomplete Competition',
            'category' => 'competition',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
        ])
        ->assertSessionHasErrors('competition_kind');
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
        ->put(route('organization.events.update', $event), eventUpdatePayload($event, [
            'title' => 'Updated Title',
        ]))
        ->assertRedirect(route('organization.events.index'));

    expect($event->fresh()->title)->toBe('Updated Title');
});

test('organization cannot update another organization event', function () {
    $organization = Organization::factory()->create();
    $other = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $other->id]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), eventUpdatePayload($event, [
            'title' => 'Hijacked',
        ]))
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
