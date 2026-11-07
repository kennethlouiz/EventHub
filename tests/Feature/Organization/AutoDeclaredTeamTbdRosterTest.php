<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\Student;
use App\Support\BadmintonTeamTieConverter;
use App\Support\CspcIntramuralsRules;
use App\Support\DeclaredTeamRosterService;
use App\Support\SportFixtureGenerator;

test('auto-adds declared teams as sport teams with TBD player slots up to min_players for team sports', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'Department of Computer Studies', 'code' => 'DCS'],
        ['name' => 'Department of Engineering', 'code' => 'DOE'],
        ['name' => 'Department of Education', 'code' => 'COE'],
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
        'bracket_format' => 'single_elimination',
    ]);

    DeclaredTeamRosterService::provisionTeamsForSport($sportEvent);

    // Verify all 3 declared teams exist as SportTeams
    expect($sportEvent->teams()->count())->toBe(3);

    foreach ($sportEvent->teams as $team) {
        // Basketball min_players defaults to 5
        expect($team->memberships()->count())->toBe(5);
        expect($team->memberships()->where('name', 'TBD')->count())->toBe(5);
        expect($team->memberships()->whereNull('student_id')->count())->toBe(5);
    }
});

test('organizer can load tournament show page with auto-declared teams and TBD rosters rendered', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'Department of Computer Studies', 'code' => 'DCS'],
        ['name' => 'Department of Engineering', 'code' => 'DOE'],
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sportEvent]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/tournament')
            ->has('teams.data', 2)
            ->where('teams.data.0.players.0.is_tbd', true)
        );
});

test('organizer can immediately generate fixtures during preparation phase even when rosters are TBD', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'Alpha', 'code' => 'ALP'],
        ['name' => 'Beta', 'code' => 'BET'],
        ['name' => 'Gamma', 'code' => 'GAM'],
        ['name' => 'Delta', 'code' => 'DEL'],
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Volleyball',
        'format' => 'team',
        'bracket_format' => 'single_elimination',
    ]);

    // Provision teams with TBD rosters (Volleyball min_players = 6)
    DeclaredTeamRosterService::provisionTeamsForSport($sportEvent);

    expect($sportEvent->teams()->count())->toBe(4);
    foreach ($sportEvent->teams as $team) {
        expect($team->memberships()->count())->toBe(6);
    }

    // Fixture generation should succeed without any "team lacks minimum players" error
    $response = $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]));

    $response->assertRedirect();
    $response->assertSessionHas('toast_success');

    // 4 teams in single elimination creates 3 matches (2 semi-finals, 1 final)
    expect($sportEvent->matches()->count())->toBeGreaterThan(0);
});

test('adding real players replaces TBD slots and maintains min_players padding', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'Eagles', 'code' => 'EAG'],
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball', // min 5
        'format' => 'team',
    ]);

    DeclaredTeamRosterService::provisionTeamsForSport($sportEvent);
    $team = $sportEvent->teams()->where('name', 'Eagles')->firstOrFail();

    expect($team->memberships()->count())->toBe(5);
    expect($team->memberships()->where('name', 'TBD')->count())->toBe(5);

    $student1 = Student::factory()->create(['name' => 'John Doe']);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student1->id,
        'status' => 'registered',
    ]);

    // Now update the roster: 1 real student account + 1 typed name (total 2 real players)
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $team]), [
            'name' => 'Eagles',
            'student_ids' => [$student1->id],
            'player_names' => [
                'Jane Smith',
            ],
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $team->refresh();
    // 2 real players + 3 remaining TBD slots = 5 total
    expect($team->memberships()->count())->toBe(5);
    $realPlayersCount = $team->memberships()->where(function ($q) {
        $q->whereNotNull('student_id')
            ->orWhere(function ($sq) {
                $sq->whereNotNull('name')->where('name', '!=', 'TBD');
            });
    })->count();
    expect($realPlayersCount)->toBe(2);
    expect($team->memberships()->where('name', 'TBD')->count())->toBe(3);
    expect($team->memberships()->where('student_id', $student1->id)->count())->toBe(1);
    expect($team->memberships()->where('name', 'Jane Smith')->count())->toBe(1);

    // Now add 4 more players (exceeding min_players of 5, reaching 6)
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $team]), [
            'name' => 'Eagles',
            'student_ids' => [$student1->id],
            'player_names' => [
                'Jane Smith',
                'Player Three',
                'Player Four',
                'Player Five',
                'Player Six',
            ],
        ])
        ->assertRedirect();

    $team->refresh();
    // 6 real players >= 5, so no TBD slots needed
    expect($team->memberships()->count())->toBe(6);
    expect($team->memberships()->where('name', 'TBD')->count())->toBe(0);
});

test('declared team can be deleted if only TBD slots exist', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'Tigers', 'code' => 'TIG'],
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
    ]);

    DeclaredTeamRosterService::provisionTeamsForSport($sportEvent);

    $declaredTeam = $event->competitionTeams()->where('name', 'Tigers')->firstOrFail();
    expect($sportEvent->teams()->where('competition_team_id', $declaredTeam->id)->exists())->toBeTrue();

    // Deleting the declared team should remove the declared team and cleanup its TBD sport teams
    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.competition-teams.destroy', [$event, $declaredTeam]))
        ->assertRedirect();

    expect($event->competitionTeams()->where('name', 'Tigers')->exists())->toBeFalse();
    expect($sportEvent->teams()->where('competition_team_id', $declaredTeam->id)->exists())->toBeFalse();
});

test('organizer can generate double-elimination fixtures with 7 teams using byes', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
        'start_datetime' => now()->addDay()->format('Y-m-d 08:00:00'),
        'end_datetime' => now()->addDays(3)->format('Y-m-d 18:00:00'),
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'BUHI', 'code' => 'BUH'],
        ['name' => 'CAS', 'code' => 'CAS'],
        ['name' => 'CCS', 'code' => 'CCS'],
        ['name' => 'CEA', 'code' => 'CEA'],
        ['name' => 'CHS', 'code' => 'CHS'],
        ['name' => 'CTED', 'code' => 'CTED'],
        ['name' => 'CTDE', 'code' => 'CTDE'],
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Badminton',
        'format' => 'team',
        'bracket_format' => 'double_elimination',
    ]);

    DeclaredTeamRosterService::provisionTeamsForSport($sportEvent);

    expect($sportEvent->teams()->count())->toBe(7);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]))
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    // Winners bracket should exist
    expect($sportEvent->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->count())->toBeGreaterThan(0);
    // Losers bracket should exist
    expect($sportEvent->matches()->where('phase', SportMatch::PHASE_LOSERS_BRACKET)->count())->toBeGreaterThan(0);
    // Grand final should exist
    expect($sportEvent->matches()->where('phase', SportMatch::PHASE_GRAND_FINAL)->count())->toBe(1);

    // The top seed match with bye in Winners round 1 should already be completed as a BYE
    $byeMatch = $sportEvent->matches()
        ->where('phase', SportMatch::PHASE_WINNERS_BRACKET)
        ->where('round', 1)
        ->where('result_type', SportMatch::RESULT_BYE)
        ->first();

    expect($byeMatch)->not->toBeNull();
    expect($byeMatch->status)->toBe(SportMatch::STATUS_COMPLETED);
    expect($byeMatch->awarded_winner_team_id)->not->toBeNull();

    // The match paired with the BYE match in W-R1 (W-R1-M2) feeds L-R1-M1
    // When W-R1-M2 completes, its loser drops into L-R1-M1, which has no home opponent because M1 was a BYE.
    // L-R1-M1 should then immediately complete as a BYE and advance that team to L-R2!
    $pairedMatch = $sportEvent->matches()
        ->where('phase', SportMatch::PHASE_WINNERS_BRACKET)
        ->where('round', 1)
        ->where('loser_to_match_id', $byeMatch->loser_to_match_id)
        ->where('id', '!=', $byeMatch->id)
        ->first();

    expect($pairedMatch)->not->toBeNull();
    $pairedMatch->update([
        'status' => SportMatch::STATUS_COMPLETED,
        'home_score' => 2,
        'away_score' => 0,
    ]);

    app(SportFixtureGenerator::class)->advanceWinner($pairedMatch);

    $loserBracketMatch = SportMatch::find($pairedMatch->loser_to_match_id);
    expect($loserBracketMatch)->not->toBeNull();
    expect($loserBracketMatch->status)->toBe(SportMatch::STATUS_COMPLETED);
    expect($loserBracketMatch->result_type)->toBe(SportMatch::RESULT_BYE);
    expect($loserBracketMatch->awarded_winner_team_id)->toBe($pairedMatch->away_team_id);
});

test('fixture generation randomizes team seeding instead of using chronological insertion order', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    $declared = [];
    for ($i = 1; $i <= 8; $i++) {
        $declared[] = ['name' => "Team {$i}", 'code' => "T{$i}"];
    }
    $event->syncDeclaredTeams($declared);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
        'bracket_format' => 'single_elimination',
    ]);

    DeclaredTeamRosterService::provisionTeamsForSport($sportEvent);

    // Initial chronological order of team IDs
    $originalOrderIds = $sportEvent->teams()->orderBy('id')->pluck('id')->all();

    // Generate fixtures and check that seeding is not merely chronological order
    $allMatchesSequential = true;
    for ($attempt = 0; $attempt < 10; $attempt++) {
        app(SportFixtureGenerator::class)->generate($sportEvent, true);
        $seededIds = $sportEvent->teams()->orderBy('seed')->pluck('id')->all();
        if ($seededIds !== $originalOrderIds) {
            $allMatchesSequential = false;
            break;
        }
    }

    expect($allMatchesSequential)->toBeFalse();
});

test('matches are ordered chronologically by round and phase progression with grand final at the end', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    $declared = [];
    for ($i = 1; $i <= 7; $i++) {
        $declared[] = ['name' => "Team {$i}", 'code' => "T{$i}"];
    }
    $event->syncDeclaredTeams($declared);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Badminton',
        'format' => 'team',
        'bracket_format' => 'double_elimination',
    ]);

    DeclaredTeamRosterService::provisionTeamsForSport($sportEvent);

    app(SportFixtureGenerator::class)->generate($sportEvent);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sportEvent]))
        ->assertOk()
        ->assertInertia(function ($page) {
            $matches = $page->toArray()['props']['matches']['data'] ?? $page->toArray()['props']['matches'];
            // First match in the schedule should be Winners Bracket Round 1
            expect($matches[0]['phase'])->toBe(SportMatch::PHASE_WINNERS_BRACKET);
            expect($matches[0]['round'])->toBe(1);

            // Last match in the schedule should be Grand Final
            $lastMatch = end($matches);
            expect($lastMatch['phase'])->toBe(SportMatch::PHASE_GRAND_FINAL);
            expect($lastMatch['round'])->toBeGreaterThan(1);
        });
});

test('sds sports have separate bracketing and independent roster limits for singles and doubles', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
        'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
    ]);

    $departments = [
        ['name' => 'College of Computer Studies', 'code' => 'CCS'],
        ['name' => 'College of Engineering and Architecture', 'code' => 'CEA'],
        ['name' => 'College of Health Sciences', 'code' => 'CHS'],
        ['name' => 'College of Arts and Sciences', 'code' => 'CAS'],
    ];
    $event->syncDeclaredTeams($departments);

    // 1. Create Singles Event
    $singlesEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Badminton (Men's Singles A)",
        'format' => 'team',
        'bracket_format' => 'double_elimination',
    ]);

    $singlesBEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Badminton (Men's Singles B)",
        'format' => 'team',
        'bracket_format' => 'double_elimination',
    ]);

    // 2. Create Doubles Event
    $doublesEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Badminton (Men's Doubles)",
        'format' => 'team',
        'bracket_format' => 'double_elimination',
    ]);

    // Provision teams for each bracket
    DeclaredTeamRosterService::provisionTeamsForSport($singlesEvent);
    DeclaredTeamRosterService::provisionTeamsForSport($singlesBEvent);
    DeclaredTeamRosterService::provisionTeamsForSport($doublesEvent);

    // Assert each singles bracket has 1 TBD player per department
    expect($singlesEvent->teams()->count())->toBe(4);
    foreach ($singlesEvent->teams as $team) {
        expect($team->memberships()->count())->toBe(1);
        expect($team->memberships()->first()->name)->toBe('TBD');
    }

    expect($singlesBEvent->teams()->count())->toBe(4);
    foreach ($singlesBEvent->teams as $team) {
        expect($team->memberships()->count())->toBe(1);
        expect($team->memberships()->first()->name)->toBe('TBD');
    }

    // Assert Doubles has 2 TBD players per department
    expect($doublesEvent->teams()->count())->toBe(4);
    foreach ($doublesEvent->teams as $team) {
        expect($team->memberships()->count())->toBe(2);
        expect($team->memberships()->where('name', 'TBD')->count())->toBe(2);
    }

    // Generate independent brackets
    $singlesMatches = app(SportFixtureGenerator::class)->generate($singlesEvent);
    $singlesBMatches = app(SportFixtureGenerator::class)->generate($singlesBEvent);
    $doublesMatches = app(SportFixtureGenerator::class)->generate($doublesEvent);

    expect($singlesMatches)->not->toBeEmpty();
    expect($singlesBMatches)->not->toBeEmpty();
    expect($doublesMatches)->not->toBeEmpty();

    // Verify match IDs are mutually disjoint and correctly scoped
    $singlesMatchIds = collect($singlesMatches)->pluck('id')->all();
    $singlesBMatchIds = collect($singlesBMatches)->pluck('id')->all();
    $doublesMatchIds = collect($doublesMatches)->pluck('id')->all();
    expect(array_intersect($singlesMatchIds, $singlesBMatchIds))->toBeEmpty()
        ->and(array_intersect($singlesMatchIds, $doublesMatchIds))->toBeEmpty()
        ->and(array_intersect($singlesBMatchIds, $doublesMatchIds))->toBeEmpty();

    // Each event should have its own distinct matches in the database
    expect($singlesEvent->matches()->count())->toBe(count($singlesMatches))
        ->and($singlesBEvent->matches()->count())->toBe(count($singlesBMatches))
        ->and($doublesEvent->matches()->count())->toBe(count($doublesMatches));

    // Organization can view both tournament pages independently
    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $singlesEvent]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/tournament')
            ->where('sportEvent.data.sport_type', "Badminton (Men's Singles A)")
            ->has('teams.data', 4)
            ->where('teams.data.0.players', fn ($players) => count($players) === 1)
        );

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $doublesEvent]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/tournament')
            ->where('sportEvent.data.sport_type', "Badminton (Men's Doubles)")
            ->has('teams.data', 4)
            ->where('teams.data.0.players', fn ($players) => count($players) === 2)
        );

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $singlesBEvent]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/tournament')
            ->where('sportEvent.data.sport_type', "Badminton (Men's Singles B)")
            ->has('teams.data', 4)
            ->where('teams.data.0.players', fn ($players) => count($players) === 1)
        );
});

test('combined singles events are renamed to singles A and gain a singles B roster', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
        'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'College of Computer Studies', 'code' => 'CCS'],
        ['name' => 'College of Engineering and Architecture', 'code' => 'CEA'],
    ]);

    $legacy = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Badminton (Men's Singles)",
        'format' => 'team',
        'bracket_format' => 'double_elimination',
        'champion_team_id' => null,
    ]);
    DeclaredTeamRosterService::provisionTeamsForSport($legacy);

    $migration = require database_path('migrations/2026_11_04_072149_split_sds_singles_into_a_and_b.php');
    $migration->up();
    $migration->up();

    $legacy->refresh();
    $singlesB = SportEvent::query()
        ->where('event_id', $event->id)
        ->where('sport_type', "Badminton (Men's Singles B)")
        ->get();

    expect($legacy->sport_type)->toBe("Badminton (Men's Singles A)")
        ->and($legacy->teams()->count())->toBe(2)
        ->and($singlesB)->toHaveCount(1)
        ->and($singlesB->first()->teams()->count())->toBe(2)
        ->and($singlesB->first()->teams()->first()->memberships()->count())->toBe(1)
        ->and($singlesB->first()->champion_team_id)->toBeNull();
});

test('badminton team events get four labeled roster slots', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
        'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
    ]);
    $event->syncDeclaredTeams([
        ['name' => 'College of Computer Studies', 'code' => 'CCS'],
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Badminton (Men's)",
        'format' => 'team',
        'bracket_format' => 'double_elimination',
    ]);
    DeclaredTeamRosterService::provisionTeamsForSport($sportEvent);

    $roles = $sportEvent->teams()->first()->memberships()->orderBy('id')->pluck('lineup_role')->all();

    expect($roles)->toBe(['singles_a', 'singles_b', 'doubles', 'doubles']);
});

test('empty split badminton events collapse into one event per gender', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
        'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
    ]);
    $event->syncDeclaredTeams([
        ['name' => 'College of Computer Studies', 'code' => 'CCS'],
    ]);

    $played = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Badminton (Men's Doubles)",
        'format' => 'team',
        'bracket_format' => 'double_elimination',
    ]);
    SportMatch::factory()->create(['sport_event_id' => $played->id]);
    SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Badminton (Men's Singles A)",
        'format' => 'team',
        'bracket_format' => 'double_elimination',
    ]);

    BadmintonTeamTieConverter::collapseEmptySplitEvents();

    $types = $event->sportEvents()->pluck('sport_type')->all();

    expect($types)->toContain("Badminton (Men's)", "Badminton (Women's)", "Badminton (Men's Doubles)")
        ->and($types)->not->toContain("Badminton (Men's Singles A)");

    $lineup = $event->sportEvents()->where('sport_type', "Badminton (Men's)")->first()
        ->teams()->first()->memberships()->orderBy('id')->pluck('lineup_role')->all();

    expect($lineup)->toBe(['singles_a', 'singles_b', 'doubles', 'doubles']);
});

test('auto-adds declared teams as division participants with TBD players for subpoint sports', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
        'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'CAS', 'code' => 'CAS'],
        ['name' => 'CEA', 'code' => 'CEA'],
        ['name' => 'CCS', 'code' => 'CCS'],
        ['name' => 'CBA', 'code' => 'CBA'],
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Taekwondo (Men's)",
        'format' => 'individual',
        'bracket_format' => 'single_elimination',
    ]);

    DeclaredTeamRosterService::provisionTeamsForSport($sportEvent);

    // Taekwondo Men's has 6 divisions: 63kg, 68kg, 73kg, 79kg, 85kg, 86kg & above
    // 4 departments x 6 divisions = 24 total participants
    expect($sportEvent->teams()->count())->toBe(24);

    // Each participant should have 1 TBD player slot
    foreach ($sportEvent->teams as $team) {
        expect($team->memberships()->count())->toBe(1);
        expect($team->memberships()->first()->name)->toBe('TBD');
    }

    // TBD placeholders are not bracket seeds: nothing can be generated until classes are locked and named
    expect(fn () => app(SportFixtureGenerator::class)->generate($sportEvent))
        ->toThrow(InvalidArgumentException::class);

    // Name the athletes and lock every weight class
    foreach ($sportEvent->teams as $team) {
        $team->memberships()->first()->update(['name' => "{$team->department} Athlete"]);
    }
    $sportEvent->update(['locked_disciplines' => array_fill_keys(
        CspcIntramuralsRules::TAEKWONDO_WEIGHTS_MEN,
        now()->toIso8601String(),
    )]);

    $matches = app(SportFixtureGenerator::class)->generate($sportEvent->fresh());
    expect($matches)->not->toBeEmpty();
    // 6 divisions x (2 semi + 1 final) = 18 matches
    expect($sportEvent->matches()->count())->toBe(18);

    // Viewing the tournament page renders all 24 participants
    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sportEvent]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/tournament')
            ->has('teams.data', 24)
            ->where('teams.data.0.players.0.is_tbd', false)
        );
});

test('chess team rosters get Board 1–4 lineup roles and preserve explicit board order updates', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
        'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
    ]);
    $event->syncDeclaredTeams([
        ['name' => 'College of Computer Studies', 'code' => 'CCS'],
    ]);
    $event->provisionOfficialTemplates(["Chess (Men's)"]);

    $sportEvent = $event->sportEvents()->where('sport_type', "Chess (Men's)")->firstOrFail();
    expect($sportEvent->win_points)->toBe(2)
        ->and($sportEvent->draw_points)->toBe(1)
        ->and($sportEvent->loss_points)->toBe(0)
        ->and($sportEvent->tie_breakers)->toBe(CspcIntramuralsRules::CHESS_TIE_BREAKERS);

    DeclaredTeamRosterService::provisionTeamsForSport($sportEvent);

    $team = $sportEvent->teams()->firstOrFail();
    expect($team->memberships()->orderBy('id')->pluck('lineup_role')->all())
        ->toBe(['board_1', 'board_2', 'board_3', 'board_4']);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $team]), [
            'name' => $team->name,
            'competition_team_id' => $team->competition_team_id,
            'department' => 'CCS',
            'player_lineup' => [
                ['student_id' => null, 'name' => 'Board One Player', 'lineup_role' => 'board_1'],
                ['student_id' => null, 'name' => 'Board Two Player', 'lineup_role' => 'board_2'],
                ['student_id' => null, 'name' => 'Board Three Player', 'lineup_role' => 'board_3'],
            ],
        ])
        ->assertSessionHasNoErrors();

    $members = $team->fresh()->memberships()->orderBy('id')->get();
    expect($members)->toHaveCount(4)
        ->and($members[0]->name)->toBe('Board One Player')
        ->and($members[0]->lineup_role)->toBe('board_1')
        ->and($members[1]->name)->toBe('Board Two Player')
        ->and($members[1]->lineup_role)->toBe('board_2')
        ->and($members[2]->name)->toBe('Board Three Player')
        ->and($members[2]->lineup_role)->toBe('board_3')
        ->and($members[3]->name)->toBe('TBD')
        ->and($members[3]->lineup_role)->toBe('board_4');
});
