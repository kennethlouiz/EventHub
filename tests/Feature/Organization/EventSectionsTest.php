<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Support\EventCollaboration;
use App\Support\OrganizationContext;

test('event sections separate statuses and synchronize ended published events', function () {
    $organization = Organization::factory()->create();
    $draft = Event::factory()->draft()->create(['organization_id' => $organization->id]);
    $published = Event::factory()->published()->create(['organization_id' => $organization->id]);
    $ongoing = Event::factory()->create([
        'organization_id' => $organization->id,
        'status' => 'ongoing',
        'start_datetime' => now()->subHour(),
        'end_datetime' => now()->addHour(),
    ]);
    $cancelled = Event::factory()->create(['organization_id' => $organization->id, 'status' => 'cancelled']);
    $completed = Event::factory()->completed()->create(['organization_id' => $organization->id]);
    $ended = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'start_datetime' => now()->subDays(2),
        'end_datetime' => now()->subDay(),
    ]);
    Event::factory()->completed()->create(['organization_id' => $organization->id, 'archived_at' => now()]);

    $this->actingAs($organization, 'organization')->get(route('organization.events.index'))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->component('organization/events')
        ->where('tab', 'active')
        ->where('activeCount', 6)->where('archivedCount', 1)
        ->where('recentEvents.data', fn ($events) => collect($events)->pluck('id')->sort()->values()->all() === [$draft->id, $published->id, $ongoing->id])
        ->where('cancelledEvents.data.0.id', $cancelled->id)
        ->where('cancelledEvents.meta.total', 1)
        ->where('completedEvents.data', fn ($events) => collect($events)->pluck('id')->sort()->values()->all() === [$completed->id, $ended->id])
        ->where('archivedEvents', null)
        );

    expect($ended->fresh()->status)->toBe('completed');
});

test('recent and cancelled sections use creation dates and descending ids instead of schedules', function (string $status, string $section) {
    $organization = Organization::factory()->create();
    $old = Event::factory()->create([
        'organization_id' => $organization->id, 'status' => $status,
        'created_at' => now()->subWeek(), 'start_datetime' => now()->addMonth(),
        'end_datetime' => now()->addMonth()->addHour(),
    ]);
    $new = Event::factory()->create([
        'organization_id' => $organization->id, 'status' => $status,
        'created_at' => now()->subDay(), 'start_datetime' => now()->addWeek(),
        'end_datetime' => now()->addWeek()->addHour(),
    ]);
    $tie = Event::factory()->create([
        'organization_id' => $organization->id, 'status' => $status,
        'created_at' => $new->created_at,
    ]);

    $this->actingAs($organization, 'organization')->get(route('organization.events.index'))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where($section.'.data', fn ($events) => collect($events)->pluck('id')->all() === [$tie->id, $new->id, $old->id])
        );
})->with([['draft', 'recentEvents'], ['cancelled', 'cancelledEvents']]);

test('completed section uses end dates and descending ids instead of creation dates', function () {
    $organization = Organization::factory()->create();
    $old = Event::factory()->completed()->create([
        'organization_id' => $organization->id, 'end_datetime' => now()->subWeek(), 'created_at' => now(),
    ]);
    $new = Event::factory()->completed()->create([
        'organization_id' => $organization->id, 'end_datetime' => now()->subDay(), 'created_at' => now()->subMonth(),
    ]);
    $tie = Event::factory()->completed()->create([
        'organization_id' => $organization->id, 'end_datetime' => $new->end_datetime,
    ]);

    $this->actingAs($organization, 'organization')->get(route('organization.events.index'))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('completedEvents.data', fn ($events) => collect($events)->pluck('id')->all() === [$tie->id, $new->id, $old->id])
        );
});

test('sections paginate independently and preserve other section query parameters', function () {
    $organization = Organization::factory()->create();
    Event::factory()->count(13)->draft()->create(['organization_id' => $organization->id, 'title' => 'Campus draft']);
    Event::factory()->count(8)->create(['organization_id' => $organization->id, 'status' => 'cancelled', 'title' => 'Campus cancelled']);
    Event::factory()->count(7)->completed()->create(['organization_id' => $organization->id, 'title' => 'Campus completed']);

    $this->actingAs($organization, 'organization')->get(route('organization.events.index'))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->has('recentEvents.data', 6)->where('recentEvents.meta.total', 13)
        ->has('cancelledEvents.data', 6)->where('cancelledEvents.meta.total', 8)
        ->has('completedEvents.data', 6)->where('completedEvents.meta.total', 7)
        );

    $this->get(route('organization.events.index', [
        'tab' => 'active', 'search' => 'Campus', 'recent_page' => 2, 'cancelled_page' => 2, 'completed_page' => 2,
    ]))->assertOk()->assertInertia(fn ($page) => $page
        ->has('recentEvents.data', 6)->where('recentEvents.meta.current_page', 2)
        ->has('cancelledEvents.data', 2)->where('cancelledEvents.meta.current_page', 2)
        ->has('completedEvents.data', 1)->where('completedEvents.meta.current_page', 2)
        ->where('recentEvents.links.next', function (string $url): bool {
            parse_str(parse_url($url, PHP_URL_QUERY), $query);

            return $query === ['tab' => 'active', 'search' => 'Campus', 'cancelled_page' => '2', 'completed_page' => '2', 'recent_page' => '3'];
        })
        ->where('completedEvents.links.prev', function (string $url): bool {
            parse_str(parse_url($url, PHP_URL_QUERY), $query);

            return $query['recent_page'] === '2' && $query['cancelled_page'] === '2' && $query['completed_page'] === '1';
        })
    );
});

test('title search finds events beyond the first page and keeps unfiltered tab totals', function () {
    $organization = Organization::factory()->create();
    $target = Event::factory()->draft()->create([
        'organization_id' => $organization->id, 'title' => 'Campus Festival', 'created_at' => now()->subMonth(),
    ]);
    Event::factory()->count(7)->draft()->create(['organization_id' => $organization->id, 'title' => 'Other workshop']);
    $cancelled = Event::factory()->create(['organization_id' => $organization->id, 'title' => 'Campus cancelled', 'status' => 'cancelled']);
    $completed = Event::factory()->completed()->create(['organization_id' => $organization->id, 'title' => 'Campus completed']);
    Event::factory()->create(['organization_id' => $organization->id, 'title' => 'Campus archived', 'archived_at' => now()]);
    Event::factory()->create(['organization_id' => $organization->id, 'title' => 'Other event', 'description' => 'Campus']);
    Event::factory()->create(['title' => 'Campus foreign']);

    $this->actingAs($organization, 'organization')->get(route('organization.events.index', ['search' => '  campus  ']))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('filters.search', 'campus')
        ->where('activeCount', 11)->where('archivedCount', 1)
        ->where('recentEvents.meta.total', 1)->where('recentEvents.data.0.id', $target->id)
        ->where('cancelledEvents.meta.total', 1)->where('cancelledEvents.data.0.id', $cancelled->id)
        ->where('completedEvents.meta.total', 1)->where('completedEvents.data.0.id', $completed->id)
        );

    $this->get(route('organization.events.index', ['search' => 'unmatched title']))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('recentEvents.meta.total', 0)->has('recentEvents.data', 0)
        ->where('cancelledEvents.meta.total', 0)->has('cancelledEvents.data', 0)
        ->where('completedEvents.meta.total', 0)->has('completedEvents.data', 0)
        ->where('activeCount', 11)->where('archivedCount', 1)
        );
});

test('archived tab has a searchable paginated collection and null main sections', function () {
    $organization = Organization::factory()->create();
    Event::factory()->count(7)->create(['organization_id' => $organization->id, 'title' => 'Campus archived', 'archived_at' => now()]);
    Event::factory()->create(['organization_id' => $organization->id, 'title' => 'Unmatched archive', 'archived_at' => now()]);
    Event::factory()->create(['organization_id' => $organization->id, 'title' => 'Campus active']);
    Event::factory()->create(['title' => 'Campus foreign', 'archived_at' => now()]);

    $this->actingAs($organization, 'organization')->get(route('organization.events.index', ['tab' => 'archived', 'search' => 'Campus', 'page' => 2]))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('tab', 'archived')->where('filters.search', 'Campus')
        ->where('activeCount', 1)->where('archivedCount', 8)
        ->where('recentEvents', null)->where('cancelledEvents', null)->where('completedEvents', null)
        ->where('archivedEvents.meta.total', 7)->where('archivedEvents.meta.current_page', 2)
        ->has('archivedEvents.data', 1)->where('archivedEvents.data.0.is_archived', true)
        );
});

test('officers with overview only see owned and collaborative sections without gaining mutation access', function () {
    $membership = OrganizationOfficer::factory()->withDuties([])->create();
    $owned = Event::factory()->draft()->create(['organization_id' => $membership->organization_id]);
    $shared = Event::factory()->completed()->create();
    $shared->collaborators()->attach($membership->organization_id, ['duties' => json_encode(EventCollaboration::all())]);
    Event::factory()->draft()->create();
    Event::factory()->completed()->create();

    $this->actingAs($membership->student, 'student')->withSession([OrganizationContext::SESSION_KEY => $membership->organization_id])
        ->get(route('organization.events.index'))->assertOk()->assertInertia(fn ($page) => $page
        ->where('activeCount', 2)
        ->has('recentEvents.data', 1)->where('recentEvents.data.0.id', $owned->id)
        ->has('completedEvents.data', 1)->where('completedEvents.data.0.id', $shared->id)
        );

    $this->get(route('organization.events.show', $owned))->assertOk();
    $this->get(route('organization.events.show', $shared))->assertOk();
    $this->post(route('organization.events.archive', $owned))->assertForbidden();
    $this->delete(route('organization.events.destroy', $owned), ['password' => 'password'])->assertForbidden();
});

test('archive and restore move completed events between collections', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create(['organization_id' => $organization->id]);
    $this->actingAs($organization, 'organization')->post(route('organization.events.archive', $event))->assertRedirect();
    $this->get(route('organization.events.index'))->assertOk()->assertInertia(fn ($page) => $page
        ->where('completedEvents.meta.total', 0)->where('archivedCount', 1)
    );
    $this->get(route('organization.events.index', ['tab' => 'archived']))->assertOk()->assertInertia(fn ($page) => $page
        ->where('archivedEvents.data.0.id', $event->id)
    );
    $this->post(route('organization.events.unarchive', $event))->assertRedirect();
    $this->get(route('organization.events.index'))->assertOk()->assertInertia(fn ($page) => $page
        ->where('completedEvents.data.0.id', $event->id)->where('archivedCount', 0)
    );
});

test('empty organization has empty section collections', function () {
    $organization = Organization::factory()->create();
    $this->actingAs($organization, 'organization')->get(route('organization.events.index'))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('activeCount', 0)->where('archivedCount', 0)
        ->has('recentEvents.data', 0)->has('cancelledEvents.data', 0)->has('completedEvents.data', 0)
        );
});

test('event list rejects invalid filters', function (array $query, string $error) {
    $organization = Organization::factory()->create();
    $this->actingAs($organization, 'organization')->getJson(route('organization.events.index', $query))
        ->assertUnprocessable()->assertJsonValidationErrors($error);
})->with([
    [['search' => ['invalid']], 'search'],
    [['search' => str_repeat('a', 101)], 'search'],
    [['tab' => 'unknown'], 'tab'],
    [['recent_page' => 0], 'recent_page'],
    [['cancelled_page' => -1], 'cancelled_page'],
    [['completed_page' => 'invalid'], 'completed_page'],
    [['page' => 0], 'page'],
]);
