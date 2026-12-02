<?php

use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\SportTeamMember;
use App\Models\Student;
use App\Support\CspcIntramuralsRules;
use App\Support\SportQualificationService;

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
            ->where('participantLabel', 'Team')
            ->has('departmentOptions', 7)
            ->where('showDepartmentField', true)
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
        ])
        ->assertRedirect();

    $team = $sportEvent->teams()->first();
    expect($team)->not->toBeNull();
    expect($team->name)->toBe('CCS Titans');

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $team]), [
            'name' => 'CCS Tech Titans',
            'department' => 'CCS',
        ])
        ->assertRedirect();

    expect($team->fresh()->name)->toBe('CCS Tech Titans');
    expect($team->fresh()->seed)->toBeNull();

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.tournament.teams.destroy', [$event, $sportEvent, $team]))
        ->assertRedirect();

    expect($sportEvent->teams()->count())->toBe(0);
});

test('organization can link registered students to teams without reusing them', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization);
    $sportEvent = $event->sportEvents->first();
    $students = Student::factory()->count(3)->create();

    foreach ($students as $student) {
        EventRegistration::factory()->create([
            'event_id' => $event->id,
            'student_id' => $student->id,
            'status' => 'registered',
        ]);
    }

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'CCS Titans',
            'student_ids' => [$students[0]->id, $students[1]->id],
        ])
        ->assertRedirect();

    $team = $sportEvent->teams()->with('students')->firstOrFail();
    expect($team->students->modelKeys())->toBe([$students[0]->id, $students[1]->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'CEA Challengers',
            'student_ids' => [$students[1]->id, $students[2]->id],
        ])
        ->assertSessionHasErrors('student_ids');

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $team]), [
            'name' => 'CCS Tech Titans',
            'student_ids' => [$students[2]->id],
        ])
        ->assertRedirect();

    expect($team->fresh('students')->students->modelKeys())->toBe([$students[2]->id]);
});

test('organization adds a registered student as an individual participant', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament(
        $organization,
        ['format' => 'individual'],
        ['allowed_departments' => ['CCS', 'CEA']],
    );
    $sportEvent = $event->sportEvents->first();
    $student = Student::factory()->create([
        'name' => 'Alex Runner',
        'department' => 'CCS',
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'student_id' => $student->id,
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $participant = $sportEvent->teams()->with('students')->firstOrFail();
    expect($participant->name)->toBe('Alex Runner')
        ->and($participant->department)->toBe('CCS')
        ->and($participant->students->modelKeys())->toBe([$student->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'student_id' => $student->id,
        ])
        ->assertSessionHasErrors('student_id');
});

test('organization can add an individual participant by just typing their name without an account', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament(
        $organization,
        ['format' => 'individual'],
        ['allowed_departments' => ['CCS', 'CEA']],
    );
    $sportEvent = $event->sportEvents->first();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Maria Clara',
            'department' => 'CEA',
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $participant = $sportEvent->teams()->with('students')->firstOrFail();
    expect($participant->name)->toBe('Maria Clara')
        ->and($participant->department)->toBe('CEA')
        ->and($participant->students)->toBeEmpty();
});

test('organization cannot add individual participant without name or student account', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['format' => 'individual']);
    $sportEvent = $event->sportEvents->first();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => '',
            'student_id' => null,
        ])
        ->assertSessionHasErrors('name');
});

test('organization can update an individual participant between custom name and linked student', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament(
        $organization,
        ['format' => 'individual'],
        ['allowed_departments' => ['CCS', 'CEA']],
    );
    $sportEvent = $event->sportEvents->first();

    // Start with custom typed name
    $participant = $sportEvent->teams()->create([
        'name' => 'John Guest',
        'department' => 'CCS',
    ]);

    $student = Student::factory()->create([
        'name' => 'Sarah Connor',
        'department' => 'CEA',
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    // Update to mention / link student account
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $participant]), [
            'student_id' => $student->id,
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($participant->fresh('students')->name)->toBe('Sarah Connor')
        ->and($participant->fresh('students')->department)->toBe('CEA')
        ->and($participant->fresh('students')->students->pluck('id')->all())->toBe([$student->id]);

    // Update back to custom typed name
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $participant]), [
            'name' => 'Custom Solo Player',
            'department' => 'CCS',
            'student_id' => null,
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($participant->fresh('students')->name)->toBe('Custom Solo Player')
        ->and($participant->fresh('students')->department)->toBe('CCS')
        ->and($participant->fresh('students')->students)->toBeEmpty();
});

test('single eligible department is assigned without a department input', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament(
        $organization,
        ['format' => 'team'],
        ['allowed_departments' => ['CCS']],
    );
    $sportEvent = $event->sportEvents->first();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Blue Eagles',
        ])
        ->assertRedirect();

    expect($sportEvent->teams()->firstOrFail()->department)->toBe('CCS');
});

test('organization can generate round robin fixtures', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament(
        $organization,
        ['bracket_format' => 'round_robin'],
        [
            'start_datetime' => now()->addDay()->format('Y-m-d 08:00:00'),
            'end_datetime' => now()->addDays(2)->format('Y-m-d 18:00:00'),
        ],
    );
    $sportEvent = $event->sportEvents->first();

    SportTeam::factory()->count(4)->create(['sport_event_id' => $sportEvent->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]))
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($sportEvent->matches()->count())->toBe(6);
    expect($sportEvent->matches()->distinct()->count('round'))->toBe(3);
    expect($sportEvent->matches()->whereNotNull('scheduled_at')->count())->toBe(6);
});

test('organizer can schedule a generated matchup from the schedule tab', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament(
        $organization,
        ['bracket_format' => 'round_robin'],
        [
            'start_datetime' => now()->addDay()->format('Y-m-d 08:00:00'),
            'end_datetime' => now()->addDays(2)->format('Y-m-d 18:00:00'),
        ],
    );
    $sportEvent = $event->sportEvents->first();
    SportTeam::factory()->count(4)->create(['sport_event_id' => $sportEvent->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]))
        ->assertRedirect();

    $sportEvent->matches()->update(['scheduled_at' => null, 'venue' => null]);
    $match = $sportEvent->matches()->firstOrFail();

    $matchDate = now()->addDay()->format('Y-m-d 10:30:00');

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'scheduled_at' => $matchDate,
            'venue' => 'Court A',
        ])
        ->assertRedirect()
        ->assertSessionDoesntHaveErrors();

    expect($match->fresh()->scheduled_at->format('Y-m-d H:i:s'))->toBe($matchDate)
        ->and($match->fresh()->venue)->toBe('Court A');
});

test('organization finalizes qualification and generates configured playoffs after the event ends', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, [
        'bracket_format' => 'round_robin',
        'playoff_format' => 'single_elimination',
        'playoff_qualifiers' => 4,
    ], [
        'status' => 'completed',
        'start_datetime' => now()->subDays(2),
        'end_datetime' => now()->subDay(),
    ]);
    $sportEvent = $event->sportEvents->first();
    SportTeam::factory()->count(4)->create(['sport_event_id' => $sportEvent->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]));

    $sportEvent->matches()
        ->where('phase', SportMatch::PHASE_ROUND_ROBIN)
        ->get()
        ->each(fn (SportMatch $match) => $match->update([
            'status' => SportMatch::STATUS_COMPLETED,
            'home_score' => 1,
            'away_score' => 0,
        ]));

    $qualifiedIds = collect(app(SportQualificationService::class)
        ->preview($sportEvent->fresh())['standings'])
        ->take(4)
        ->pluck('team_id')
        ->all();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.qualification.finalize', [$event, $sportEvent]), [
            'qualified_team_ids' => $qualifiedIds,
        ])
        ->assertRedirect()
        ->assertSessionDoesntHaveErrors();

    $this->get(route('organization.events.tournament.show', [$event, $sportEvent]))
        ->assertInertia(fn ($page) => $page->where('canGeneratePlayoffs', true));

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-playoffs', [$event, $sportEvent]))
        ->assertRedirect()
        ->assertSessionDoesntHaveErrors();

    expect($sportEvent->matches()
        ->where('phase', SportMatch::PHASE_WINNERS_BRACKET)
        ->count())->toBe(3);
});

test('sport rankings move from league order to playoff placements after qualification', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, [
        'bracket_format' => 'round_robin',
        'playoff_format' => 'single_elimination',
        'playoff_qualifiers' => 2,
    ]);
    $sport = $event->sportEvents->first();
    [$first, $second, $third] = SportTeam::factory()->count(3)->create(['sport_event_id' => $sport->id])->modelKeys();
    foreach ([[$first, $second], [$first, $third], [$second, $third]] as [$home, $away]) {
        SportMatch::factory()->completed()->create([
            'sport_event_id' => $sport->id,
            'home_team_id' => $home,
            'away_team_id' => $away,
            'phase' => SportMatch::PHASE_ROUND_ROBIN,
        ]);
    }

    $this->actingAs($organization, 'organization');
    $workspace = route('organization.events.tournament.show', [$event, $sport]);
    $this->get($workspace)->assertInertia(fn ($page) => $page
        ->where('sportRankings.sections.0.status', 'provisional')
        ->where('sportRankings.sections.0.rows.0.id', $first)
        ->where('sportRankings.sections.0.rows.0.place', 1)
    );

    $this->post(route('organization.events.tournament.qualification.finalize', [$event, $sport]), [
        'qualified_team_ids' => [$first, $second],
    ])->assertSessionHasNoErrors();
    $this->get($workspace)->assertInertia(fn ($page) => $page
        ->where('sportRankings.sections.0.rows.0.place', null)
        ->where('sportRankings.sections.0.rows.0.note', 'Awaiting playoff placement')
        ->where('sportRankings.sections.0.rows.2.id', $third)
        ->where('sportRankings.sections.0.rows.2.place', 3)
    );

    $this->post(route('organization.events.tournament.generate-playoffs', [$event, $sport]))->assertSessionHasNoErrors();
    $final = $sport->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->sole();
    $this->patch(route('organization.events.tournament.matches.update', [$event, $sport, $final]), [
        'status' => SportMatch::STATUS_COMPLETED,
        'home_score' => 9,
        'away_score' => 10,
    ])->assertSessionHasNoErrors();
    $this->get($workspace)->assertInertia(fn ($page) => $page->reloadOnly('sportRankings', fn ($reload) => $reload
        ->where('sportRankings.sections.0.status', 'final')
        ->where('sportRankings.sections.0.rows.0.id', $second)
        ->where('sportRankings.sections.0.rows.1.id', $first)
        ->where('sportRankings.sections.0.rows.2.id', $third)
    ));
});

test('round robin sport rankings show shared places for tied match points', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization);
    $sport = $event->sportEvents->first();
    [$home, $away] = SportTeam::factory()->count(2)->create(['sport_event_id' => $sport->id])->modelKeys();
    SportMatch::factory()->completed(10, 10)->create([
        'sport_event_id' => $sport->id,
        'home_team_id' => $home,
        'away_team_id' => $away,
        'phase' => SportMatch::PHASE_ROUND_ROBIN,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sport]))
        ->assertInertia(fn ($page) => $page
            ->where('sportRankings.sections.0.status', 'final')
            ->where('sportRankings.sections.0.rows.0.place', 1)
            ->where('sportRankings.sections.0.rows.0.place_end', 2)
            ->where('sportRankings.sections.0.rows.0.metric', 1)
            ->where('sportRankings.sections.0.rows.1.place', 1)
            ->where('sportRankings.sections.0.rows.1.place_end', 2)
        );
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
    $final = $sportEvent->matches()->where('round', 2)->firstOrFail();
    expect($final->home_team_id === $playable->home_team_id
        || $final->away_team_id === $playable->home_team_id)->toBeTrue();
});

test('organization can draw and correct unscheduled bracket results after the event ends', function (string $status, bool $manual) {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, [
        'bracket_format' => 'single_elimination',
        'schedule_start_time' => '09:00',
        'schedule_end_time' => '09:30',
        'match_duration_minutes' => 60,
    ], [
        'status' => $status,
        'start_datetime' => now()->subDays(2),
        'end_datetime' => now()->subDay(),
    ]);
    $sport = $event->sportEvents->sole();
    [$first, $second, $third] = SportTeam::factory()->count(3)->for($sport)->create()->modelKeys();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sport]))
        ->assertInertia(fn ($page) => $page->where('canGenerateFixtures', true)->has('manualFixtureSetups', 1));

    $this->post(route('organization.events.tournament.generate-fixtures', [$event, $sport]), $manual ? [
        'matchups' => [
            ['home_team_id' => $first, 'away_team_id' => $second],
            ['home_team_id' => $third, 'away_team_id' => null],
        ],
    ] : [])->assertSessionHasNoErrors()->assertSessionHas('toast_warning');

    $match = $sport->matches()->where('round', 1)->whereNotNull('away_team_id')->sole();
    $final = $sport->matches()->where('round', 2)->sole();
    $matchUrl = route('organization.events.tournament.matches.update', [$event, $sport, $match]);
    $this->patch($matchUrl, ['scheduled_at' => now()->addDay()->toDateTimeString()])->assertSessionHasErrors('scheduled_at');
    $this->patch($matchUrl, ['status' => SportMatch::STATUS_IN_PROGRESS])->assertSessionHasNoErrors();
    expect($match->refresh()->scheduled_at)->toBeNull();

    $this->patch($matchUrl, [
        'status' => SportMatch::STATUS_COMPLETED,
        'score_mode' => 'direct',
        'home_score' => 50,
        'away_score' => 40,
    ])->assertSessionHasNoErrors();
    expect([$final->refresh()->home_team_id, $final->away_team_id])->toContain($match->home_team_id);

    $this->patch($matchUrl, [
        'status' => SportMatch::STATUS_COMPLETED,
        'score_mode' => 'direct',
        'correct_completed' => true,
        'result_revision' => $match->refresh()->resultRevision(),
        'home_score' => 40,
        'away_score' => 50,
    ])->assertSessionHasNoErrors();
    expect([$final->refresh()->home_team_id, $final->away_team_id])->toContain($match->away_team_id)
        ->and($match->fresh()->scheduled_at)->toBeNull()
        ->and($event->fresh()->status)->toBe($status);
})->with([
    'manual draw after completion' => ['completed', true],
    'generated draw before lifecycle sync' => ['published', false],
]);

test('manual elimination puts the chosen bye after all opening pairs and advances the results', function (string $format) {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => $format]);
    $sport = $event->sportEvents->first();
    $teams = collect(['BUHI', 'CHS', 'CAS', 'CEA', 'CTHBM', 'CCS', 'CTDE'])
        ->mapWithKeys(fn (string $name): array => [$name => SportTeam::factory()->create(['sport_event_id' => $sport->id, 'name' => $name])->id]);
    $pairings = [
        ['home_team_id' => $teams['BUHI'], 'away_team_id' => $teams['CHS']],
        ['home_team_id' => $teams['CAS'], 'away_team_id' => $teams['CEA']],
        ['home_team_id' => $teams['CTHBM'], 'away_team_id' => $teams['CCS']],
        ['home_team_id' => $teams['CTDE'], 'away_team_id' => null],
    ];
    $workspace = route('organization.events.tournament.show', [$event, $sport]);
    $generate = route('organization.events.tournament.generate-fixtures', [$event, $sport]);

    $draft = $this->actingAs($organization, 'organization')->get($workspace)->inertiaProps('manualFixtureSetups.0');
    expect($draft['format'])->toBe('elimination')
        ->and(array_column($draft['matchups'], 'bye_slot'))->toBe([null, null, null, 'away']);

    $this->post($generate, ['matchups' => [$pairings[3], ...array_slice($pairings, 0, 3)]])
        ->assertSessionHasErrors('fixtures');
    expect($sport->matches()->exists())->toBeFalse();

    $this->post($generate, ['matchups' => $pairings])->assertSessionHasNoErrors();

    $opening = $sport->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->where('round', 1)->orderBy('id')->get();
    expect($opening->map->only(['home_team_id', 'away_team_id'])->all())->toBe($pairings);
    $savedDraft = $this->get($workspace)->inertiaProps('manualFixtureSetups.0.matchups');
    expect($savedDraft)->toBe(array_map(
        fn (array $pair): array => ['bye_slot' => $pair['away_team_id'] === null ? 'away' : null, ...$pair],
        $pairings,
    ));

    [$played, $bye] = [$opening[2], $opening[3]];
    expect($bye->result_type)->toBe(SportMatch::RESULT_BYE)
        ->and($bye->winnerTeamId())->toBe($teams['CTDE']);

    $this->patch(route('organization.events.tournament.matches.update', [$event, $sport, $played]), [
        'home_score' => 21,
        'away_score' => 15,
        'status' => SportMatch::STATUS_COMPLETED,
    ])->assertSessionHasNoErrors();

    $semifinal = $sport->matches()->where('bracket_key', 'W-R2-M2')->firstOrFail();
    expect([$semifinal->home_team_id, $semifinal->away_team_id])->toBe([$teams['CTHBM'], $teams['CTDE']]);
    if ($format === 'double_elimination') {
        $lowerBye = $sport->matches()->where('bracket_key', 'L-R1-M2')->firstOrFail();
        expect($lowerBye->home_team_id)->toBe($teams['CCS'])
            ->and($lowerBye->away_team_id)->toBeNull()
            ->and($lowerBye->result_type)->toBe(SportMatch::RESULT_BYE)
            ->and($sport->matches()->findOrFail($lowerBye->winner_to_match_id)->home_team_id)->toBe($teams['CCS']);
    }
})->with(['single_elimination', 'double_elimination']);

test('an elimination draw after withdrawal uses six teams and advances two opening byes', function (string $format, bool $manual) {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => $format]);
    $sport = $event->sportEvents->sole();
    $teams = SportTeam::factory()->count(7)->for($sport)->create();
    $withdrawn = $teams->last();
    [$first, $second, $third, $fourth, $fifth, $sixth] = $teams->take(6)->modelKeys();
    $workspace = route('organization.events.tournament.show', [$event, $sport]);
    $generate = route('organization.events.tournament.generate-fixtures', [$event, $sport]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.withdraw', [$event, $sport, $withdrawn]))
        ->assertSessionHasNoErrors();

    $response = $this->get($workspace)->assertInertia(fn ($page) => $page
        ->where('canGenerateFixtures', true)
        ->where('eligibleParticipantCount', 6)
        ->where('manualFixtureSetups.0.participant_ids', [$first, $second, $third, $fourth, $fifth, $sixth])
    );
    expect(array_column($response->inertiaProps('manualFixtureSetups.0.matchups'), 'bye_slot'))->toBe(['away', null, 'away', null]);

    $pairings = [
        ['home_team_id' => $first, 'away_team_id' => null],
        ['home_team_id' => $second, 'away_team_id' => $third],
        ['home_team_id' => $fourth, 'away_team_id' => null],
        ['home_team_id' => $fifth, 'away_team_id' => $sixth],
    ];

    if ($manual) {
        $stalePairings = $pairings;
        $stalePairings[0]['home_team_id'] = $withdrawn->id;
        $this->post($generate, ['matchups' => $stalePairings])
            ->assertSessionHasErrors(['fixtures' => 'A selected participant is no longer eligible. Reopen manual matchup setup and review the current draw.']);
        expect($sport->matches()->count())->toBe(0);
    }

    $this->post($generate, $manual ? ['matchups' => $pairings] : [])->assertSessionHasNoErrors();

    $opening = $sport->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->where('round', 1)->orderBy('id')->get();
    expect($opening)->toHaveCount(4)
        ->and($opening->where('result_type', SportMatch::RESULT_NORMAL))->toHaveCount(2)
        ->and($opening->where('result_type', SportMatch::RESULT_BYE))->toHaveCount(2)
        ->and($opening->flatMap(fn (SportMatch $match): array => [$match->home_team_id, $match->away_team_id])->filter()->sort()->values()->all())
        ->toBe([$first, $second, $third, $fourth, $fifth, $sixth]);

    if ($manual) {
        expect($opening->map->only(['home_team_id', 'away_team_id'])->all())->toBe($pairings);
    }

    $byes = $opening->where('result_type', SportMatch::RESULT_BYE)->values();
    expect($byes[0]->winner_to_match_id)->not->toBe($byes[1]->winner_to_match_id);
    foreach ($byes as $bye) {
        $next = $sport->matches()->findOrFail($bye->winner_to_match_id);
        expect($bye->status)->toBe(SportMatch::STATUS_COMPLETED)
            ->and($bye->scheduled_at)->toBeNull()
            ->and($next->{$bye->winner_to_slot.'_team_id'})->toBe($bye->winnerTeamId());
    }
    expect($withdrawn->fresh()->isWithdrawn())->toBeTrue();
})->with([
    'manual single elimination' => ['single_elimination', true],
    'automatic single elimination' => ['single_elimination', false],
    'manual double elimination' => ['double_elimination', true],
    'automatic double elimination' => ['double_elimination', false],
]);

test('round robin pairs only the six eligible teams after withdrawal', function (bool $manual) {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization);
    $sport = $event->sportEvents->sole();
    $teams = SportTeam::factory()->count(7)->for($sport)->create();
    $withdrawn = $teams->last();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.withdraw', [$event, $sport, $withdrawn]))
        ->assertSessionHasNoErrors();

    $matchups = $this->get(route('organization.events.tournament.show', [$event, $sport]))
        ->inertiaProps('manualFixtureSetups.0.matchups');
    expect($matchups)->toHaveCount(15);

    $this->post(route('organization.events.tournament.generate-fixtures', [$event, $sport]), $manual ? ['matchups' => $matchups] : [])
        ->assertSessionHasNoErrors();

    $fixtures = $sport->matches()->get();
    expect($fixtures)->toHaveCount(15)
        ->and($fixtures->flatMap(fn (SportMatch $match): array => [$match->home_team_id, $match->away_team_id])->countBy()->sortKeys()->all())
        ->toBe(array_fill_keys($teams->take(6)->modelKeys(), 5))
        ->and($withdrawn->fresh()->isWithdrawn())->toBeTrue();
})->with(['manual draw' => [true], 'automatic draw' => [false]]);

test('manual match creation and reassignment reject a withdrawn team', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => 'none']);
    $sport = $event->sportEvents->sole();
    [$home, $away, $withdrawn] = SportTeam::factory()->count(3)->for($sport)->create();
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.withdraw', [$event, $sport, $withdrawn]))
        ->assertSessionHasNoErrors();

    $this->post(route('organization.events.tournament.matches.store', [$event, $sport]), [
        'home_team_id' => $withdrawn->id,
        'away_team_id' => $away->id,
    ])->assertSessionHasErrors('home_team_id');
    expect($sport->matches()->exists())->toBeFalse();

    $match = SportMatch::factory()->for($sport)->create(['home_team_id' => $home->id, 'away_team_id' => $away->id, 'scheduled_at' => null]);
    $this->patch(route('organization.events.tournament.matches.update', [$event, $sport, $match]), [
        'away_team_id' => $withdrawn->id,
    ])->assertSessionHasErrors('away_team_id');
    expect($match->fresh()->away_team_id)->toBe($away->id);
});

test('a category with one eligible team cannot draw fixtures', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => 'double_elimination']);
    $sport = $event->sportEvents->sole();
    [$remaining, $withdrawn] = SportTeam::factory()->count(2)->for($sport)->create();
    $otherSport = SportEvent::factory()->for($event)->create(['sport_type' => 'Volleyball']);
    $otherTeam = SportTeam::factory()->for($otherSport)->create(['name' => $withdrawn->name]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.withdraw', [$event, $sport, $withdrawn]))
        ->assertSessionHasNoErrors();
    $this->get(route('organization.events.tournament.show', [$event, $sport]))->assertInertia(fn ($page) => $page
        ->where('canGenerateFixtures', false)
        ->where('eligibleParticipantCount', 1)
        ->has('manualFixtureSetups', 0)
    );
    $this->post(route('organization.events.tournament.generate-fixtures', [$event, $sport]))->assertSessionHasErrors('fixtures');

    expect($otherTeam->fresh()->isWithdrawn())->toBeFalse()
        ->and($remaining->fresh()->isWithdrawn())->toBeFalse()
        ->and($sport->matches()->exists())->toBeFalse();
});

test('an empty withdrawn roster does not block an official table tennis draw', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, [
        'sport_type' => "Table Tennis (Women's)",
        'bracket_format' => 'double_elimination',
    ], ['competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025]);
    $sport = $event->sportEvents->sole();
    [$first, $second, $withdrawn] = SportTeam::factory()->count(3)->for($sport)->create();
    $required = CspcIntramuralsRules::getSportParticipantLimits($sport->sport_type)['min_players'];

    foreach ([$first, $second] as $team) {
        foreach (range(1, $required) as $number) {
            $team->memberships()->create(['name' => "Player {$number}"]);
        }
    }

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.withdraw', [$event, $sport, $withdrawn]))
        ->assertSessionHasNoErrors();
    $this->post(route('organization.events.tournament.generate-fixtures', [$event, $sport]))->assertSessionHasNoErrors();

    expect($sport->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->count())->toBe(1)
        ->and($withdrawn->fresh()->isWithdrawn())->toBeTrue();
});

test('a saved manual match is forfeited when the missing opponent is assigned', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => 'none']);
    $sport = $event->sportEvents->sole();
    [$withdrawn, $opponent] = SportTeam::factory()->count(2)->for($sport)->create();
    $match = SportMatch::factory()->for($sport)->create(['home_team_id' => $withdrawn->id, 'away_team_id' => null, 'scheduled_at' => null]);
    $args = [$event, $sport];
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.withdraw', [...$args, $withdrawn]))->assertSessionHasNoErrors();

    expect($match->fresh()->status)->toBe(SportMatch::STATUS_SCHEDULED);
    $this->patch(route('organization.events.tournament.matches.update', [...$args, $match]), ['status' => SportMatch::STATUS_IN_PROGRESS])
        ->assertSessionHasErrors('match');
    $this->patch(route('organization.events.tournament.matches.update', [...$args, $match]), ['away_team_id' => $opponent->id])
        ->assertSessionHasNoErrors();

    expect($match->fresh()->result_type)->toBe(SportMatch::RESULT_FORFEIT)
        ->and($match->fresh()->winnerTeamId())->toBe($opponent->id);
});

test('an existing first-slot bye moves last in the manual draft without changing saved pairings', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => 'single_elimination']);
    $sport = $event->sportEvents->first();
    [$waiting, $first, $second, $third, $fourth, $fifth, $sixth] = SportTeam::factory()->count(7)
        ->create(['sport_event_id' => $sport->id])->modelKeys();
    $legacyPairs = [[$waiting, null], [$first, $second], [$third, $fourth], [$fifth, $sixth]];
    foreach ($legacyPairs as $index => [$home, $away]) {
        SportMatch::factory()->create([
            'sport_event_id' => $sport->id,
            'phase' => SportMatch::PHASE_WINNERS_BRACKET,
            'bracket_key' => 'W-R1-M'.($index + 1),
            'home_team_id' => $home,
            'away_team_id' => $away,
            'status' => $away === null ? SportMatch::STATUS_COMPLETED : SportMatch::STATUS_SCHEDULED,
            'result_type' => $away === null ? SportMatch::RESULT_BYE : SportMatch::RESULT_NORMAL,
            'awarded_winner_team_id' => $away === null ? $home : null,
        ]);
    }
    $openingPairs = fn (): array => $sport->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)
        ->where('round', 1)->orderBy('id')->get()->map(fn (SportMatch $match): array => [$match->home_team_id, $match->away_team_id])->all();

    $draft = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sport]))->inertiaProps('manualFixtureSetups.0');
    $expectedPairs = [[$first, $second], [$third, $fourth], [$fifth, $sixth], [$waiting, null]];
    expect(array_column($draft['matchups'], 'bye_slot'))->toBe([null, null, null, 'away'])
        ->and(array_map(fn (array $pair): array => [$pair['home_team_id'], $pair['away_team_id']], $draft['matchups']))->toBe($expectedPairs)
        ->and($openingPairs())->toBe($legacyPairs);

    $this->post(route('organization.events.tournament.generate-fixtures', [$event, $sport]), [
        'replace' => true,
        'fixture_revision' => $draft['fixture_revision'],
        'matchups' => array_map(fn (array $pair): array => ['home_team_id' => $pair['home_team_id'], 'away_team_id' => $pair['away_team_id']], $draft['matchups']),
    ])->assertSessionHasNoErrors();
    expect($openingPairs())->toBe($expectedPairs);
});

test('manual round robin saves each pair in the selected round and allocates the schedule', function (int $teamCount) {
    $organization = Organization::factory()->create();
    [$event, $sport] = scheduledRoundRobin($organization);
    if ($teamCount === 3) {
        $sport->teams()->firstOrFail()->delete();
    }

    $this->actingAs($organization, 'organization');
    $workspace = route('organization.events.tournament.show', [$event, $sport]);
    $draft = $this->get($workspace)->inertiaProps('manualFixtureSetups.0');
    expect($draft['round_count'])->toBe(3)
        ->and($draft['matchups'])->toHaveCount($teamCount === 3 ? 3 : 6);

    $matchups = collect($draft['matchups'])->map(fn (array $row): array => [
        'home_team_id' => $row['away_team_id'],
        'away_team_id' => $row['home_team_id'],
        'round' => 4 - $row['round'],
    ])->all();
    $this->post(route('organization.events.tournament.generate-fixtures', [$event, $sport]), [
        'matchups' => $matchups,
    ])->assertSessionHasNoErrors()
        ->assertSessionHas('toast_success', 'Manual matchups saved and schedules auto-assigned.');

    $saved = $sport->matches()->orderBy('round')->orderBy('id')->get();
    $orderedMatchups = collect($matchups)->sortBy('round')->values()->all();
    expect($saved->map->only(['home_team_id', 'away_team_id', 'round'])->all())->toBe($orderedMatchups)
        ->and($saved->every(fn (SportMatch $match): bool => $match->scheduled_at !== null
            && in_array($match->venue, ['Court A', 'Court B'], true)
            && $match->phase === SportMatch::PHASE_ROUND_ROBIN))->toBeTrue();
    expect($this->get($workspace)->inertiaProps('manualFixtureSetups.0.matchups'))->toBe($orderedMatchups);
})->with([3, 4]);

test('manual fixture replacement needs a current confirmation and is blocked after play starts', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => 'single_elimination']);
    $sport = $event->sportEvents->first();
    SportTeam::factory()->count(3)->create(['sport_event_id' => $sport->id]);

    $this->actingAs($organization, 'organization');
    $generate = route('organization.events.tournament.generate-fixtures', [$event, $sport]);
    $workspace = route('organization.events.tournament.show', [$event, $sport]);
    $this->post($generate)->assertSessionHasNoErrors();
    $draft = $this->get($workspace)->inertiaProps('manualFixtureSetups.0');
    $matchups = collect($draft['matchups'])->map(fn (array $row): array => collect($row)->except('bye_slot')->all())->all();
    $ids = $sport->matches()->pluck('id')->all();

    $this->post($generate, ['matchups' => $matchups])->assertSessionHasErrors('fixtures');
    $this->post($generate, [
        'matchups' => $matchups,
        'replace' => true,
        'fixture_revision' => str_repeat('0', 64),
    ])->assertSessionHasErrors('fixtures');
    expect($sport->matches()->pluck('id')->all())->toBe($ids);

    $this->post($generate, [
        'matchups' => $matchups,
        'replace' => true,
        'fixture_revision' => $draft['fixture_revision'],
    ])->assertSessionHasNoErrors();
    $replacementIds = $sport->matches()->pluck('id')->all();
    expect(array_intersect($ids, $replacementIds))->toBe([]);

    $revision = $this->get($workspace)->inertiaProps('manualFixtureSetups.0.fixture_revision');
    $sport->matches()->where('bracket_key', 'W-R1-M2')->update(['status' => SportMatch::STATUS_IN_PROGRESS]);
    $this->post($generate, [
        'matchups' => $matchups,
        'replace' => true,
        'fixture_revision' => $revision,
    ])->assertSessionHasErrors('fixtures');
    expect($sport->matches()->pluck('id')->all())->toBe($replacementIds)
        ->and($this->get($workspace)->inertiaProps('manualFixtureSetups'))->toBe([]);
});

test('invalid or unauthorized manual round robin submissions preserve the fixtures', function () {
    $organization = Organization::factory()->create();
    [$event, $sport] = scheduledRoundRobin($organization);
    $generate = route('organization.events.tournament.generate-fixtures', [$event, $sport]);
    $this->actingAs($organization, 'organization')->post($generate)->assertSessionHasNoErrors();
    $draft = $this->get(route('organization.events.tournament.show', [$event, $sport]))->inertiaProps('manualFixtureSetups.0');
    $matchups = $draft['matchups'];
    $foreignTeam = SportTeam::factory()->create();
    $originalIds = $sport->matches()->pluck('id')->all();
    $invalidMatchups = [
        array_slice($matchups, 1),
        array_replace($matchups, [0 => $matchups[1]]),
        array_replace($matchups, [0 => [...$matchups[0], 'home_team_id' => $foreignTeam->id]]),
        array_replace($matchups, [0 => [...$matchups[0], 'round' => 2]]),
    ];

    foreach ($invalidMatchups as $invalid) {
        $this->post($generate, [
            'matchups' => $invalid,
            'replace' => true,
            'fixture_revision' => $draft['fixture_revision'],
        ])->assertSessionHasErrors('fixtures');
    }
    $this->post($generate, ['matchups' => [['round' => 1]]])
        ->assertSessionHasErrors(['matchups.0.home_team_id', 'matchups.0.away_team_id']);
    $this->actingAs(Organization::factory()->create(), 'organization')
        ->post($generate, ['matchups' => $matchups])->assertForbidden();

    expect($sport->matches()->pluck('id')->all())->toBe($originalIds);
});

test('a manual draw is saved when auto scheduling cannot fit it', function () {
    $organization = Organization::factory()->create();
    [$event, $sport] = scheduledRoundRobin($organization, [
        'schedule_start_time' => '08:00',
        'schedule_end_time' => '08:30',
    ]);
    $this->actingAs($organization, 'organization');
    $draft = $this->get(route('organization.events.tournament.show', [$event, $sport]))
        ->inertiaProps('manualFixtureSetups.0');

    $this->post(route('organization.events.tournament.generate-fixtures', [$event, $sport]), [
        'matchups' => $draft['matchups'],
    ])->assertSessionHasNoErrors()
        ->assertSessionHas('toast_warning', fn (string $message): bool => str_contains($message, 'Manual matchups saved, but scheduling failed'));

    expect($sport->matches()->whereNull('scheduled_at')->count())->toBe(6);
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

    $workspace = route('organization.events.tournament.show', [$event, $sportEvent]);
    $this->get($workspace)->assertInertia(fn ($page) => $page
        ->where('sportRankings.sections.0.status', 'empty')
    );

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'home_score' => 10,
            'away_score' => 8,
            'status' => SportMatch::STATUS_COMPLETED,
        ])
        ->assertRedirect();

    expect($match->fresh()->home_score)->toBe(10);
    expect($match->fresh()->winnerTeamId())->toBe($home->id);
    $this->get($workspace)->assertInertia(fn ($page) => $page
        ->where('sportRankings.sections.0.status', 'provisional')
        ->where('sportRankings.sections.0.rows.0.id', $home->id)
        ->where('sportRankings.sections.0.rows.0.metric', 3)
    );
});

test('organization can start and update a live score', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => 'round_robin']);
    $sportEvent = $event->sportEvents->first();
    $home = SportTeam::factory()->create(['sport_event_id' => $sportEvent->id]);
    $away = SportTeam::factory()->create(['sport_event_id' => $sportEvent->id]);
    $match = SportMatch::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'home_team_id' => $home->id,
        'away_team_id' => $away->id,
        'status' => SportMatch::STATUS_SCHEDULED,
        'scheduled_at' => null,
    ]);

    expect($match->scheduled_at)->toBeNull();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_IN_PROGRESS,
        ])
        ->assertRedirect();

    expect($match->fresh()->status)->toBe(SportMatch::STATUS_IN_PROGRESS)
        ->and($match->fresh()->scheduled_at)->not->toBeNull()
        ->and($match->fresh()->home_score)->toBeNull()
        ->and($match->fresh()->away_score)->toBeNull();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_IN_PROGRESS,
            'home_score' => 7,
            'away_score' => 5,
        ])
        ->assertSessionHasErrors('status');

    expect($match->fresh()->home_score)->toBeNull()
        ->and($match->fresh()->away_score)->toBeNull();
});

test('single elimination game cannot finish tied', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => 'single_elimination']);
    $sportEvent = $event->sportEvents->first();
    $home = SportTeam::factory()->create(['sport_event_id' => $sportEvent->id]);
    $away = SportTeam::factory()->create(['sport_event_id' => $sportEvent->id]);
    $match = SportMatch::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'home_team_id' => $home->id,
        'away_team_id' => $away->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'home_score' => 10,
            'away_score' => 10,
        ])
        ->assertSessionHasErrors('away_score');

    expect($match->fresh()->status)->toBe(SportMatch::STATUS_SCHEDULED);
});

test('round robin draw policy can require a winner', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, [
        'bracket_format' => 'round_robin',
        'allow_draws' => false,
    ]);
    $sportEvent = $event->sportEvents->first();
    $home = SportTeam::factory()->create(['sport_event_id' => $sportEvent->id]);
    $away = SportTeam::factory()->create(['sport_event_id' => $sportEvent->id]);
    $match = SportMatch::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'home_team_id' => $home->id,
        'away_team_id' => $away->id,
        'phase' => SportMatch::PHASE_ROUND_ROBIN,
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'home_score' => 5,
            'away_score' => 5,
        ])
        ->assertSessionHasErrors('away_score');

    $sportEvent->update(['allow_draws' => true]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'home_score' => 5,
            'away_score' => 5,
        ])
        ->assertSessionDoesntHaveErrors();

    expect($match->fresh()->winnerTeamId())->toBeNull();
});

test('organization awards a scoreless forfeit and advances the winner', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['bracket_format' => 'single_elimination']);
    $sportEvent = $event->sportEvents->first();
    SportTeam::factory()->count(4)->create(['sport_event_id' => $sportEvent->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]));

    $match = $sportEvent->matches()
        ->where('phase', SportMatch::PHASE_WINNERS_BRACKET)
        ->where('round', 1)
        ->firstOrFail();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'result_type' => SportMatch::RESULT_FORFEIT,
            'awarded_winner_team_id' => $match->home_team_id,
        ])
        ->assertRedirect()
        ->assertSessionDoesntHaveErrors();

    $match->refresh();
    $nextMatch = SportMatch::query()->findOrFail($match->winner_to_match_id);

    expect($match->home_score)->toBeNull()
        ->and($match->away_score)->toBeNull()
        ->and($match->winnerTeamId())->toBe($match->home_team_id)
        ->and(in_array($match->home_team_id, [
            $nextMatch->home_team_id,
            $nextMatch->away_team_id,
        ], true))->toBeTrue();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'result_type' => SportMatch::RESULT_FORFEIT,
            'awarded_winner_team_id' => $match->away_team_id,
        ])
        ->assertSessionHasErrors('awarded_winner_team_id');

    expect($match->fresh()->winnerTeamId())->toBe($match->home_team_id);
});

test('organization awards forfeit win in athletics matches without score details validation failure', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, [
        'sport_type' => "Athletics (Men's)",
        'bracket_format' => 'single_elimination',
    ]);
    $sportEvent = $event->sportEvents->first();
    $teams = SportTeam::factory()->count(2)->create([
        'sport_event_id' => $sportEvent->id,
    ]);

    $match = $sportEvent->matches()->create([
        'round' => 1,
        'phase' => SportMatch::PHASE_WINNERS_BRACKET,
        'bracket_key' => '800m-W-R1-M1',
        'status' => SportMatch::STATUS_SCHEDULED,
        'home_team_id' => $teams[0]->id,
        'away_team_id' => $teams[1]->id,
        'score_details' => [
            'discipline' => '800m',
            'mode' => 'time',
        ],
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'result_type' => SportMatch::RESULT_FORFEIT,
            'awarded_winner_team_id' => $match->home_team_id,
            'home_score' => null,
            'away_score' => null,
        ])
        ->assertRedirect()
        ->assertSessionDoesntHaveErrors();

    $match->refresh();
    expect($match->status)->toBe(SportMatch::STATUS_COMPLETED)
        ->and($match->result_type)->toBe(SportMatch::RESULT_FORFEIT)
        ->and($match->awarded_winner_team_id)->toBe($match->home_team_id)
        ->and($match->winnerTeamId())->toBe($match->home_team_id)
        ->and($match->score_details['discipline'] ?? null)->toBe('800m');
});

test('playoffs are blocked until qualification is explicitly finalized', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, [
        'playoff_format' => 'single_elimination',
        'playoff_qualifiers' => 2,
    ]);
    $sportEvent = $event->sportEvents->first();
    SportTeam::factory()->count(4)->create(['sport_event_id' => $sportEvent->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]));

    $sportEvent->matches()->update([
        'status' => SportMatch::STATUS_COMPLETED,
        'home_score' => 1,
        'away_score' => 0,
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-playoffs', [$event, $sportEvent]))
        ->assertSessionHasErrors('playoffs');

    expect($sportEvent->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->count())
        ->toBe(0);
});

test('organization finalizes and resets top two qualification seeds', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, [
        'playoff_format' => 'single_elimination',
        'playoff_qualifiers' => 2,
    ]);
    $sportEvent = $event->sportEvents->first();
    SportTeam::factory()->count(4)->create(['sport_event_id' => $sportEvent->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]));

    $sportEvent->matches()->get()->each(
        fn (SportMatch $match) => $match->update([
            'status' => SportMatch::STATUS_COMPLETED,
            'home_score' => 2,
            'away_score' => 0,
        ]),
    );
    $qualifiedIds = collect(app(SportQualificationService::class)
        ->preview($sportEvent->fresh())['standings'])
        ->take(2)
        ->pluck('team_id')
        ->all();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.qualification.finalize', [$event, $sportEvent]), [
            'qualified_team_ids' => $qualifiedIds,
        ])
        ->assertSessionDoesntHaveErrors();

    expect($sportEvent->fresh()->qualification_finalized_at)->not->toBeNull()
        ->and($sportEvent->teams()->where('qualification_status', 'qualified')->count())->toBe(2)
        ->and($sportEvent->teams()->where('qualification_status', 'eliminated')->count())->toBe(2)
        ->and($sportEvent->teams()->whereIn('id', $qualifiedIds)->orderBy('seed')->pluck('seed')->all())
        ->toBe([1, 2]);

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.tournament.qualification.reset', [$event, $sportEvent]))
        ->assertSessionDoesntHaveErrors();

    expect($sportEvent->fresh()->qualification_finalized_at)->toBeNull()
        ->and($sportEvent->teams()->where('qualification_status', 'pending')->count())->toBe(4)
        ->and($sportEvent->teams()->whereNotNull('seed')->count())->toBe(0);
});

test('withdrawn qualifiers stay withdrawn and their completed games remain in standings', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['playoff_format' => 'single_elimination', 'playoff_qualifiers' => 2]);
    $sport = $event->sportEvents->sole();
    [$withdrawn, $first, $second] = SportTeam::factory()->count(3)->for($sport)->create();

    foreach ([[$withdrawn, $first], [$withdrawn, $second], [$first, $second]] as [$home, $away]) {
        SportMatch::factory()->for($sport)->completed(70, 60)->create([
            'home_team_id' => $home->id,
            'away_team_id' => $away->id,
            'phase' => SportMatch::PHASE_ROUND_ROBIN,
            'scheduled_at' => null,
        ]);
    }

    $args = [$event, $sport];
    $finalize = route('organization.events.tournament.qualification.finalize', $args);
    $this->actingAs($organization, 'organization')
        ->post($finalize, ['qualified_team_ids' => [$withdrawn->id, $first->id]])
        ->assertSessionHasNoErrors();
    $this->post(route('organization.events.tournament.teams.withdraw', [...$args, $withdrawn]))
        ->assertSessionHasNoErrors();

    $this->get(route('organization.events.tournament.show', $args))->assertInertia(fn ($page) => $page
        ->where('canGeneratePlayoffs', false)
        ->where('qualification.provisional_qualified_ids', [$first->id, $second->id])
        ->where('standings.0.team_id', $withdrawn->id)
        ->where('standings.0.played', 2)
        ->where('standings.1.played', 2)
    );
    $this->post(route('organization.events.tournament.generate-playoffs', $args))->assertSessionHasErrors('playoffs');
    $this->delete(route('organization.events.tournament.qualification.reset', $args))->assertSessionHasNoErrors();
    $this->post($finalize, ['qualified_team_ids' => [$withdrawn->id, $first->id]])->assertSessionHasErrors('qualification');
    $this->post($finalize, ['qualified_team_ids' => [$first->id, $second->id]])->assertSessionHasNoErrors();
    $this->post(route('organization.events.tournament.generate-playoffs', $args))->assertSessionHasNoErrors();

    $final = $sport->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->sole();
    expect($withdrawn->fresh()->isWithdrawn())->toBeTrue()
        ->and([$final->home_team_id, $final->away_team_id])->toBe([$first->id, $second->id]);
});

test('manual schedules reject shared student and venue conflicts', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament(
        $organization,
        [
            'bracket_format' => 'none',
            'match_duration_minutes' => 60,
            'minimum_rest_minutes' => 30,
            'schedule_start_time' => '08:00',
            'schedule_end_time' => '18:00',
        ],
        [
            'start_datetime' => '2026-09-10 08:00:00',
            'end_datetime' => '2026-09-10 18:00:00',
        ],
    );
    $sportEvent = $event->sportEvents->first();
    $teams = SportTeam::factory()->count(4)->create(['sport_event_id' => $sportEvent->id]);
    $student = Student::factory()->create();
    $teams[0]->students()->attach($student);
    $teams[2]->students()->attach($student);

    SportMatch::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'home_team_id' => $teams[0]->id,
        'away_team_id' => $teams[1]->id,
        'scheduled_at' => '2026-09-10 10:00:00',
        'venue' => 'Court A',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.matches.store', [$event, $sportEvent]), [
            'home_team_id' => $teams[2]->id,
            'away_team_id' => $teams[3]->id,
            'scheduled_at' => '2026-09-10 10:00:00',
            'venue' => 'Court B',
        ])
        ->assertSessionHasErrors('scheduled_at');

    $teams[2]->students()->detach($student);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.matches.store', [$event, $sportEvent]), [
            'home_team_id' => $teams[2]->id,
            'away_team_id' => $teams[3]->id,
            'scheduled_at' => '2026-09-10 10:00:00',
            'venue' => 'Court A',
        ])
        ->assertSessionHasErrors('scheduled_at');

    expect($sportEvent->matches()->count())->toBe(1);
});

test('fixture regeneration is blocked after a result is recorded', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization);
    $sportEvent = $event->sportEvents->first();
    SportTeam::factory()->count(4)->create(['sport_event_id' => $sportEvent->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]));
    $sportEvent->matches()->firstOrFail()->update([
        'status' => SportMatch::STATUS_COMPLETED,
        'home_score' => 1,
        'away_score' => 0,
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]), [
            'replace' => true,
        ])
        ->assertSessionHasErrors('fixtures');

    expect($sportEvent->matches()->count())->toBe(6);
});

test('fixture regeneration is allowed when existing progress only contains generated byes', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, [
        'bracket_format' => 'single_elimination',
    ]);
    $sportEvent = $event->sportEvents->first();
    SportTeam::factory()->count(5)->create(['sport_event_id' => $sportEvent->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]))
        ->assertSessionHasNoErrors();

    expect($sportEvent->matches()
        ->where('result_type', SportMatch::RESULT_BYE)
        ->exists())->toBeTrue();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]), [
            'replace' => true,
        ])
        ->assertSessionHasNoErrors();

    expect($sportEvent->matches()->count())->toBe(7)
        ->and($sportEvent->matches()
            ->where('round', 2)
            ->where('status', SportMatch::STATUS_COMPLETED)
            ->exists())->toBeFalse();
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

test('organization automatically schedules fixtures on generation when schedule parameters are configured', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament(
        $organization,
        [
            'bracket_format' => 'round_robin',
            'schedule_start_time' => '08:00',
            'schedule_end_time' => '18:00',
            'match_duration_minutes' => 60,
            'schedule_venues' => ['Court A', 'Court B'],
        ],
        [
            'start_datetime' => now()->addDay()->format('Y-m-d 08:00:00'),
            'end_datetime' => now()->addDays(2)->format('Y-m-d 18:00:00'),
        ],
    );
    $sportEvent = $event->sportEvents->first();
    SportTeam::factory()->count(4)->create(['sport_event_id' => $sportEvent->id]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]))
        ->assertRedirect()
        ->assertSessionHas('toast_success', 'Matchup pairings generated and schedules auto-assigned.');

    expect($sportEvent->matches()->count())->toBe(6);
    expect($sportEvent->matches()->whereNotNull('scheduled_at')->count())->toBe(6);
    expect($sportEvent->matches()->whereNotNull('venue')->count())->toBe(6);
});

function scheduledRoundRobin(Organization $organization, array $sportOverrides = []): array
{
    $event = createSportTournament(
        $organization,
        array_merge(['schedule_venues' => ['Court A', 'Court B']], $sportOverrides),
        [
            'start_datetime' => now()->addDay()->format('Y-m-d 08:00:00'),
            'end_datetime' => now()->addDays(2)->format('Y-m-d 18:00:00'),
        ],
    );
    $sportEvent = $event->sportEvents->first();
    SportTeam::factory()->count(4)->create(['sport_event_id' => $sportEvent->id]);

    return [$event, $sportEvent];
}

test('generating fixtures schedules matches with default window when the sport has none configured', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = scheduledRoundRobin($organization, ['schedule_venues' => []]);

    expect($sportEvent->schedule_start_time)->toBeNull();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]))
        ->assertRedirect()
        ->assertSessionHas('toast_success', 'Matchup pairings generated and schedules auto-assigned.');

    expect($sportEvent->matches()->whereNotNull('scheduled_at')->count())->toBe(6);
    expect($sportEvent->matches()->get()->every(
        fn (SportMatch $match): bool => $match->scheduled_at->format('H:i') >= '08:00'
            && $match->scheduled_at->copy()->addMinutes(60)->format('H:i') <= '18:00'
    ))->toBeTrue();
});

test('generating fixtures reports why scheduling failed instead of staying silent', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = scheduledRoundRobin($organization, [
        'schedule_start_time' => '08:00',
        'schedule_end_time' => '08:30',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]))
        ->assertRedirect()
        ->assertSessionHas('toast_warning', fn (string $message): bool => str_contains($message, 'scheduling failed')
            && str_contains($message, 'shorter than a 60-minute match'));

    expect($sportEvent->matches()->count())->toBe(6);
    expect($sportEvent->matches()->whereNotNull('scheduled_at')->count())->toBe(0);
});

test('auto-schedule in fill mode places only unscheduled matches and keeps manual times', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = scheduledRoundRobin($organization);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]));

    $matches = $sportEvent->matches()->orderBy('id')->get();
    $manualTime = $matches[2]->scheduled_at->copy();
    $matches[0]->update(['scheduled_at' => null, 'venue' => null]);
    $matches[1]->update(['scheduled_at' => null, 'venue' => null]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.auto-schedule', [$event, $sportEvent]), ['mode' => 'fill'])
        ->assertRedirect()
        ->assertSessionHas('toast_success', '2 matches were scheduled.');

    expect($matches[0]->fresh()->scheduled_at)->not->toBeNull();
    expect($matches[1]->fresh()->scheduled_at)->not->toBeNull();
    expect($matches[2]->fresh()->scheduled_at->equalTo($manualTime))->toBeTrue();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.auto-schedule', [$event, $sportEvent]), ['mode' => 'fill'])
        ->assertSessionHas('toast_info', 'No pending matches needed scheduling.');
});

test('auto-schedule in reset mode reschedules pending matches but never started or completed ones', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = scheduledRoundRobin($organization);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]));

    $matches = $sportEvent->matches()->orderBy('id')->get();
    $matches[0]->update(['status' => SportMatch::STATUS_COMPLETED]);
    $matches[1]->update(['status' => SportMatch::STATUS_IN_PROGRESS]);
    $lockedTimes = [$matches[0]->scheduled_at->copy(), $matches[1]->scheduled_at->copy()];
    $matches[4]->update(['scheduled_at' => now()->addDays(2)->setTime(17, 0), 'venue' => 'Manual Court']);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.auto-schedule', [$event, $sportEvent]), ['mode' => 'reset'])
        ->assertRedirect()
        ->assertSessionHas('toast_success', '4 matches were scheduled.');

    expect($matches[0]->fresh()->scheduled_at->equalTo($lockedTimes[0]))->toBeTrue();
    expect($matches[1]->fresh()->scheduled_at->equalTo($lockedTimes[1]))->toBeTrue();
    expect($matches[4]->fresh()->venue)->not->toBe('Manual Court');
    expect($sportEvent->matches()->whereNull('scheduled_at')->count())->toBe(0);
});

test('auto-schedule returns the reason and changes nothing when matches cannot fit', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = scheduledRoundRobin($organization);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]));
    $before = $sportEvent->matches()->orderBy('id')->pluck('scheduled_at', 'id')
        ->map(fn ($time) => $time->toIso8601String())->all();

    $sportEvent->update(['schedule_start_time' => '08:00', 'schedule_end_time' => '09:00', 'schedule_venues' => ['Court A']]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.auto-schedule', [$event, $sportEvent]), ['mode' => 'reset'])
        ->assertSessionHasErrors('schedule');

    $after = $sportEvent->matches()->orderBy('id')->pluck('scheduled_at', 'id')
        ->map(fn ($time) => $time->toIso8601String())->all();

    expect($after)->toBe($before);
});

test('organization can update schedule settings and blank venues are dropped', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = scheduledRoundRobin($organization);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.schedule-settings.update', [$event, $sportEvent]), [
            'schedule_start_time' => '09:00',
            'schedule_end_time' => '17:00',
            'match_duration_minutes' => 45,
            'minimum_rest_minutes' => 20,
            'schedule_venues' => ['  Court A ', '', 'Court C'],
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success', 'Schedule settings saved.');

    $sportEvent->refresh();
    expect($sportEvent->schedule_start_time)->toStartWith('09:00')
        ->and($sportEvent->schedule_end_time)->toStartWith('17:00')
        ->and($sportEvent->match_duration_minutes)->toBe(45)
        ->and($sportEvent->minimum_rest_minutes)->toBe(20)
        ->and($sportEvent->schedule_venues)->toBe(['Court A', 'Court C']);
});

test('schedule settings reject an end time before the start and invalid values', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = scheduledRoundRobin($organization);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.schedule-settings.update', [$event, $sportEvent]), [
            'schedule_start_time' => '17:00',
            'schedule_end_time' => '09:00',
            'match_duration_minutes' => 5,
            'minimum_rest_minutes' => -1,
            'schedule_venues' => ['Court A', 'Court A'],
        ])
        ->assertSessionHasErrors([
            'schedule_end_time',
            'match_duration_minutes',
            'minimum_rest_minutes',
            'schedule_venues.0',
        ]);
});

test('scheduling actions on concluded events remain restricted to the managing organization', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = scheduledRoundRobin($organization);
    $payload = [
        'schedule_start_time' => '09:00',
        'schedule_end_time' => '17:00',
        'match_duration_minutes' => 45,
        'minimum_rest_minutes' => 20,
    ];
    $event->update([
        'status' => 'completed',
        'start_datetime' => now()->subDays(3),
        'end_datetime' => now()->subDay(),
    ]);

    $this->actingAs(Organization::factory()->create(), 'organization')
        ->post(route('organization.events.tournament.auto-schedule', [$event, $sportEvent]), ['mode' => 'fill'])
        ->assertForbidden();
    $this->actingAs(Organization::factory()->create(), 'organization')
        ->patch(route('organization.events.tournament.schedule-settings.update', [$event, $sportEvent]), $payload)
        ->assertForbidden();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.schedule-settings.update', [$event, $sportEvent]), $payload)
        ->assertRedirect()->assertSessionHasNoErrors();
    $this->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]))
        ->assertRedirect()->assertSessionHasNoErrors();

    $match = $sportEvent->matches()->firstOrFail();
    $match->update(['scheduled_at' => null]);
    $this->post(route('organization.events.tournament.auto-schedule', [$event, $sportEvent]), ['mode' => 'fill'])
        ->assertRedirect()->assertSessionHas('toast_success', '1 match was scheduled.');

    expect($event->occursOn($match->fresh()->scheduled_at))->toBeTrue();
});
test('organization can fetch competition details for competition categories modal', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, ['sport_type' => 'Volleyball']);

    $response = $this->actingAs($organization, 'organization')
        ->getJson(route('organization.events.competition-details', $event))
        ->assertOk()
        ->assertJsonStructure([
            'id',
            'title',
            'status',
            'sports' => [
                '*' => [
                    'id',
                    'sport_type',
                    'format',
                    'bracket_format',
                    'teams_count',
                    'matches_count',
                    'completed_matches_count',
                ],
            ],
            'cultural_events',
            'declared_teams',
            'overall_department_standings',
            'stats',
        ])
        ->assertJsonPath('overall_department_standings', null);

    expect($response->json('id'))->toBe($event->id);
    expect($response->json('sports.0.sport_type'))->toBe('Volleyball');
});

test('competition details include the selected event overall sports and cultural tally', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament(
        $organization,
        ['sport_type' => "Basketball (Men's)", 'bracket_format' => 'single_elimination'],
        ['competition_kind' => 'sports_and_cultural', 'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025],
    );
    $event->syncDeclaredTeams([
        ['name' => 'Health Sciences', 'code' => 'CHS'],
        ['name' => 'Computer Studies', 'code' => 'CCS'],
    ]);
    $teams = $event->competitionTeams()->get()->keyBy('code');
    $sport = $event->sportEvents->first();
    $champion = $sport->teams()->where('competition_team_id', $teams['CHS']->id)->firstOrFail();
    $sport->update(['champion_team_id' => $champion->id]);

    $contest = CulturalEvent::factory()->create(['event_id' => $event->id, 'cultural_type' => 'Pop Solo']);
    $contest->entries()->createMany([
        ['competition_team_id' => $teams['CCS']->id, 'department' => 'CCS', 'contestant_name' => 'Singer A', 'participation_status' => CulturalEntry::PARTICIPATED, 'rank' => 1],
        ['competition_team_id' => $teams['CHS']->id, 'department' => 'CHS', 'contestant_name' => 'Singer B', 'participation_status' => CulturalEntry::PARTICIPATED, 'rank' => 2],
    ]);
    $contest->update(['finalized_at' => now()]);

    $this->actingAs($organization, 'organization')
        ->getJson(route('organization.events.competition-details', $event))
        ->assertOk()
        ->assertJsonPath('overall_department_standings.event_id', $event->id)
        ->assertJsonPath('overall_department_standings.total_sports', 2)
        ->assertJsonCount(2, 'overall_department_standings.departments')
        ->assertJsonPath('overall_department_standings.departments.0.team_name', 'Health Sciences')
        ->assertJsonPath('overall_department_standings.departments.0.total_points', 29)
        ->assertJsonPath('overall_department_standings.departments.0.gold_medals', 1)
        ->assertJsonPath('overall_department_standings.departments.0.silver_medals', 1)
        ->assertJsonPath('overall_department_standings.departments.0.sports_breakdown.1.sport_type', 'Pop Solo')
        ->assertJsonPath('overall_department_standings.departments.1.team_name', 'Computer Studies')
        ->assertJsonPath('overall_department_standings.departments.1.gold_medals', 1);
});

test('organization cannot fetch competition details of another organization', function () {
    $org1 = Organization::factory()->create();
    $org2 = Organization::factory()->create();
    $event = createSportTournament($org1);

    $this->actingAs($org2, 'organization')
        ->getJson(route('organization.events.competition-details', $event))
        ->assertForbidden();
});

test('organization can open tournament workspace for a subpoint sport with divisions and subpointStandings', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament(
        $organization,
        [
            'sport_type' => "Taekwondo (Men's)",
            'bracket_format' => 'single_elimination',
        ],
        ['competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025],
    );
    $sportEvent = $event->sportEvents->first();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sportEvent]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/tournament')
            ->where('isSubpointSport', true)
            ->has('divisions', 6)
            ->where('divisions.0', '63kg')
            ->has('subpointStandings')
        );
});

test('subpoint sports only generate brackets for locked weight classes', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament(
        $organization,
        [
            'sport_type' => "Arnis (Women's)",
            'bracket_format' => 'single_elimination',
        ],
        ['competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025],
    );
    $sportEvent = $event->sportEvents->first();

    foreach (['56kg', '62kg'] as $weightClass) {
        foreach (['CHS', 'CEA', 'CTHBM', 'CBA'] as $department) {
            $team = SportTeam::factory()->create([
                'sport_event_id' => $sportEvent->id,
                'name' => "{$department} ({$weightClass})",
                'department' => $department,
            ]);
            SportTeamMember::create([
                'sport_team_id' => $team->id,
                'student_id' => Student::factory()->create()->id,
                'name' => "{$department} Athlete",
            ]);
        }
    }

    $generate = fn (array $payload = []) => $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]), $payload);
    $lock = fn (string $weightClass) => $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.roster-lock.store', [$event, $sportEvent]), ['discipline' => $weightClass])
        ->assertSessionHasNoErrors();

    $generate()->assertSessionHasErrors('fixtures');
    expect($sportEvent->matches()->count())->toBe(0);

    $generate(['division' => '56kg'])->assertSessionHasErrors('fixtures');

    $lock('56kg');
    $generate()->assertRedirect()->assertSessionHasNoErrors();

    // 2 semifinals + 1 final, only for the locked class
    expect($sportEvent->matches()->count())->toBe(3);
    $divisions = $sportEvent->matches()->get()->map(fn ($m) => $m->score_details['division'] ?? null)->unique()->values()->all();
    expect($divisions)->toBe(['56kg']);

    $lock('62kg');
    $generate()->assertSessionHasNoErrors();
    expect($sportEvent->matches()->count())->toBe(6);

    $generate()->assertSessionHasErrors('fixtures');

    $generate(['replace' => true, 'division' => '56kg'])->assertSessionHasNoErrors();
    expect($sportEvent->matches()->count())->toBe(6);
});

test('manual combat matchups use the locked weight class roster and replace only its draw', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament(
        $organization,
        ['sport_type' => "Arnis (Women's)", 'bracket_format' => 'single_elimination', 'format' => 'individual'],
        ['competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025],
    );
    $sport = $event->sportEvents->first();
    $eligible = [];
    foreach (['56kg', '62kg'] as $division) {
        foreach (['Athlete A', 'Athlete B', 'TBD', 'Withdrawn'] as $name) {
            $team = SportTeam::factory()->create([
                'sport_event_id' => $sport->id,
                'name' => "{$name} ({$division})",
                'qualification_status' => $name === 'Withdrawn'
                    ? SportTeam::QUALIFICATION_DISQUALIFIED
                    : SportTeam::QUALIFICATION_PENDING,
            ]);
            $team->memberships()->create(['name' => $name]);
            if (str_starts_with($name, 'Athlete')) {
                $eligible[$division][] = $team->id;
            }
        }
    }
    $this->actingAs($organization, 'organization');
    $generate = route('organization.events.tournament.generate-fixtures', [$event, $sport]);
    $workspace = route('organization.events.tournament.show', [$event, $sport]);
    [$home, $away] = $eligible['56kg'];
    $matchups = [['home_team_id' => $home, 'away_team_id' => $away]];

    $this->post($generate, ['division' => '56kg', 'matchups' => $matchups])
        ->assertSessionHasErrors('fixtures');
    $sport->update(['locked_disciplines' => ['56kg' => now()->toISOString(), '62kg' => now()->toISOString()]]);
    $this->post($generate, [
        'division' => '56kg',
        'matchups' => [['home_team_id' => $home, 'away_team_id' => $eligible['62kg'][0]]],
    ])->assertSessionHasErrors('fixtures');
    $this->post($generate, ['division' => '56kg', 'matchups' => $matchups])->assertSessionHasNoErrors();
    $this->post($generate, ['division' => '62kg'])->assertSessionHasNoErrors();

    $other = $sport->matches()->where('bracket_key', '62kg-W-R1-M1')->firstOrFail();
    $other->update(['status' => SportMatch::STATUS_COMPLETED, 'home_score' => 2, 'away_score' => 0]);
    $sport->update(['champion_team_id' => $other->home_team_id]);
    $workspaceResponse = $this->get($workspace);
    $draft = $workspaceResponse->inertiaProps('manualFixtureSetups');
    expect($draft)->toHaveCount(1)
        ->and($draft[0]['participant_ids'])->toBe($eligible['56kg']);
    $sections = collect($workspaceResponse->inertiaProps('sportRankings.sections'))->keyBy('key');
    expect($sections['overall']['status'])->toBe('provisional')
        ->and($sections['56kg']['status'])->toBe('empty')
        ->and($sections['62kg']['status'])->toBe('final')
        ->and($sections['62kg']['rows'][0]['id'])->toBe($other->home_team_id)
        ->and($sections['62kg']['rows'][0]['place'])->toBe(1)
        ->and($sections['62kg']['rows'][0]['participant'])->toBe($other->homeTeam->memberships()->firstOrFail()->name);

    $this->post($generate, [
        'division' => '56kg',
        'matchups' => [['home_team_id' => $away, 'away_team_id' => $home]],
        'replace' => true,
        'fixture_revision' => $draft[0]['fixture_revision'],
    ])->assertSessionHasNoErrors();

    $replacement = $sport->matches()->where('bracket_key', '56kg-W-R1-M1')->firstOrFail();
    expect($replacement->home_team_id)->toBe($away)
        ->and($replacement->away_team_id)->toBe($home)
        ->and($other->fresh()->home_score)->toBe(2)
        ->and($sport->fresh()->champion_team_id)->toBe($other->home_team_id);
});

test('organization can add and update individual participants with division tags', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, [
        'sport_type' => 'Taekwondo',
        'format' => 'individual',
        'bracket_format' => 'single_elimination',
    ]);
    $sportEvent = $event->sportEvents->first();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Juan Dela Cruz (58kg)',
        ])
        ->assertRedirect();

    $team = $sportEvent->teams()->where('name', 'Juan Dela Cruz (58kg)')->first();
    expect($team)->not->toBeNull();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $team]), [
            'name' => 'Juan Dela Cruz (68kg)',
        ])
        ->assertRedirect();

    expect($team->fresh()->name)->toBe('Juan Dela Cruz (68kg)');
});
