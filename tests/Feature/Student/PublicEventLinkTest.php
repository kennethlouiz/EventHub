<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\Student;

test('shared link uses a stable readable title slug', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'CSPC Tech Fest 2026',
    ]);

    expect($event->share_slug)->toBe('cspc-tech-fest-2026');
    expect(route('events.public.show', $event->share_slug))
        ->toEndWith('/events/cspc-tech-fest-2026');

    $event->update(['title' => 'Renamed Tech Fest']);
    expect($event->fresh()->share_slug)->toBe('cspc-tech-fest-2026');
});

test('events with the same title receive distinct shared links', function () {
    $organization = Organization::factory()->create();
    $first = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Campus Fair',
    ]);
    $second = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Campus Fair',
    ]);

    expect($first->share_slug)->toBe('campus-fair');
    expect($second->share_slug)->toBe('campus-fair-2');
});

test('existing events receive unique readable links during the backfill', function () {
    $organization = Organization::factory()->create();
    $existing = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Campus Fair',
    ]);
    $firstOldEvent = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Campus Fair',
    ]);
    $secondOldEvent = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Campus Fair',
    ]);

    DB::table('events')->whereIn('id', [$firstOldEvent->id, $secondOldEvent->id])
        ->update(['share_slug' => null]);

    $migration = require database_path('migrations/2026_11_11_082953_backfill_event_share_slugs.php');
    $migration->up();

    expect($existing->fresh()->share_slug)->toBe('campus-fair');
    expect($firstOldEvent->fresh()->share_slug)->toBe('campus-fair-2');
    expect($secondOldEvent->fresh()->share_slug)->toBe('campus-fair-3');
});
test('old numeric links redirect signed-in visitors to the readable link', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create();

    $this->actingAs($student, 'student')
        ->get(route('events.public.legacy', $event))
        ->assertRedirect(route('events.public.show', $event->share_slug));
});
test('guest must sign in before viewing a shared event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Direct Shared Social Event',
    ]);

    $this->get(route('events.public.show', $event->share_slug))
        ->assertRedirect(route('login'))
        ->assertSessionHas('url.intended', route('events.public.show', $event->share_slug));
});

test('organization returns to the shared event after signing in', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Direct Shared Social Event',
    ]);

    $this->get(route('events.public.show', $event->share_slug))
        ->assertRedirect(route('login'));

    $this->post(route('login'), [
        'email' => $organization->email,
        'password' => 'password',
    ])->assertRedirect(route('events.public.show', $event->share_slug));

    $this->assertAuthenticatedAs($organization, 'organization');

    $this->get(route('events.public.show', $event->share_slug))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->where('event.data.id', $event->id)
            ->where('event.data.title', 'Direct Shared Social Event')
            ->where('event.data.share_url', route('events.public.show', $event->share_slug))
        );
});

test('authenticated student cannot view a draft event via shared event link', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->draft()->create([
        'organization_id' => $organization->id,
    ]);

    $this->actingAs($student, 'student')
        ->get(route('events.public.show', $event->share_slug))
        ->assertNotFound();
});

test('authenticated student can view public event link', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
    ]);

    $this->actingAs($student, 'student')
        ->get(route('events.public.show', $event->share_slug))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->where('event.data.id', $event->id)
        );
});

test('google oauth redirect captures custom redirect parameter into session intended', function () {
    $targetUrl = '/events/campus-fair';

    $response = $this->get('/auth/google/student/redirect?redirect='.urlencode($targetUrl));

    $response->assertRedirect();
    expect(session('url.intended'))->toBe($targetUrl);
});
