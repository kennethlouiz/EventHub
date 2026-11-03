<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\SportTeamMember;
use App\Models\Student;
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

test('organization generates configured playoffs after round robin completion', function () {
    $organization = Organization::factory()->create();
    $event = createSportTournament($organization, [
        'bracket_format' => 'round_robin',
        'playoff_format' => 'single_elimination',
        'playoff_qualifiers' => 4,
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

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.generate-playoffs', [$event, $sportEvent]))
        ->assertRedirect()
        ->assertSessionDoesntHaveErrors();

    expect($sportEvent->matches()
        ->where('phase', SportMatch::PHASE_WINNERS_BRACKET)
        ->count())->toBe(3);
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
        ->and($match->fresh()->home_score)->toBe(0)
        ->and($match->fresh()->away_score)->toBe(0);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_IN_PROGRESS,
            'home_score' => 7,
            'away_score' => 5,
        ])
        ->assertRedirect();

    expect($match->fresh()->home_score)->toBe(7)
        ->and($match->fresh()->away_score)->toBe(5);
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

test('scheduling actions are blocked for other organizations and concluded events', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent] = scheduledRoundRobin($organization);
    $payload = [
        'schedule_start_time' => '09:00',
        'schedule_end_time' => '17:00',
        'match_duration_minutes' => 45,
        'minimum_rest_minutes' => 20,
    ];

    $this->actingAs(Organization::factory()->create(), 'organization')
        ->post(route('organization.events.tournament.auto-schedule', [$event, $sportEvent]), ['mode' => 'fill'])
        ->assertForbidden();
    $this->actingAs(Organization::factory()->create(), 'organization')
        ->patch(route('organization.events.tournament.schedule-settings.update', [$event, $sportEvent]), $payload)
        ->assertForbidden();

    $event->update([
        'status' => 'completed',
        'start_datetime' => now()->subDays(3),
        'end_datetime' => now()->subDay(),
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.auto-schedule', [$event, $sportEvent]), ['mode' => 'fill'])
        ->assertForbidden();
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.schedule-settings.update', [$event, $sportEvent]), $payload)
        ->assertForbidden();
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
            'stats',
        ]);

    expect($response->json('id'))->toBe($event->id);
    expect($response->json('sports.0.sport_type'))->toBe('Volleyball');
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
