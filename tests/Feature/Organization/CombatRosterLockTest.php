<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\SportTeamMember;
use App\Support\CspcIntramuralsRules;

/**
 * @param  list<string>  $departments
 * @return array{0: Event, 1: SportEvent, 2: array<string, SportTeam>}
 */
function createCombatMeet(Organization $organization, array $departments = ['CHS', 'CEA'], string $weightClass = '63kg', bool $named = true): array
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
        'sport_type' => "Taekwondo (Men's)",
        'format' => 'individual',
        'bracket_format' => 'single_elimination',
    ]);

    $teams = [];
    foreach ($departments as $department) {
        $teams[$department] = SportTeam::factory()->create([
            'sport_event_id' => $sportEvent->id,
            'name' => "{$department} ({$weightClass})",
            'department' => $department,
        ]);
        SportTeamMember::create([
            'sport_team_id' => $teams[$department]->id,
            'name' => $named ? "{$department} Fighter" : 'TBD',
        ]);
    }

    return [$event, $sportEvent, $teams];
}

function lockWeightClass(mixed $test, Organization $organization, Event $event, SportEvent $sportEvent, ?string $weightClass): mixed
{
    return $test->actingAs($organization, 'organization')
        ->post(
            route('organization.events.tournament.roster-lock.store', [$event, $sportEvent]),
            $weightClass === null ? [] : ['discipline' => $weightClass],
        );
}

function unlockWeightClass(mixed $test, Organization $organization, Event $event, SportEvent $sportEvent, string $weightClass): mixed
{
    return $test->actingAs($organization, 'organization')
        ->delete(
            route('organization.events.tournament.roster-lock.destroy', [$event, $sportEvent]),
            ['discipline' => $weightClass],
        );
}

test('a weight class cannot be locked with only TBD placeholders', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createCombatMeet($organization, ['CHS', 'CEA'], '63kg', false);

    lockWeightClass($this, $organization, $event, $sportEvent, '63kg')->assertSessionHasErrors('roster');

    expect($sportEvent->fresh()->isDisciplineLocked('63kg'))->toBeFalse();
});

test('a weight class only accepts its own sport weight classes', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createCombatMeet($organization);

    lockWeightClass($this, $organization, $event, $sportEvent, '100m')->assertSessionHasErrors('discipline');
    lockWeightClass($this, $organization, $event, $sportEvent, '53kg')->assertSessionHasErrors('discipline');
});

test('a department may enter only one athlete per weight class', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams] = createCombatMeet($organization, ['CHS', 'CEA']);
    $second = SportTeam::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'name' => 'CHS (63kg)',
        'department' => 'CHS',
    ]);
    SportTeamMember::create(['sport_team_id' => $second->id, 'name' => 'Second Fighter']);

    lockWeightClass($this, $organization, $event, $sportEvent, '63kg')->assertSessionHasErrors('roster');
    expect($sportEvent->fresh()->isDisciplineLocked('63kg'))->toBeFalse();

    $second->memberships()->delete();
    $second->delete();

    lockWeightClass($this, $organization, $event, $sportEvent, '63kg')->assertSessionHasNoErrors();
    expect($sportEvent->fresh()->isDisciplineLocked('63kg'))->toBeTrue();
});

test('lock all locks every weight class that has athletes', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams] = createCombatMeet($organization, ['CHS']);
    $other = SportTeam::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'name' => 'CHS (68kg)',
        'department' => 'CHS',
    ]);
    SportTeamMember::create(['sport_team_id' => $other->id, 'name' => 'Light Fighter']);
    SportTeam::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'name' => 'CHS (73kg)',
        'department' => 'CHS',
    ]);

    lockWeightClass($this, $organization, $event, $sportEvent, null)->assertSessionHasNoErrors();

    expect(array_keys($sportEvent->fresh()->lockedDisciplineTimes()))->toEqualCanonicalizing(['63kg', '68kg']);
});

test('a locked weight class blocks roster changes but other classes stay editable', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams] = createCombatMeet($organization);
    lockWeightClass($this, $organization, $event, $sportEvent, '63kg')->assertSessionHasNoErrors();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'CTHBM (63kg)',
            'department' => 'CTHBM',
        ])
        ->assertSessionHas('toast_error');

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $teams['CHS']]), [
            'name' => 'CHS (68kg)',
            'department' => 'CHS',
        ])
        ->assertSessionHas('toast_error');

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.tournament.teams.destroy', [$event, $sportEvent, $teams['CHS']]))
        ->assertSessionHas('toast_error');

    expect($teams['CHS']->fresh()->name)->toBe('CHS (63kg)');

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'CTHBM (68kg)',
            'department' => 'CTHBM',
        ])
        ->assertSessionMissing('toast_error');

    expect($sportEvent->teams()->where('name', 'CTHBM (68kg)')->exists())->toBeTrue();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.withdraw', [$event, $sportEvent, $teams['CHS']]))
        ->assertRedirect();

    expect($teams['CHS']->fresh()->qualification_status)->toBe(SportTeam::QUALIFICATION_DISQUALIFIED);
});

test('brackets are generated per locked weight class from named active entries only', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams] = createCombatMeet($organization, ['CHS', 'CEA', 'CTHBM']);
    $placeholder = SportTeam::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'name' => 'CBA (63kg)',
        'department' => 'CBA',
    ]);
    SportTeamMember::create(['sport_team_id' => $placeholder->id, 'name' => 'TBD']);
    $teams['CTHBM']->update(['qualification_status' => SportTeam::QUALIFICATION_DISQUALIFIED]);

    lockWeightClass($this, $organization, $event, $sportEvent, '63kg')->assertSessionHasNoErrors();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]), ['division' => '63kg'])
        ->assertSessionHasNoErrors();

    $seeded = $sportEvent->matches()->get()
        ->flatMap(fn (SportMatch $match): array => [$match->home_team_id, $match->away_team_id])
        ->filter()
        ->unique()
        ->values()
        ->all();

    expect($seeded)->toEqualCanonicalizing([$teams['CHS']->id, $teams['CEA']->id])
        ->and($sportEvent->matches()->count())->toBe(1);
});

test('a locked weight class with a single athlete cannot form a bracket', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createCombatMeet($organization, ['CHS']);
    lockWeightClass($this, $organization, $event, $sportEvent, '63kg')->assertSessionHasNoErrors();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]), ['division' => '63kg'])
        ->assertSessionHasErrors('fixtures');

    expect($sportEvent->matches()->count())->toBe(0);
});

test('unlocking a weight class discards an unplayed bracket but is refused once a match is scored', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createCombatMeet($organization);
    lockWeightClass($this, $organization, $event, $sportEvent, '63kg')->assertSessionHasNoErrors();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]))
        ->assertSessionHasNoErrors();
    expect($sportEvent->matches()->count())->toBe(1);

    unlockWeightClass($this, $organization, $event, $sportEvent, '63kg')->assertSessionHasNoErrors();
    expect($sportEvent->fresh()->isDisciplineLocked('63kg'))->toBeFalse()
        ->and($sportEvent->matches()->count())->toBe(0);

    lockWeightClass($this, $organization, $event, $sportEvent, '63kg')->assertSessionHasNoErrors();
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent->fresh()]))
        ->assertSessionHasNoErrors();
    $sportEvent->matches()->first()->update([
        'status' => SportMatch::STATUS_COMPLETED,
        'home_score' => 2,
        'away_score' => 0,
    ]);

    unlockWeightClass($this, $organization, $event, $sportEvent, '63kg')->assertSessionHasErrors('roster');
    expect($sportEvent->fresh()->isDisciplineLocked('63kg'))->toBeTrue();
});

test('tournament workspace exposes the weight class locks and generatable classes', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createCombatMeet($organization);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sportEvent]))
        ->assertInertia(fn ($page) => $page
            ->where('usesRosterLock', true)
            ->where('usesAthleticsResults', false)
            ->where('lockedDisciplines', [])
            ->where('generatableDivisions', [])
            ->where('canGenerateFixtures', false));

    lockWeightClass($this, $organization, $event, $sportEvent, '63kg')->assertSessionHasNoErrors();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.tournament.show', [$event, $sportEvent]))
        ->assertInertia(fn ($page) => $page
            ->has('lockedDisciplines.63kg')
            ->where('generatableDivisions', ['63kg'])
            ->where('canGenerateFixtures', true));
});

test('another organization cannot lock a weight class', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = createCombatMeet($organization);

    lockWeightClass($this, Organization::factory()->create(), $event, $sportEvent, '63kg')->assertForbidden();
});

test('roster lock rules cover athletics and combat sports only', function () {
    expect(CspcIntramuralsRules::usesRosterLock("Taekwondo (Men's)"))->toBeTrue()
        ->and(CspcIntramuralsRules::usesRosterLock("Arnis (Women's)"))->toBeTrue()
        ->and(CspcIntramuralsRules::usesRosterLock("Athletics (Men's)"))->toBeTrue()
        ->and(CspcIntramuralsRules::usesRosterLock("Basketball (Men's)"))->toBeFalse()
        ->and(CspcIntramuralsRules::isCombatWeightSport("Athletics (Men's)"))->toBeFalse()
        ->and(SportEvent::disciplineOfTeamName('CHS (86kg & above)'))->toBe('86kg & above')
        ->and(SportEvent::disciplineOfTeamName('CHS (100m)'))->toBe('100m')
        ->and(SportEvent::disciplineOfTeamName('CHS (Reserve)'))->toBeNull();
});

test('withdrawing an athlete after the bracket exists forfeits their match and advances the opponent', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $teams] = createCombatMeet($organization, ['CHS', 'CEA', 'CTHBM', 'CBA']);
    lockWeightClass($this, $organization, $event, $sportEvent, '63kg')->assertSessionHasNoErrors();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-fixtures', [$event, $sportEvent]), ['division' => '63kg'])
        ->assertSessionHasNoErrors();

    $withdrawn = $teams['CHS'];
    $firstRound = $sportEvent->matches()
        ->where(fn ($query) => $query->where('home_team_id', $withdrawn->id)->orWhere('away_team_id', $withdrawn->id))
        ->where('round', 1)
        ->firstOrFail();
    $opponentId = $firstRound->home_team_id === $withdrawn->id ? $firstRound->away_team_id : $firstRound->home_team_id;

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.withdraw', [$event, $sportEvent, $withdrawn]))
        ->assertRedirect();

    $firstRound->refresh();
    expect($firstRound->status)->toBe(SportMatch::STATUS_COMPLETED)
        ->and($firstRound->result_type)->toBe(SportMatch::RESULT_FORFEIT)
        ->and($firstRound->winnerTeamId())->toBe($opponentId)
        ->and($sportEvent->matches()
            ->where(fn ($query) => $query->where('home_team_id', $opponentId)->orWhere('away_team_id', $opponentId))
            ->where('round', 2)
            ->exists())->toBeTrue();
});
