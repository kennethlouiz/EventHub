<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;

function createSportTournament(Organization $organization, array $sportOverrides = [], array $eventOverrides = []): Event
{
    $event = Event::factory()->create(array_merge([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ], $eventOverrides));

    SportEvent::factory()->create(array_merge([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
        'bracket_format' => 'round_robin',
    ], $sportOverrides));

    return $event->fresh(['sportEvents']);
}

test('organization can view sports tournament index with only own sport events', function () {
    $organization = Organization::factory()->create();
    $own = createSportTournament($organization);
    $other = createSportTournament(Organization::factory()->create());
    Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'seminar',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.sports'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/sports')
            ->where('tournaments', fn ($tournaments) => collect($tournaments)->contains(
                fn ($item) => $item['event']['id'] === $own->id
            ) && collect($tournaments)->doesntContain(
                fn ($item) => $item['event']['id'] === $other->id
            ) && collect($tournaments)->count() === 1)
        );
});

test('tournament index redirects when event has a single sport', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization);
    $sportEvent = $event->sportEvents->first();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament', $event))
        ->assertRedirect(route('organization.events.tournament.show', [$event, $sportEvent]));
});

test('tournament index lists sports when event has multiple', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['sport_type' => 'Basketball']);
    SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Volleyball',
        'format' => 'team',
        'bracket_format' => 'none',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/tournament-sports')
            ->has('sports.data', 2)
        );
});

test('organization can open tournament workspace for a sport', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization);
    $sportEvent = $event->sportEvents->first();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sportEvent]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/tournament')
            ->where('event.data.id', $event->id)
            ->where('sportEvent.data.id', $sportEvent->id)
            ->has('teams.data', 0)
            ->has('matches.data', 0)
        );
});

test('non sport event cannot open tournament workspace', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'seminar',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament', $event))
        ->assertNotFound();
});

test('organization can crud tournament teams for a sport', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization);
    $sportEvent = $event->sportEvents->first();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'CCS Titans',
            'department' => 'CCS',
            'seed' => 1,
        ])
        ->assertRedirect();

    $team = $sportEvent->teams()->first();
    expect($team)->not->toBeNull();
    expect($team->name)->toBe('CCS Titans');

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $team]), [
            'name' => 'CCS Tech Titans',
            'department' => 'CCS',
            'seed' => 2,
        ])
        ->assertRedirect();

    expect($team->fresh()->name)->toBe('CCS Tech Titans');
    expect($team->fresh()->seed)->toBe(2);

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.tournament.teams.destroy', [$event, $sportEvent, $team]))
        ->assertRedirect();

    expect($sportEvent->teams()->count())->toBe(0);
});

test('organization can generate round robin fixtures', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => 'round_robin']);
    $sportEvent = $event->sportEvents->first();

    SportTeam::factory()->count(4)->create(['sport_event_id' => $sportEvent->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]))
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($sportEvent->matches()->count())->toBe(6);
});

test('organization can generate single elimination fixtures and advance winner', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => 'single_elimination']);
    $sportEvent = $event->sportEvents->first();

    SportTeam::factory()->count(3)->create(['sport_event_id' => $sportEvent->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]))
        ->assertRedirect();

    expect($sportEvent->matches()->where('round', 1)->count())->toBe(2);

    $playable = $sportEvent->matches()
        ->where('round', 1)
        ->whereNotNull('home_team_id')
        ->whereNotNull('away_team_id')
        ->where('status', 'scheduled')
        ->first();

    expect($playable)->not->toBeNull();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $playable]), [
            'home_score' => 21,
            'away_score' => 15,
            'status' => 'completed',
        ])
        ->assertRedirect();

    expect($playable->fresh()->status)->toBe('completed');
    expect($sportEvent->matches()->where('round', 2)->count())->toBeGreaterThan(0);
});

test('organization can schedule and score a match manually', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => 'none']);
    $sportEvent = $event->sportEvents->first();
    $home = SportTeam::factory()->create(['sport_event_id' => $sportEvent->id, 'name' => 'Home']);
    $away = SportTeam::factory()->create(['sport_event_id' => $sportEvent->id, 'name' => 'Away']);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.matches.store', [$event, $sportEvent]), [
            'home_team_id' => $home->id,
            'away_team_id' => $away->id,
            'round' => 1,
            'venue' => 'Court A',
            'status' => 'scheduled',
        ])
        ->assertRedirect();

    $match = $sportEvent->matches()->first();
    expect($match)->not->toBeNull();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'home_score' => 10,
            'away_score' => 8,
            'status' => SportMatch::STATUS_COMPLETED,
        ])
        ->assertRedirect();

    expect($match->fresh()->home_score)->toBe(10);
    expect($match->fresh()->winnerTeamId())->toBe($home->id);
});

test('other organization cannot manage tournament', function () {
    $owner = Organization::factory()->create();
    $intruder = Organization::factory()->create();
    $event = createSportTournament($owner);
    $sportEvent = $event->sportEvents->first();

    $this->actingAs($intruder, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sportEvent]))
        ->assertForbidden();

    $this->actingAs($intruder, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Hacker Team',
        ])
        ->assertForbidden();
});
