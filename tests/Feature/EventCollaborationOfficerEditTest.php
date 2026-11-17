<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Support\EventCollaboration;
use App\Support\OrganizationContext;

test('collaborator officers can edit competition metadata only when both duty levels allow it', function () {
    $owner = Organization::factory()->create();
    $collaborator = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $owner->id, 'category' => 'competition',
        'competition_kind' => 'sports', 'registration_deadline' => null,
    ]);
    $event->collaborators()->attach($collaborator, ['duties' => json_encode(['events'])]);
    $membership = OrganizationOfficer::factory()->withDuties(['events'])->create(['organization_id' => $collaborator->id]);
    $this->actingAs($membership->student, 'student')->withSession([OrganizationContext::SESSION_KEY => $collaborator->id]);
    $this->get(route('organization.sports.edit', $event))->assertOk();
    $payload = [
        'title' => 'Officer updated details', 'competition_kind' => 'sports', 'status' => $event->status,
        'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
        'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
    ];
    $this->put(route('organization.sports.update', $event), $payload)->assertRedirect()->assertSessionHasNoErrors();
    expect($event->fresh()->title)->toBe('Officer updated details');
    $this->put(route('organization.sports.update', $event), [...$payload, 'competition_kind' => 'custom'])->assertForbidden();
    $this->get(route('organization.events.tournament', $event))->assertForbidden();
    $membership->update(['duties' => ['sports']]);
    $this->get(route('organization.sports.edit', $event))->assertForbidden();
});

test('owner can manage collaborators after an event concludes', function () {
    $owner = Organization::factory()->create();
    $collaborator = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $owner->id, 'status' => 'completed', 'start_datetime' => now()->subDays(2), 'end_datetime' => now()->subDay()]);
    $this->actingAs($owner, 'organization')->put(route('organization.events.collaborators.update', $event), [
        'collaborator_ids' => [$collaborator->id], 'collaborator_duties' => [$collaborator->id => ['evaluations']],
    ])->assertRedirect()->assertSessionHasNoErrors();
    expect(EventCollaboration::grants($event, $collaborator))->toBe(['evaluations']);
    $this->get(route('organization.events.show', $event))->assertOk()->assertInertia(fn ($page) => $page->where('event.data.event_access.can_manage_collaborators', true));
});
