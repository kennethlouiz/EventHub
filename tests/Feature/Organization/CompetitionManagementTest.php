<?php

use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Support\EventCompetitionSections;
use App\Support\Venues;

/**
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function competitionUpdatePayload(Event $event, array $overrides = []): array
{
    $competitionKind = array_key_exists('competition_kind', $overrides)
        ? $overrides['competition_kind']
        : ($event->competition_kind ?? 'sports');

    $payload = [
        'title' => $event->title,
        'category' => 'competition',
        'competition_kind' => $competitionKind,
        'status' => $event->status,
        'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
        'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
        'is_featured' => '0',
        'attendance_required' => '1',
    ];

    if (EventCompetitionSections::includesSports('competition', $competitionKind)) {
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
            'allow_draws' => $sport->allow_draws,
            'playoff_format' => $sport->playoff_format,
            'playoff_qualifiers' => $sport->playoff_qualifiers,
        ])->values()->all();

        if ($payload['sports'] === []) {
            $payload['sports'] = [[
                'sport_type' => "Basketball (Men's)",
                'format' => 'team',
                'sport_venue' => null,
                'schedule' => null,
                'officials' => null,
                'bracket_format' => null,
                'allow_draws' => true,
                'playoff_format' => 'none',
                'playoff_qualifiers' => null,
            ]];
        }
    }

    if (EventCompetitionSections::includesCultural('competition', $competitionKind)) {
        $existingCulturals = $event->relationLoaded('culturalEvents')
            ? $event->culturalEvents
            : $event->culturalEvents()->get();

        if ($existingCulturals->isEmpty()) {
            $existingCulturals = collect(array_filter([$event->culturalEvent]));
        }

        $payload['culturals'] = $existingCulturals->map(fn (CulturalEvent $cultural) => [
            'id' => $cultural->id,
            'cultural_type' => $cultural->cultural_type,
            'venue' => $cultural->venue,
            'schedule' => $cultural->schedule,
        ])->values()->all();

        if ($payload['culturals'] === []) {
            $payload['culturals'] = [[
                'cultural_type' => 'Dance',
                'venue' => null,
                'schedule' => null,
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

test('organization can view competitions and sports index', function () {
    $organization = Organization::factory()->create();
    $sportsEvent = Event::factory()->competition('sports')->published()->create([
        'organization_id' => $organization->id,
    ]);
    SportEvent::factory()->create(['event_id' => $sportsEvent->id, 'sport_type' => "Basketball (Men's)"]);
    $culturalEvent = Event::factory()->competition('cultural')->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Cultural Night',
    ]);
    CulturalEvent::factory()->create([
        'event_id' => $culturalEvent->id,
        'cultural_type' => 'Dance',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.sports', ['event' => $culturalEvent->id]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/sports')
            ->where('initialEventId', $culturalEvent->id)
            ->has('tournaments', 1)
            ->has('culturalCompetitions', 1)
            ->where('culturalCompetitions.0.title', 'Cultural Night')
            ->where('culturalCompetitions.0.cultural_types', ['Dance'])
        );

    $otherCompetition = Event::factory()->competition()->published()->create();

    $this->get(route('organization.sports', ['event' => $otherCompetition->id]))
        ->assertOk()->assertInertia(fn ($page) => $page->where('initialEventId', null));
});

test('organization can view competition create form', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.sports.create'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/sports/create')
            ->where('categories', ['competition'])
            ->has('competitionKinds')
            ->has('sportTypes')
            ->has('culturalTypes')
            ->where('venues', Venues::options())
        );
});

test('organization configures round robin draw and playoff rules', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->competition('sports')->create([
        'organization_id' => $organization->id,
    ]);
    $sport = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Basketball (Men's)",
        'bracket_format' => 'round_robin',
    ]);
    $event->load('sportEvents');
    $payload = competitionUpdatePayload($event);
    $payload['sports'][0] = [
        ...$payload['sports'][0],
        'allow_draws' => false,
        'playoff_format' => 'double_elimination',
        'playoff_qualifiers' => 4,
    ];

    $this->actingAs($organization, 'organization')
        ->put(route('organization.sports.update', $event), $payload)
        ->assertRedirect()
        ->assertSessionDoesntHaveErrors();

    $sport->refresh();
    expect($sport->allow_draws)->toBeFalse()
        ->and($sport->playoff_format)->toBe('double_elimination')
        ->and($sport->playoff_qualifiers)->toBe(4);
});

test('organization can create a sports competition', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Intramurals Basketball',
            'category' => 'competition',
            'competition_kind' => 'sports',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'sports' => [[
                'sport_type' => "Basketball (Men's)",
                'format' => 'team',
                'sport_venue' => 'CSPC Gymnasium',
                'bracket_format' => 'single_elimination',
            ]],
        ])
        ->assertRedirect(route('organization.sports'));

    $event = Event::query()->where('title', 'Intramurals Basketball')->first();

    expect($event)->not->toBeNull()
        ->and($event->registration_deadline)->toBeNull();

    $this->assertDatabaseHas('sport_events', [
        'event_id' => $event->id,
        'sport_type' => "Basketball (Men's)",
        'format' => 'team',
        'sport_venue' => 'CSPC Gymnasium',
        'bracket_format' => 'single_elimination',
    ]);

    $this->assertDatabaseMissing('cultural_events', ['event_id' => $event->id]);

    $this->assertDatabaseHas('events', [
        'id' => $event->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'registration_deadline' => null,
    ]);
});

test('SIKLAB ruleset provisions approved templates while generic competitions stay empty', function () {
    $organization = Organization::factory()->create();
    $base = [
        'category' => 'competition',
        'competition_kind' => 'sports_and_cultural',
        'status' => 'draft',
        'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
        'end_datetime' => now()->addWeek()->addDay()->format('Y-m-d H:i:s'),
        'is_featured' => '0',
        'attendance_required' => '1',
        'sports' => [],
        'culturals' => [],
    ];

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            ...$base,
            'title' => 'Generic Competition',
            'sports' => [['sport_type' => "Basketball (Men's)", 'format' => 'team', 'bracket_format' => 'single_elimination']],
            'culturals' => [['cultural_type' => 'Extemporaneous Speaking']],
        ])
        ->assertRedirect(route('organization.sports'));

    $generic = Event::query()->where('title', 'Generic Competition')->firstOrFail();
    expect($generic->competition_ruleset)->toBeNull()
        ->and($generic->sportEvents()->count())->toBe(1)
        ->and($generic->culturalEvents()->count())->toBe(1);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            ...$base,
            'title' => 'SIKLAB 2025',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        ])
        ->assertRedirect(route('organization.sports'));

    $siklab = Event::query()->where('title', 'SIKLAB 2025')->firstOrFail();
    expect($siklab->competition_ruleset)->toBe(Event::RULESET_CSPC_INTRAMURALS_2025)
        ->and($siklab->sportEvents()->where('sport_type', "Sepak Takraw (Men's)")->exists())->toBeTrue()
        ->and($siklab->sportEvents()->where('sport_type', "Sepak Takraw (Women's)")->exists())->toBeFalse()
        ->and($siklab->culturalEvents()->where('cultural_type', 'Dagliang Talumpati')->exists())->toBeTrue();
});

test('competition create ignores registration deadline', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'No Deadline Competition',
            'category' => 'competition',
            'competition_kind' => 'sports',
            'status' => 'draft',
            'registration_deadline' => now()->addDays(3)->format('Y-m-d H:i:s'),
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'sports' => [[
                'sport_type' => "Chess (Men's)",
                'format' => 'individual',
            ]],
        ])
        ->assertRedirect(route('organization.sports'));

    $event = Event::query()->where('title', 'No Deadline Competition')->first();

    expect($event)->not->toBeNull()
        ->and($event->registration_deadline)->toBeNull();
});

test('competition creation fails when start datetime is in the past', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Past Competition',
            'category' => 'competition',
            'competition_kind' => 'sports',
            'status' => 'draft',
            'start_datetime' => now()->subDay()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addDay()->format('Y-m-d H:i:s'),
            'sports' => [[
                'sport_type' => "Chess (Men's)",
                'format' => 'individual',
            ]],
        ])
        ->assertSessionHasErrors(['start_datetime']);
});

test('organization can create a cultural competition', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Cultural Festival',
            'category' => 'competition',
            'competition_kind' => 'cultural',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'culturals' => [
                [
                    'cultural_type' => 'Dance',
                    'venue' => 'CSPC Auditorium',
                ],
                [
                    'cultural_type' => 'Vocal Solo',
                    'venue' => 'CSPC Auditorium',
                ],
            ],
        ])
        ->assertRedirect(route('organization.sports'));

    $event = Event::query()->where('title', 'Cultural Festival')->first();

    expect($event)->not->toBeNull()
        ->and($event->culturalEvents()->count())->toBe(2);

    $this->assertDatabaseHas('cultural_events', [
        'event_id' => $event->id,
        'cultural_type' => 'Dance',
        'venue' => 'CSPC Auditorium',
    ]);

    $this->assertDatabaseHas('cultural_events', [
        'event_id' => $event->id,
        'cultural_type' => 'Vocal Solo',
    ]);

    $this->assertDatabaseMissing('sport_events', ['event_id' => $event->id]);
});

test('organization can create a sports and cultural competition', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Intramurals & Festival',
            'category' => 'competition',
            'competition_kind' => 'sports_and_cultural',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'sports' => [[
                'sport_type' => "Volleyball (Men's)",
                'format' => 'team',
            ]],
            'culturals' => [[
                'cultural_type' => 'Cheerdance',
            ]],
        ])
        ->assertRedirect(route('organization.sports'));

    $event = Event::query()->where('title', 'Intramurals & Festival')->first();

    expect($event)->not->toBeNull();

    $this->assertDatabaseHas('sport_events', ['event_id' => $event->id, 'sport_type' => "Volleyball (Men's)"]);
    $this->assertDatabaseHas('cultural_events', ['event_id' => $event->id, 'cultural_type' => 'Cheerdance']);
});

test('organization can remove sports data when changing to cultural competition', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->competition('sports')->published()->create(['organization_id' => $organization->id]);
    SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Volleyball (Men's)",
        'format' => 'team',
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.sports.update', $event), competitionUpdatePayload($event, [
            'competition_kind' => 'cultural',
            'culturals' => [[
                'cultural_type' => 'Band',
            ]],
        ]))
        ->assertRedirect(route('organization.events.show', $event));

    $this->assertDatabaseMissing('sport_events', ['event_id' => $event->id]);
    $this->assertDatabaseHas('cultural_events', [
        'event_id' => $event->id,
        'cultural_type' => 'Band',
    ]);
});

test('cultural competition rejects sport fields', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Invalid Cultural Event',
            'category' => 'competition',
            'competition_kind' => 'cultural',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'culturals' => [[
                'cultural_type' => 'Dance',
            ]],
            'sports' => [[
                'sport_type' => "Basketball (Men's)",
                'format' => 'team',
            ]],
        ])
        ->assertSessionHasErrors('sports');
});

test('generic cultural competition does not provision SIKLAB templates', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Auto Provisioned Cultural Event',
            'culturals' => [['cultural_type' => 'Extemporaneous Speaking']],
            'category' => 'competition',
            'competition_kind' => 'cultural',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
        ])
        ->assertSessionHasNoErrors();

    $event = Event::where('title', 'Auto Provisioned Cultural Event')->first();
    expect($event->culturalEvents()->count())->toBe(1);
});

test('generic sports competition does not provision SIKLAB templates', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Auto Provisioned Sport Event',
            'sports' => [['sport_type' => "Basketball (Men's)", 'format' => 'team', 'bracket_format' => 'single_elimination']],
            'category' => 'competition',
            'competition_kind' => 'sports',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
        ])
        ->assertSessionHasNoErrors();

    $event = Event::where('title', 'Auto Provisioned Sport Event')->first();
    expect($event->sportEvents()->count())->toBe(1);
});

test('organization can attach multiple sports to one competition', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Multi Sport Intramurals',
            'category' => 'competition',
            'competition_kind' => 'sports',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'sports' => [
                [
                    'sport_type' => "Basketball (Men's)",
                    'format' => 'team',
                    'bracket_format' => 'single_elimination',
                ],
                [
                    'sport_type' => "Volleyball (Men's)",
                    'format' => 'team',
                    'bracket_format' => 'round_robin',
                ],
            ],
        ])
        ->assertRedirect(route('organization.sports'));

    $event = Event::query()->where('title', 'Multi Sport Intramurals')->first();

    expect($event)->not->toBeNull()
        ->and($event->sportEvents()->count())->toBe(2);

    $this->assertDatabaseHas('sport_events', ['event_id' => $event->id, 'sport_type' => "Basketball (Men's)"]);
    $this->assertDatabaseHas('sport_events', ['event_id' => $event->id, 'sport_type' => "Volleyball (Men's)"]);
});

test('competition requires competition kind', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Incomplete Competition',
            'category' => 'competition',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
        ])
        ->assertSessionHasErrors('competition_kind');
});

test('competition edit form loads for sports competitions', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->competition('sports')->published()->create([
        'organization_id' => $organization->id,
    ]);
    SportEvent::factory()->create(['event_id' => $event->id]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.sports.edit', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/sports/edit')
            ->where('event.data.id', $event->id)
        );
});

test('events edit redirects competitions to sports edit', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->competition('sports')->published()->create([
        'organization_id' => $organization->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.edit', $event))
        ->assertRedirect(route('organization.sports.edit', $event));
});

test('events store rejects competition category', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Should Fail',
            'category' => 'competition',
            'competition_kind' => 'sports',
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(4)->format('Y-m-d H:i:s'),
            'sports' => [[
                'sport_type' => "Basketball (Men's)",
                'format' => 'team',
            ]],
        ])
        ->assertSessionHasErrors('category');
});

test('organization cannot edit another organizations competition', function () {
    $organization = Organization::factory()->create();
    $other = Organization::factory()->create();
    $event = Event::factory()->competition('sports')->create(['organization_id' => $other->id]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.sports.update', $event), competitionUpdatePayload($event, [
            'title' => 'Hijacked',
        ]))
        ->assertForbidden();

    expect($event->fresh()->title)->not->toBe('Hijacked');
});

test('SIKLAB ruleset accepts each competition mode and provisions only the chosen side', function (string $kind, bool $sports, bool $cultural) {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'SIKLAB '.$kind,
            'category' => 'competition',
            'competition_kind' => $kind,
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
            'status' => 'draft',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addDay()->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'sports' => [],
            'culturals' => [],
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('organization.sports'));

    $event = Event::query()->where('title', 'SIKLAB '.$kind)->firstOrFail();

    expect($event->competition_kind)->toBe($kind)
        ->and($event->sportEvents()->exists())->toBe($sports)
        ->and($event->culturalEvents()->exists())->toBe($cultural);
})->with([
    'sports only' => ['sports', true, false],
    'cultural only' => ['cultural', false, true],
    'sports and cultural' => ['sports_and_cultural', true, true],
]);

test('competition mode cannot be narrowed when the removed side has matches', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->competition('sports_and_cultural')->published()->create(['organization_id' => $organization->id]);
    $sport = SportEvent::factory()->create(['event_id' => $event->id, 'sport_type' => "Volleyball (Men's)", 'format' => 'team']);
    SportMatch::factory()->create(['sport_event_id' => $sport->id]);
    CulturalEvent::factory()->create(['event_id' => $event->id, 'cultural_type' => 'Band']);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.sports.update', $event), competitionUpdatePayload($event, [
            'competition_kind' => 'cultural',
        ]))
        ->assertSessionHasErrors('competition_kind');

    expect($event->sportEvents()->count())->toBe(1);
});

test('organization can select specific SIKLAB categories and overall scoring mode', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Selective SIKLAB 2025',
            'category' => 'competition',
            'competition_kind' => 'sports_and_cultural',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
            'overall_scoring_mode' => Event::SCORING_MODE_MEDALS,
            'enforce_template_selection' => '1',
            'selected_sports' => [
                "Basketball (Men's)",
                "Chess (Women's)",
            ],
            'selected_culturals' => [
                'Pop Solo',
                'Hip Hop Dance',
            ],
            'status' => 'published',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addDays(2)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'sports' => [],
            'culturals' => [],
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('organization.sports'));

    $event = Event::query()->where('title', 'Selective SIKLAB 2025')->firstOrFail();

    expect($event->competition_ruleset)->toBe(Event::RULESET_CSPC_INTRAMURALS_2025)
        ->and($event->overall_scoring_mode)->toBe(Event::SCORING_MODE_MEDALS)
        ->and($event->sportEvents()->pluck('sport_type')->all())->toEqualCanonicalizing([
            "Basketball (Men's)",
            "Chess (Women's)",
        ])
        ->and($event->culturalEvents()->pluck('cultural_type')->all())->toEqualCanonicalizing([
            'Pop Solo',
            'Hip Hop Dance',
        ]);
});

test('SIKLAB ruleset requires at least one selected category when template selection is enforced', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Empty Selection SIKLAB',
            'category' => 'competition',
            'competition_kind' => 'sports_and_cultural',
            'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
            'enforce_template_selection' => '1',
            'selected_sports' => [],
            'selected_culturals' => [],
            'status' => 'draft',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addDays(2)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertSessionHasErrors(['selected_sports', 'selected_culturals']);
});
