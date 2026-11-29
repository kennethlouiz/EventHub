<?php

use App\Models\AthleticsResult;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportTeam;
use App\Models\SportTeamMember;
use App\Support\AthleticsStandingsCalculator;
use App\Support\CspcIntramuralsRules;

/**
 * @param  list<string>  $departments
 * @return array{0: Event, 1: SportEvent, 2: array<string, SportTeam>, 3: array<string, list<SportTeamMember>>}
 */
function createAthleticsMeet(Organization $organization, array $departments = ['CEA', 'CHS', 'CTHBM'], int $athletesPerDepartment = 2, bool $locked = true): array
{
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        'status' => 'published',
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Athletics (Men's)",
        'format' => 'individual',
        'bracket_format' => 'single_elimination',
        'locked_disciplines' => $locked ? array_fill_keys(array_keys(CspcIntramuralsRules::ATHLETICS_DISCIPLINES), now()->toIso8601String()) : null,
    ]);

    $teams = [];
    $members = [];
    foreach ($departments as $department) {
        $teams[$department] = SportTeam::factory()->create([
            'sport_event_id' => $sportEvent->id,
            'name' => "{$department} (100m)",
            'department' => $department,
        ]);

        for ($number = 1; $number <= $athletesPerDepartment; $number++) {
            $members[$department][] = SportTeamMember::create([
                'sport_team_id' => $teams[$department]->id,
                'student_id' => null,
                'name' => "{$department} Athlete {$number}",
            ]);
        }
    }

    return [$event, $sportEvent, $teams, $members];
}

function saveAthleticsResults($test, Organization $organization, Event $event, SportEvent $sportEvent, string $discipline, array $results)
{
    return $test->actingAs($organization, 'organization')
        ->put(route('organization.events.tournament.athletics-results.update', [$event, $sportEvent]), [
            'discipline' => $discipline,
            'results' => $results,
        ]);
}

function athleticsRow(SportTeam $team, ?SportTeamMember $member, array $overrides = []): array
{
    return array_merge([
        'sport_team_id' => $team->id,
        'sport_team_member_id' => $member?->id,
        'status' => 'finished',
        'place' => null,
        'mark' => null,
    ], $overrides);
}

test('athletics places are derived from marks and each athlete scores for their department', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['mark' => 11.2]),
        athleticsRow($teams['CEA'], $members['CEA'][0], ['mark' => 11.5]),
        athleticsRow($teams['CHS'], $members['CHS'][1], ['mark' => 11.6]),
        athleticsRow($teams['CTHBM'], $members['CTHBM'][0], ['mark' => 12.0]),
    ])->assertRedirect()->assertSessionHasNoErrors();

    expect($sportEvent->athleticsResults()->count())->toBe(4)
        ->and($sportEvent->athleticsResults()->where('sport_team_member_id', $members['CHS'][1]->id)->value('place'))->toBe(3);

    $standing = app(AthleticsStandingsCalculator::class)->calculate($sportEvent->fresh());
    $rows = collect($standing['department_totals'])->keyBy('department_code');

    // Both CHS athletes score: 5 (1st) + 3 (3rd).
    expect($rows['CHS']['subpoints'])->toBe(8)
        ->and($rows['CHS']['rank'])->toBe(1)
        ->and($rows['CHS']['general_points'])->toBe(25)
        ->and($rows['CEA']['subpoints'])->toBe(4)
        ->and($rows['CEA']['general_points'])->toBe(20)
        // 4th place only earns the participation point.
        ->and($rows['CTHBM']['subpoints'])->toBe(1)
        ->and($rows['CTHBM']['general_points'])->toBe(15)
        ->and($standing['is_partial'])->toBeTrue();

    $response = $this->get(route('organization.events.tournament.show', [$event, $sportEvent]));
    $rankings = collect($response->inertiaProps('sportRankings.sections'))->keyBy('key');
    expect($rankings['overall']['status'])->toBe('provisional')
        ->and($rankings['overall']['rows'][0]['metric'])->toBe(8)
        ->and($rankings['100m']['status'])->toBe('final')
        ->and($rankings['100m']['metric_label'])->toBe('Time (s)')
        ->and($rankings['100m']['rows'][0]['participant'])->toBe($members['CHS'][0]->name)
        ->and($rankings['100m']['rows'][0]['metric'])->toBe(11.2)
        ->and($rankings['100m']['rows'][0]['place'])->toBe(1);
});

test('distance events rank the longest mark first and equal marks share a place', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);

    saveAthleticsResults($this, $organization, $event, $sportEvent, 'Javelin', [
        athleticsRow($teams['CEA'], $members['CEA'][0], ['mark' => 40.5]),
        athleticsRow($teams['CHS'], $members['CHS'][0], ['mark' => 52.1]),
        athleticsRow($teams['CTHBM'], $members['CTHBM'][0], ['mark' => 40.5]),
    ])->assertSessionHasNoErrors();

    $places = $sportEvent->athleticsResults()->pluck('place', 'sport_team_id');

    expect($places[$teams['CHS']->id])->toBe(1)
        ->and($places[$teams['CEA']->id])->toBe(2)
        ->and($places[$teams['CTHBM']->id])->toBe(2);
});

test('relay results score with the relay sub-point table and ignore athlete selection', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams] = createAthleticsMeet($organization, ['CEA', 'CHS', 'CTHBM', 'CCS']);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '4x100m Relay', [
        athleticsRow($teams['CEA'], null, ['place' => 1]),
        athleticsRow($teams['CHS'], null, ['place' => 2]),
        athleticsRow($teams['CTHBM'], null, ['place' => 3]),
        athleticsRow($teams['CCS'], null, ['place' => 4]),
    ])->assertSessionHasNoErrors();

    $rows = collect(app(AthleticsStandingsCalculator::class)->calculate($sportEvent->fresh())['department_totals'])
        ->pluck('subpoints', 'department_code');

    expect($rows['CEA'])->toBe(10)
        ->and($rows['CHS'])->toBe(8)
        ->and($rows['CTHBM'])->toBe(6)
        ->and($rows['CCS'])->toBe(2);
});

test('did not start earns nothing while a finisher outside the podium earns participation points', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
        athleticsRow($teams['CEA'], $members['CEA'][0], ['status' => 'dns']),
        athleticsRow($teams['CTHBM'], $members['CTHBM'][0], ['status' => 'dnf']),
    ])->assertSessionHasNoErrors();

    $standing = app(AthleticsStandingsCalculator::class)->calculate($sportEvent->fresh());
    $rows = collect($standing['department_totals'])->keyBy('department_code');

    expect($rows['CEA']['competed'])->toBeFalse()
        ->and($rows['CEA']['subpoints'])->toBe(0)
        ->and($rows['CEA']['general_points'])->toBe(0)
        ->and($rows['CTHBM']['competed'])->toBeTrue()
        ->and($rows['CTHBM']['subpoints'])->toBe(1)
        ->and($rows['CTHBM']['rank'])->toBe(2);
});

test('departments with no recorded results earn no general points and rank after competitors', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
    ])->assertSessionHasNoErrors();

    $standing = app(AthleticsStandingsCalculator::class)->calculate($sportEvent->fresh());
    $rows = collect($standing['department_totals']);

    expect($rows->first()['department_code'])->toBe('CHS')
        ->and($rows->first()['general_points'])->toBe(25)
        ->and($rows->skip(1)->every(fn (array $row) => $row['general_points'] === 0 && ! $row['competed']))->toBeTrue()
        ->and($standing['recorded_disciplines'])->toBe(['100m'])
        ->and($standing['missing_core_disciplines'])->not->toContain('100m')
        ->and($standing['is_partial'])->toBeTrue();
});

test('tied sub-points inside the top three require a playoff that is then resolved by its places', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
        athleticsRow($teams['CEA'], $members['CEA'][0], ['place' => 1]),
        athleticsRow($teams['CTHBM'], $members['CTHBM'][0], ['place' => 3]),
    ])->assertSessionHasNoErrors();

    $calculator = app(AthleticsStandingsCalculator::class);
    $tied = collect($calculator->calculate($sportEvent->fresh())['department_totals'])->keyBy('department_code');

    expect($tied['CHS']['rank'])->toBe(1)
        ->and($tied['CEA']['rank'])->toBe(1)
        ->and($tied['CHS']['playoff_required'])->toBeTrue()
        ->and($tied['CEA']['playoff_required'])->toBeTrue()
        ->and($tied['CTHBM']['rank'])->toBe(3)
        ->and($tied['CTHBM']['playoff_required'])->toBeFalse();

    saveAthleticsResults($this, $organization, $event, $sportEvent, CspcIntramuralsRules::ATHLETICS_PLAYOFF, [
        athleticsRow($teams['CEA'], null, ['place' => 1]),
        athleticsRow($teams['CHS'], null, ['place' => 2]),
    ])->assertSessionHasNoErrors();

    $resolved = collect($calculator->calculate($sportEvent->fresh())['department_totals'])->keyBy('department_code');

    expect($resolved['CEA']['rank'])->toBe(1)
        ->and($resolved['CHS']['rank'])->toBe(2)
        ->and($resolved['CEA']['playoff_required'])->toBeFalse()
        ->and($resolved['CHS']['general_points'])->toBe(20);
});

test('an athlete cannot be entered in more than three individual events', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);
    $athlete = $members['CHS'][0];

    foreach (['100m', '200m', '400m'] as $discipline) {
        saveAthleticsResults($this, $organization, $event, $sportEvent, $discipline, [
            athleticsRow($teams['CHS'], $athlete, ['place' => 1]),
        ])->assertSessionHasNoErrors();
    }

    saveAthleticsResults($this, $organization, $event, $sportEvent, '800m', [
        athleticsRow($teams['CHS'], $athlete, ['place' => 1]),
    ])->assertSessionHasErrors('results.0.sport_team_member_id');

    expect($sportEvent->athleticsResults()->where('discipline', '800m')->count())->toBe(0);
});

test('the same athlete rostered on separate discipline entries still counts toward the cap', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);

    $extraTeams = collect(['200m', '400m', '800m'])->map(function (string $discipline) use ($sportEvent) {
        $team = SportTeam::factory()->create([
            'sport_event_id' => $sportEvent->id,
            'name' => "CHS ({$discipline})",
            'department' => 'CHS',
        ]);
        $member = SportTeamMember::create([
            'sport_team_id' => $team->id,
            'name' => 'chs athlete 1',
        ]);

        return [$discipline, $team, $member];
    });

    foreach ($extraTeams->take(2) as [$discipline, $team, $member]) {
        saveAthleticsResults($this, $organization, $event, $sportEvent, $discipline, [
            athleticsRow($team, $member, ['place' => 1]),
        ])->assertSessionHasNoErrors();
    }

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
    ])->assertSessionHasNoErrors();

    [$discipline, $team, $member] = $extraTeams->last();
    saveAthleticsResults($this, $organization, $event, $sportEvent, $discipline, [
        athleticsRow($team, $member, ['place' => 1]),
    ])->assertSessionHasErrors('results.0.sport_team_member_id');
});

test('a department may enter at most two athletes in an individual event', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization, ['CHS', 'CEA'], 3);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['mark' => 11.0]),
        athleticsRow($teams['CHS'], $members['CHS'][1], ['mark' => 11.1]),
        athleticsRow($teams['CHS'], $members['CHS'][2], ['mark' => 11.2]),
    ])->assertSessionHasErrors('results.2.sport_team_id');

    expect($sportEvent->athleticsResults()->count())->toBe(0);
});

test('the same athlete cannot be listed twice in one event', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 2]),
    ])->assertSessionHasErrors('results.1.sport_team_member_id');
});

test('placeholder TBD athletes cannot be given a result', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams] = createAthleticsMeet($organization, ['CHS'], 0);
    $tbd = SportTeamMember::create([
        'sport_team_id' => $teams['CHS']->id,
        'name' => 'TBD',
    ]);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $tbd, ['place' => 1]),
    ])->assertSessionHasErrors('results.0.sport_team_member_id');
});

test('finishers need a place or a mark', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0]),
    ])->assertSessionHasErrors('results.0.place');
});

test('saving a discipline replaces its earlier results only', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
    ]);
    saveAthleticsResults($this, $organization, $event, $sportEvent, '200m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 2]),
    ]);
    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CEA'], $members['CEA'][0], ['place' => 1]),
    ])->assertSessionHasNoErrors();

    expect($sportEvent->athleticsResults()->where('discipline', '100m')->pluck('sport_team_id')->all())->toBe([$teams['CEA']->id])
        ->and($sportEvent->athleticsResults()->where('discipline', '200m')->count())->toBe(1);
});

test('results cannot reference teams of another sport event', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);
    $foreignTeam = SportTeam::factory()->create(['department' => 'CCS']);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($foreignTeam, null, ['place' => 1]),
    ])->assertSessionHasErrors('results.0.sport_team_id');
});

test('athletics results are rejected for non athletics sport events', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);
    $sportEvent->update(['sport_type' => "Basketball (Men's)"]);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
    ])->assertSessionHasErrors();

    expect(AthleticsResult::count())->toBe(0);
});

test('another organization cannot save athletics results', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);

    saveAthleticsResults($this, Organization::factory()->create(), $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
    ])->assertForbidden();

    expect(AthleticsResult::count())->toBe(0);
});

test('guests cannot save athletics results', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createAthleticsMeet($organization);

    $this->put(route('organization.events.tournament.athletics-results.update', [$event, $sportEvent]), [
        'discipline' => '100m',
        'results' => [],
    ])->assertRedirect();
});

test('athletics rosters can be locked and results recorded after the event has concluded', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization, locked: false);
    $event->update(['status' => 'completed', 'start_datetime' => now()->subDays(2), 'end_datetime' => now()->subDay()]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.roster-lock.store', [$event, $sportEvent]), ['discipline' => '100m'])
        ->assertSessionHasNoErrors();

    saveAthleticsResults($this, $organization, $event->fresh(), $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
    ])->assertRedirect()->assertSessionHasNoErrors();

    expect($sportEvent->athleticsResults()->sole()->place)->toBe(1)
        ->and($event->fresh()->status)->toBe('completed');
});

test('matchup generation is not available for CSPC athletics', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createAthleticsMeet($organization);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]))
        ->assertSessionHasErrors();

    expect($sportEvent->matches()->count())->toBe(0);
});

test('tournament workspace exposes athletics results mode', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sportEvent]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/tournament')
            ->where('usesAthleticsResults', true)
            ->where('canGenerateFixtures', false)
            ->where('athleticsPlayoffDiscipline', CspcIntramuralsRules::ATHLETICS_PLAYOFF)
            ->has('athleticsDisciplines', 13)
            ->has('athleticsResults', 1)
            ->where('athleticsResults.0.discipline', '100m')
            ->has('subpointStandings.department_totals')
        );
});

test('athletics sub-point table follows the approved proposal', function () {
    expect(CspcIntramuralsRules::athleticsSubpoints('100m', 1, 'finished'))->toBe(5)
        ->and(CspcIntramuralsRules::athleticsSubpoints('100m', 2, 'finished'))->toBe(4)
        ->and(CspcIntramuralsRules::athleticsSubpoints('100m', 3, 'finished'))->toBe(3)
        ->and(CspcIntramuralsRules::athleticsSubpoints('100m', 4, 'finished'))->toBe(1)
        ->and(CspcIntramuralsRules::athleticsSubpoints('100m', null, 'dnf'))->toBe(1)
        ->and(CspcIntramuralsRules::athleticsSubpoints('100m', null, 'dns'))->toBe(0)
        ->and(CspcIntramuralsRules::athleticsSubpoints('4x400m Relay', 1, 'finished'))->toBe(10)
        ->and(CspcIntramuralsRules::athleticsSubpoints('4x400m Relay', 2, 'finished'))->toBe(8)
        ->and(CspcIntramuralsRules::athleticsSubpoints('4x400m Relay', 3, 'finished'))->toBe(6)
        ->and(CspcIntramuralsRules::athleticsSubpoints('4x400m Relay', 5, 'finished'))->toBe(2)
        ->and(CspcIntramuralsRules::athleticsSubpoints('4x400m Relay', null, 'dns'))->toBe(0);
});

test('results cannot be saved until the roster is locked', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization, ['CHS'], 1, false);

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
    ])->assertSessionHasErrors('roster');

    expect(AthleticsResult::count())->toBe(0);
});

test('results cannot create roster members', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams] = createAthleticsMeet($organization, ['CHS'], 0);
    $before = $teams['CHS']->memberships()->count();

    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], null, ['athlete_name' => 'Sneaky Entry', 'place' => 1]),
    ])->assertSessionHasErrors('results.0.sport_team_member_id');

    expect($teams['CHS']->memberships()->count())->toBe($before)
        ->and(AthleticsResult::count())->toBe(0);
});

test('organization can lock the roster of an athletics sport event', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createAthleticsMeet($organization, ['CHS', 'CEA'], 2, false);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.roster-lock.store', [$event, $sportEvent]), ['discipline' => '100m'])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    expect($sportEvent->fresh()->isDisciplineLocked('100m'))->toBeTrue();
});

test('locking needs at least one named athlete', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createAthleticsMeet($organization, ['CHS'], 0, false);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.roster-lock.store', [$event, $sportEvent]), ['discipline' => '100m'])
        ->assertSessionHasErrors('roster');

    expect($sportEvent->fresh()->lockedDisciplineTimes())->toBe([]);
});

test('locking enforces the two athletes per department limit', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createAthleticsMeet($organization, ['CHS'], 3, false);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.roster-lock.store', [$event, $sportEvent]), ['discipline' => '100m'])
        ->assertSessionHasErrors('roster');

    expect($sportEvent->fresh()->lockedDisciplineTimes())->toBe([]);
});

test('a locked roster blocks adding editing and removing but still allows withdrawing', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams] = createAthleticsMeet($organization, ['CHS'], 1);
    $teamCount = $sportEvent->teams()->count();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Late Entry (100m)',
            'department' => 'CEA',
        ])
        ->assertSessionHas('toast_error');

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $teams['CHS']]), [
            'name' => 'Renamed (100m)',
            'department' => 'CHS',
        ])
        ->assertSessionHas('toast_error');

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.tournament.teams.destroy', [$event, $sportEvent, $teams['CHS']]))
        ->assertSessionHas('toast_error');

    expect($sportEvent->teams()->count())->toBe($teamCount)
        ->and($teams['CHS']->fresh()->name)->toBe('CHS (100m)');

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.withdraw', [$event, $sportEvent, $teams['CHS']]))
        ->assertRedirect();

    expect($teams['CHS']->fresh()->qualification_status)->toBe(SportTeam::QUALIFICATION_DISQUALIFIED);
});

test('the roster can be unlocked until results are recorded', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization, ['CHS'], 1);

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.tournament.roster-lock.destroy', [$event, $sportEvent]), ['discipline' => '100m'])
        ->assertSessionHasNoErrors();
    expect($sportEvent->fresh()->isDisciplineLocked('100m'))->toBeFalse();

    $sportEvent = $sportEvent->fresh();
    $sportEvent->update(['locked_disciplines' => ['100m' => now()->toIso8601String()]]);
    saveAthleticsResults($this, $organization, $event, $sportEvent, '100m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
    ])->assertSessionHasNoErrors();

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.tournament.roster-lock.destroy', [$event, $sportEvent]), ['discipline' => '100m'])
        ->assertSessionHasErrors('roster');
    expect($sportEvent->fresh()->isDisciplineLocked('100m'))->toBeTrue();
});

test('another organization cannot lock or unlock the roster', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createAthleticsMeet($organization, ['CHS'], 1, false);
    $other = Organization::factory()->create();

    $this->actingAs($other, 'organization')
        ->post(route('organization.events.tournament.roster-lock.store', [$event, $sportEvent]), ['discipline' => '100m'])
        ->assertForbidden();

    $this->actingAs($other, 'organization')
        ->delete(route('organization.events.tournament.roster-lock.destroy', [$event, $sportEvent]), ['discipline' => '100m'])
        ->assertForbidden();
});

test('locking is not available for non athletics sport events', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createAthleticsMeet($organization, ['CHS'], 1, false);
    $sportEvent->update(['sport_type' => "Basketball (Men's)"]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.roster-lock.store', [$event, $sportEvent]), ['discipline' => '100m'])
        ->assertNotFound();
});

test('tournament workspace exposes the roster lock and locked athletes', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams] = createAthleticsMeet($organization, ['CEA'], 1, false);
    SportTeamMember::create(['sport_team_id' => $teams['CEA']->id, 'name' => 'Late Entry']);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sportEvent]))
        ->assertInertia(fn ($page) => $page->where('lockedDisciplines', []));

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.roster-lock.store', [$event, $sportEvent]), ['discipline' => '100m'])
        ->assertSessionHasNoErrors();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sportEvent]))
        ->assertInertia(fn ($page) => $page
            ->has('lockedDisciplines.100m')
            ->where('teams.data', fn ($teams) => collect($teams)
                ->pluck('players')
                ->flatten(1)
                ->pluck('name')
                ->contains('Late Entry'))
        );
});

test('locking one category leaves the others editable', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams, $members] = createAthleticsMeet($organization, ['CHS'], 1);
    $sportEvent->update(['locked_disciplines' => ['100m' => now()->toIso8601String()]]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'CHS (200m)',
            'department' => 'CHS',
        ])
        ->assertSessionMissing('toast_error');

    expect($sportEvent->teams()->where('name', 'CHS (200m)')->exists())->toBeTrue();

    saveAthleticsResults($this, $organization, $event, $sportEvent, '200m', [
        athleticsRow($teams['CHS'], $members['CHS'][0], ['place' => 1]),
    ])->assertSessionHasErrors('roster');
});

test('lock all locks every category that has athletes', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams] = createAthleticsMeet($organization, ['CHS'], 1, false);
    $second = SportTeam::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'name' => 'CHS (200m)',
        'department' => 'CHS',
    ]);
    SportTeamMember::create(['sport_team_id' => $second->id, 'name' => 'Runner Two']);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.roster-lock.store', [$event, $sportEvent]))
        ->assertSessionHasNoErrors();

    expect(array_keys($sportEvent->fresh()->lockedDisciplineTimes()))->toEqualCanonicalizing(['100m', '200m']);
});

test('athletes are counted per department even when split across entries in one category', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createAthleticsMeet($organization, ['CHS'], 2, false);
    $extra = SportTeam::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'name' => 'CHS (100m)',
        'department' => 'CHS',
    ]);
    SportTeamMember::create(['sport_team_id' => $extra->id, 'name' => 'Third Runner']);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.roster-lock.store', [$event, $sportEvent]), ['discipline' => '100m'])
        ->assertSessionHasErrors('roster');

    expect($sportEvent->fresh()->isDisciplineLocked('100m'))->toBeFalse();

    $extra->memberships()->delete();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.roster-lock.store', [$event, $sportEvent]), ['discipline' => '100m'])
        ->assertSessionHasNoErrors();

    expect($sportEvent->fresh()->isDisciplineLocked('100m'))->toBeTrue();
});
