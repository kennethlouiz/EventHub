<?php

use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\Student;
use App\Support\EventCollaboration;
use App\Support\EventCompetitionSections;
use App\Support\Venues;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function eventUpdatePayload(Event $event, array $overrides = []): array
{
    $category = $overrides['category'] ?? $event->category;
    $competitionKind = array_key_exists('competition_kind', $overrides)
        ? $overrides['competition_kind']
        : ($event->category === 'competition' ? ($event->competition_kind ?? 'sports') : null);

    $payload = [
        'title' => $event->title,
        'category' => $category,
        'competition_kind' => $category === 'competition' ? $competitionKind : null,
        'status' => $event->status,
        'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
        'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
        'is_featured' => '0',
        'attendance_required' => '1',
    ];

    if (EventCompetitionSections::includesSports($category, $competitionKind)) {
        $existingSports = $event->relationLoaded('sportEvents')
            ? $event->sportEvents
            : $event->sportEvents()->get();

        if ($existingSports->isEmpty()) {
            $existingSports = collect(array_filter([$event->sportEvent]));
        }

        $payload['sports'] = $existingSports->map(fn (SportEvent $sport) => [
            'id' => $sport->id,
            'sport_type' => $sport->sport_type,
            'format' => $sport->format ?? 'team',
            'sport_venue' => $sport->sport_venue,
            'schedule' => $sport->schedule,
            'officials' => $sport->officials,
            'bracket_format' => $sport->bracket_format,
        ])->values()->all();

        if ($payload['sports'] === []) {
            $payload['sports'] = [[
                'sport_type' => 'Basketball',
                'format' => 'team',
                'sport_venue' => null,
                'schedule' => null,
                'officials' => null,
                'bracket_format' => null,
            ]];
        }
    }

    if (! empty($event->allowed_departments)) {
        $payload['restrict_departments'] = '1';
        $payload['allowed_departments'] = $event->allowed_departments;
    } else {
        $payload['restrict_departments'] = '0';
        $payload['allowed_departments'] = [];
    }

    return array_merge($payload, $overrides);
}

test('organization can view its events index', function () {
    $organization = Organization::factory()->create();
    Event::factory()->count(3)->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.index'))
        ->assertOk();
});

test('organization events index properly resolves allowed programs with course catalog', function () {
    $organization = Organization::factory()->create();
    Event::factory()->create([
        'organization_id' => $organization->id,
        'allowed_departments' => ['CCS'],
        'allowed_programs' => ['BSIT', 'BSCS'],
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.index'))
        ->assertOk();
});

test('organization event create form includes venue presets', function () {
    $organization = Organization::factory()->create();
    $collaborator = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.create'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/create')
            ->where('venues', Venues::options())
            ->where('organizations.0.id', $collaborator->id)
        );
});

test('organization can create an event with collaborators', function () {
    $organization = Organization::factory()->create();
    $collaborator = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Collaborative Workshop',
            'category' => 'workshop',
            'status' => 'draft',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(2)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'collaborator_ids' => [$collaborator->id],
            'collaborator_duties' => [$collaborator->id => EventCollaboration::all()],
        ])
        ->assertRedirect(route('organization.events.index'));

    $event = Event::query()->where('title', 'Collaborative Workshop')->firstOrFail();

    expect($event->collaborators()->pluck('organizations.id')->all())
        ->toBe([$collaborator->id]);
});

test('collaborator can view and manage a shared event', function () {
    $organization = Organization::factory()->create();
    $collaborator = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);
    $event->collaborators()->attach($collaborator, ['duties' => json_encode(EventCollaboration::all())]);

    $this->actingAs($collaborator, 'organization')
        ->get(route('organization.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('event.data.collaborators.0.id', $collaborator->id)
        );

    $this->actingAs($collaborator, 'organization')
        ->get(route('organization.events.participants', $event))
        ->assertOk();

    $this->actingAs($collaborator, 'organization')
        ->get(route('organization.events.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('recentEvents.data.0.id', $event->id)
        );
});

test('collaborator cannot change the collaboration roster', function () {
    $organization = Organization::factory()->create();
    $collaborator = Organization::factory()->create();
    $other = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);
    $event->collaborators()->attach($collaborator, ['duties' => json_encode(EventCollaboration::all())]);

    $this->actingAs($collaborator, 'organization')
        ->put(route('organization.events.update', $event), eventUpdatePayload($event, [
            'collaborator_ids' => [$collaborator->id],
            'collaborator_duties' => [$collaborator->id => EventCollaboration::all()],
            'title' => 'Updated by Collaborator',
        ]))
        ->assertRedirect(route('organization.events.show', $event));

    $this->actingAs($collaborator, 'organization')
        ->put(route('organization.events.update', $event), eventUpdatePayload($event, [
            'collaborator_ids' => [$other->id],
        ]))
        ->assertForbidden();

    expect($event->fresh()->collaborators()->pluck('organizations.id')->all())
        ->toBe([$collaborator->id]);
});

test('organization can create an event with a custom venue', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Custom Venue Workshop',
            'category' => 'workshop',
            'status' => 'draft',
            'venue' => 'Building B Room 204',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(2)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertRedirect(route('organization.events.index'));

    $this->assertDatabaseHas('events', [
        'title' => 'Custom Venue Workshop',
        'venue' => 'Building B Room 204',
    ]);
});

test('past published events are marked completed on events index', function () {
    $organization = Organization::factory()->create();
    $pastEvent = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'start_datetime' => now()->subDays(2),
        'end_datetime' => now()->subDay(),
    ]);
    $upcomingEvent = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'start_datetime' => now()->addWeek(),
        'end_datetime' => now()->addWeek()->addHours(3),
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events')
            ->where('completedEvents.data', fn ($events) => collect($events)->contains(
                fn ($event) => $event['id'] === $pastEvent->id && $event['status'] === 'completed'
            ))
            ->where('recentEvents.data', fn ($events) => collect($events)->contains(
                fn ($event) => $event['id'] === $upcomingEvent->id && $event['status'] === 'published'
            ))
        );

    expect($pastEvent->fresh()->status)->toBe('completed');
    expect($upcomingEvent->fresh()->status)->toBe('published');
});

test('organization only sees its own events', function () {
    $organization = Organization::factory()->create();
    $other = Organization::factory()->create();

    Event::factory()->count(2)->create(['organization_id' => $organization->id]);
    Event::factory()->count(4)->create(['organization_id' => $other->id]);

    expect($organization->events()->count())->toBe(2);
});

test('organization can view its event dashboard', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Org Dashboard Event',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/show')
            ->where('event.data.id', $event->id)
            ->where('event.data.title', 'Org Dashboard Event')
        );
});

test('organization cannot view another organizations event dashboard', function () {
    $organization = Organization::factory()->create();
    $other = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $other->id]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.show', $event))
        ->assertForbidden();
});

test('event dashboard includes sports and cultural details', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->competition('sports_and_cultural')->published()->create([
        'organization_id' => $organization->id,
    ]);
    SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
    ]);
    CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Dance',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/show')
            ->where('event.data.sport_event.sport_type', 'Basketball')
            ->where('event.data.cultural_event.cultural_type', 'Dance')
            ->has('event.data.cultural_events', 1)
            ->has('event.data.registrations_count')
            ->has('event.data.attendances_count')
        );
});

test('organization can view nested event participants workspace', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Participant Workspace Event',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.participants', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/participants')
            ->where('event.data.id', $event->id)
            ->where('event.data.title', 'Participant Workspace Event')
            ->has('participants.data')
        );
});

test('organization cannot view another organizations nested event participants', function () {
    $organization = Organization::factory()->create();
    $other = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $other->id]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.participants', $event))
        ->assertForbidden();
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

test('organization can create an event with department and program restrictions', function () {
    $organization = Organization::factory()->create();

    $response = $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'CCS Coding Cup',
            'category' => 'academic',
            'status' => 'published',
            'venue' => 'Computer Lab 1',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'restrict_departments' => '1',
            'allowed_departments' => ['CCS'],
            'allowed_programs' => ['BSIT', 'BSCS'],
        ]);

    $response->assertRedirect(route('organization.events.index'))
        ->assertSessionDoesntHaveErrors();

    $event = Event::query()->where('title', 'CCS Coding Cup')->firstOrFail();

    expect($event->allowed_departments)->toBe(['CCS'])
        ->and($event->allowed_programs)->toBe(['BSIT', 'BSCS']);
});

test('organization event banner is stored as a relative path', function () {
    Storage::fake('public');

    $organization = Organization::factory()->create();
    $banner = UploadedFile::fake()->image('banner.jpg', 800, 400);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Banner Path Event',
            'category' => 'workshop',
            'status' => 'draft',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(2)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'banner_image' => $banner,
        ])
        ->assertRedirect(route('organization.events.index'));

    $event = Event::query()->where('title', 'Banner Path Event')->first();

    expect($event)->not->toBeNull()
        ->and($event->banner_image)->toStartWith('event-banners/')
        ->and($event->banner_image)->not->toContain('http')
        ->and($event->banner_image)->not->toContain('/storage/');

    Storage::disk('public')->assertExists($event->banner_image);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('event.data.banner_image', fn ($url) => is_string($url) && str_contains($url, '/storage/event-banners/'))
        );
});

test('organization can store an avif event banner', function () {
    Storage::fake('public');

    $organization = Organization::factory()->create();
    $path = tempnam(sys_get_temp_dir(), 'avif');
    file_put_contents($path, "\x00\x00\x00\x1cftypavif\x00\x00\x00\x00avifmif1");
    $banner = new UploadedFile($path, 'banner.avif', 'application/octet-stream', null, true);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'AVIF Banner Event',
            'category' => 'workshop',
            'status' => 'draft',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(2)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'banner_image' => $banner,
        ])
        ->assertRedirect(route('organization.events.index'))
        ->assertSessionDoesntHaveErrors();

    $event = Event::query()->where('title', 'AVIF Banner Event')->first();

    expect($event)->not->toBeNull()
        ->and($event->banner_image)->toStartWith('event-banners/');

    Storage::disk('public')->assertExists($event->banner_image);
});

test('organization event banner rejects a file that is not an image', function () {
    Storage::fake('public');

    $organization = Organization::factory()->create();
    $path = tempnam(sys_get_temp_dir(), 'txt');
    file_put_contents($path, 'not an image');
    $banner = new UploadedFile($path, 'banner.jpg', 'image/jpeg', null, true);

    $this->actingAs($organization, 'organization')
        ->from(route('organization.events.create'))
        ->post(route('organization.events.store'), [
            'title' => 'Text Banner Event',
            'category' => 'workshop',
            'status' => 'draft',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(2)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'banner_image' => $banner,
        ])
        ->assertRedirect(route('organization.events.create'))
        ->assertSessionHasErrors('banner_image');

    expect(Event::query()->where('title', 'Text Banner Event')->exists())->toBeFalse();
});

test('non-competition create ignores leftover sport form defaults', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Academic Seminar',
            'category' => 'seminar',
            'status' => 'draft',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(2)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'sport_type' => 'Basketball',
            'sport_format' => 'team',
            'sport_venue' => 'Court A',
        ])
        ->assertRedirect(route('organization.events.index'))
        ->assertSessionDoesntHaveErrors();

    $event = Event::query()->where('title', 'Academic Seminar')->first();

    expect($event)->not->toBeNull()
        ->and($event->sportEvents)->toBeEmpty();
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
        'category' => 'workshop',
        'competition_kind' => null,
        'fee' => 200.00,
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), eventUpdatePayload($event, [
            'fee' => '',
        ]))
        ->assertRedirect(route('organization.events.show', $event));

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

test('academic event does not persist competition or section data', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Academic Talk',
            'category' => 'academic',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertRedirect(route('organization.events.index'));

    $event = Event::query()->where('title', 'Academic Talk')->first();

    expect($event->competition_kind)->toBeNull();
    $this->assertDatabaseMissing('sport_events', ['event_id' => $event->id]);
    $this->assertDatabaseMissing('cultural_events', ['event_id' => $event->id]);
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

test('event creation fails when start datetime is in the past', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Past Event',
            'category' => 'academic',
            'status' => 'draft',
            'start_datetime' => now()->subDay()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addDay()->format('Y-m-d H:i:s'),
        ])
        ->assertSessionHasErrors(['start_datetime']);
});

test('event creation fails when registration deadline is in the past', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Past Deadline Event',
            'category' => 'academic',
            'status' => 'draft',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(2)->format('Y-m-d H:i:s'),
            'registration_deadline' => now()->subDay()->format('Y-m-d H:i:s'),
        ])
        ->assertSessionHasErrors(['registration_deadline']);
});

test('organization can create event restricted to specific departments', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'CCS Only Workshop',
            'category' => 'workshop',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(2)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'restrict_departments' => '1',
            'allowed_departments' => ['CCS'],
        ])
        ->assertRedirect(route('organization.events.index'));

    $event = Event::query()->where('title', 'CCS Only Workshop')->first();

    expect($event)->not->toBeNull();
    expect($event->allowed_departments)->toBe(['CCS']);
    expect($event->isOpenToAllDepartments())->toBeFalse();
});

test('event creation rejects invalid department code', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Invalid Department Event',
            'category' => 'workshop',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(2)->format('Y-m-d H:i:s'),
            'restrict_departments' => '1',
            'allowed_departments' => ['INVALID'],
        ])
        ->assertSessionHasErrors('allowed_departments.0');
});

test('organization can update its own event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'academic',
        'competition_kind' => null,
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), eventUpdatePayload($event, [
            'title' => 'Updated Title',
        ]))
        ->assertRedirect(route('organization.events.show', $event));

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

test('organization cannot delete an event without its password', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.destroy', $event), [
            'password' => 'wrong-password',
        ])
        ->assertSessionHasErrors('password');

    $this->assertDatabaseHas('events', ['id' => $event->id]);
});

test('organization can delete its own event after confirming its password', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.destroy', $event), [
            'password' => 'password',
        ])
        ->assertRedirect(route('organization.events.index'));

    $this->assertDatabaseMissing('events', ['id' => $event->id]);
});

test('collaborator cannot delete an event owned by the primary organization', function () {
    $organization = Organization::factory()->create();
    $collaborator = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);
    $event->collaborators()->attach($collaborator, ['duties' => json_encode(EventCollaboration::all())]);

    $this->actingAs($collaborator, 'organization')
        ->delete(route('organization.events.destroy', $event), [
            'password' => 'password',
        ])
        ->assertForbidden();

    $this->assertDatabaseHas('events', ['id' => $event->id]);
});

test('organization can archive its own event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.archive', $event))
        ->assertRedirect(route('organization.events.index'));

    expect($event->fresh()->isArchived())->toBeTrue();
});

test('organization can unarchive an archived event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'archived_at' => now(),
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.unarchive', $event))
        ->assertRedirect(route('organization.events.index'));

    expect($event->fresh()->isArchived())->toBeFalse();
});

test('collaborator cannot archive an event owned by primary organization', function () {
    $organization = Organization::factory()->create();
    $collaborator = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);
    $event->collaborators()->attach($collaborator, ['duties' => json_encode(EventCollaboration::all())]);

    $this->actingAs($collaborator, 'organization')
        ->post(route('organization.events.archive', $event))
        ->assertForbidden();

    expect($event->fresh()->isArchived())->toBeFalse();
});

test('archived events remain visible to students', function () {
    $organization = Organization::factory()->create();
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Archived But Student Visible Event',
        'archived_at' => now(),
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('events.data', fn ($events) => collect($events)->contains('id', $event->id))
        );

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk();
});

test('organization events index displays active events and archived events in separate tabs', function () {
    $organization = Organization::factory()->create();
    $activeEvent = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Active Event',
    ]);
    $archivedEvent = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Archived Event',
        'archived_at' => now(),
    ]);

    // Active tab (default)
    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('tab', 'active')
            ->where('activeCount', 1)
            ->where('archivedCount', 1)
            ->has('recentEvents.data', 1)
            ->where('recentEvents.data.0.id', $activeEvent->id)
            ->where('archivedEvents', null)
        );

    // Archived tab
    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.index', ['tab' => 'archived']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('tab', 'archived')
            ->where('activeCount', 1)
            ->where('archivedCount', 1)
            ->has('archivedEvents.data', 1)
            ->where('archivedEvents.data.0.id', $archivedEvent->id)
            ->where('recentEvents', null)
        );
});

test('organization cancelling an ongoing event notifies active registrants', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'workshop',
        'status' => 'ongoing',
        'start_datetime' => now()->subHour(),
        'end_datetime' => now()->addHours(4),
    ]);
    $student = Student::factory()->create();
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), eventUpdatePayload($event, [
            'status' => 'cancelled',
        ]))
        ->assertRedirect(route('organization.events.show', $event));

    expect($event->fresh()->status)->toBe('cancelled')
        ->and($student->notifications()->count())->toBe(1)
        ->and($student->notifications()->first()->data['type'])->toBe('event_cancelled');
});
