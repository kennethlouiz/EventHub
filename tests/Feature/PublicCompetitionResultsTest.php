<?php

use App\Models\AthleticsResult;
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
use App\Support\SwissTournamentService;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

test('mixed competition results load cultural entries with a quoted rank column', function () {
    $event = Event::factory()->competition('sports_and_cultural')->create();
    SportEvent::factory()->for($event)->team()->create([
        'sport_type' => "Basketball (Men's)",
        'bracket_format' => 'double_elimination',
    ]);
    $contest = CulturalEvent::factory()->for($event)->create([
        'cultural_type' => 'Pop Solo',
    ]);
    CulturalEntry::query()->create([
        'cultural_event_id' => $contest->id,
        'department' => 'CCS',
        'contestant_name' => 'Unranked Performer',
    ]);
    CulturalEntry::query()->create([
        'cultural_event_id' => $contest->id,
        'department' => 'CAS',
        'contestant_name' => 'First Place Performer',
        'participation_status' => CulturalEntry::PARTICIPATED,
        'rank' => 1,
    ]);
    $contest->update(['finalized_at' => now()]);
    expect($contest->fresh()->isFinalized())->toBeTrue();
    $queries = [];
    DB::listen(function ($query) use (&$queries): void {
        $queries[] = $query->sql;
    });

    $response = $this->get(route('events.public.results', $event->share_slug))->assertOk();
    $categories = collect($response->inertiaProps('categories'))->keyBy('kind');
    expect($categories->keys()->all())->toBe(['sport', 'cultural'])
        ->and($categories['cultural']['placements'][0]['name'])->toBe('First Place Performer')
        ->and($categories['cultural']['placements'][1]['name'])->toBe('Unranked Performer');

    $entriesQuery = collect($queries)->first(fn (string $sql): bool => str_contains($sql, 'cultural_entries'));
    expect($entriesQuery)->not->toBeNull()
        ->and($entriesQuery)->toMatch('/["`]rank["`] is null/i');
});

test('guests can see late match results and standings through the archived event link', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->completed()->sports()->for($organization)->create(['archived_at' => now()]);
    $sport = SportEvent::factory()->for($event)->team()->create(['sport_type' => 'Basketball', 'bracket_format' => 'round_robin']);
    $home = SportTeam::factory()->for($sport)->create(['name' => 'Home Team']);
    $away = SportTeam::factory()->for($sport)->create(['name' => 'Away Team']);
    $home->memberships()->create(['student_id' => Student::factory()->create()->id]);
    $match = SportMatch::factory()->for($sport)->inProgress(32, 28)->create([
        'home_team_id' => $home->id,
        'away_team_id' => $away->id,
        'phase' => SportMatch::PHASE_ROUND_ROBIN,
        'scheduled_at' => null,
        'score_details' => ['private_marker' => 'internal score sheet'],
    ]);
    $url = route('events.public.results', ['event' => $event->share_slug]);

    $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('public/competition-results')
        ->where('auth.user', null)
        ->where('event.status', 'completed')
        ->missing('event.registrations')
        ->where('categories.0.matches.0.status', 'scheduled')
        ->where('categories.0.matches.0.home_score', null)
        ->where('categories.0.matches.0.score_display', null)
        ->where('categories.0.matches.0.home_team.name', 'Home Team')
        ->missing('categories.0.matches.0.home_team.players')
        ->missing('categories.0.matches.0.home_team.member_ids')
        ->missing('categories.0.matches.0.score_details')
    );

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sport, $match]), [
            'status' => 'completed',
            'score_mode' => 'direct',
            'home_score' => 72,
            'away_score' => 60,
        ])->assertRedirect()->assertSessionHasNoErrors();
    auth('organization')->logout();

    $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('auth.user', null)
        ->where('categories.0.matches.0.status', 'completed')
        ->where('categories.0.matches.0.home_score', 72)
        ->where('categories.0.matches.0.away_score', 60)
        ->where('categories.0.rankings.sections.0.rows.0.participant', 'Home Team')
    );
    expect($event->fresh()->status)->toBe('completed');
});

test('guests see cultural results only after rankings are finalized', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->completed()->cultural()->for($organization)->create();
    $contest = CulturalEvent::factory()->for($event)->create(['cultural_type' => 'Pop Solo']);
    $entry = CulturalEntry::query()->create([
        'cultural_event_id' => $contest->id,
        'department' => 'CCS',
        'contestant_name' => 'Campus Soloist',
        'notes' => 'Private entry note',
    ]);
    $url = route('events.public.results', $event->share_slug);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.scores.store', [$event, $contest, $entry]), [
            'judge_name' => 'Private Judge',
            'criteria_scores' => [
                'Tone Quality (Vocal Technique/Intonation)' => 38,
                'Musicianship (Dynamic nuances, interpretation, intonation, diction)' => 36,
                'Deportment' => 18,
            ],
            'remarks' => 'Private judge remarks',
        ])->assertRedirect()->assertSessionHasNoErrors();
    auth('organization')->logout();

    $this->get($url)->assertInertia(fn (Assert $page) => $page->has('categories.0.placements', 0));

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.cultural.participation.update', [$event, $contest, $entry]), ['participation_status' => 'participated'])
        ->assertSessionHasNoErrors();
    $this->post(route('organization.events.cultural.finalize', [$event, $contest]), ['podium_entry_ids' => [$entry->id]])
        ->assertRedirect()->assertSessionHasNoErrors();
    auth('organization')->logout();

    $this->get($url)->assertInertia(fn (Assert $page) => $page
        ->where('categories.0.placements.0.rank', 1)
        ->where('categories.0.placements.0.name', 'Campus Soloist')
        ->missing('categories.0.placements.0.scores')
        ->missing('categories.0.placements.0.notes')
    )->assertDontSee('Private Judge')->assertDontSee('Private judge remarks');
});

test('scoreless cultural results share participation and nonparticipation outcomes consistently', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->completed()->cultural()->for($organization)->create(['competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025]);
    $contest = CulturalEvent::factory()->for($event)->create([
        'cultural_type' => 'Mr. and Ms. Intramurals',
        'placement_points' => ['champion' => 20, 'first_runner_up' => 15, 'second_runner_up' => 10, 'third_runner_up' => 8, 'fourth_runner_up' => 6, 'participation' => 2],
    ]);
    $entries = collect(['CCS', 'CEA', 'CHS', 'CTDE', 'CAS'])->map(fn (string $department): CulturalEntry => CulturalEntry::create([
        'cultural_event_id' => $contest->id,
        'department' => $department,
        'contestant_name' => $department.' Representative',
        'participation_status' => $department === 'CAS' ? 'did_not_participate' : 'participated',
    ]));
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.finalize', [$event, $contest]), ['podium_entry_ids' => $entries->take(3)->pluck('id')->all()])
        ->assertSessionHasNoErrors();
    auth('organization')->logout();

    $this->get(route('events.public.results', $event->share_slug))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('categories.0.placements', 5)
        ->where('categories.0.placements.3.rank', null)
        ->where('categories.0.placements.3.result_label', 'Participation')
        ->where('categories.0.placements.3.points', 2)
        ->where('categories.0.placements.4.result_label', 'Did not participate')
        ->where('categories.0.placements.4.points', 0)
    );
    $response = $this->actingAs(Student::factory()->create(), 'student')->get(route('student.sports'))->assertOk();
    $studentEntries = collect($response->inertiaProps('events.data.0.cultural_events.0.entries'))->keyBy('department');
    expect($studentEntries['CTDE'])->toMatchArray(['rank' => null, 'points' => 2, 'result_label' => 'Participation'])
        ->and($studentEntries['CAS'])->toMatchArray(['rank' => null, 'points' => 0, 'result_label' => 'Did not participate']);
    foreach (['overallStandingsByEvent', 'culturalStandingsByEvent'] as $prop) {
        $totals = collect($response->inertiaProps("{$prop}.{$event->id}.departments"))->keyBy('department_code');
        $key = $prop === 'overallStandingsByEvent' ? 'total_points' : 'points';
        expect($totals['CTDE'][$key])->toBe(2)->and($totals['CAS'][$key])->toBe(0);
    }
});

test('guests can see athletics placements and marks', function () {
    $event = Event::factory()->completed()->sports()->create(['competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025]);
    $sport = SportEvent::factory()->for($event)->individual()->create(['sport_type' => "Athletics (Men's)"]);
    $team = SportTeam::factory()->for($sport)->create(['name' => 'CCS (100m)', 'department' => 'CCS']);
    $athlete = SportTeamMember::query()->create(['sport_team_id' => $team->id, 'name' => 'Campus Runner']);
    AthleticsResult::factory()->create([
        'sport_event_id' => $sport->id,
        'sport_team_id' => $team->id,
        'sport_team_member_id' => $athlete->id,
        'discipline' => '100m',
        'status' => 'finished',
        'place' => 1,
        'mark' => 11.25,
    ]);

    $response = $this->get(route('events.public.results', $event->share_slug))->assertOk();
    $rankings = collect($response->inertiaProps('categories.0.rankings.sections'))->keyBy('key');
    expect($rankings['100m']['rows'][0])->toMatchArray([
        'participant' => 'Campus Runner', 'place' => 1, 'metric' => 11.25,
    ]);
});

test('guests can see published Swiss results and cannot see the next round draft', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->completed()->competition('custom')->for($organization)->create();
    $category = CulturalEvent::factory()->for($event)->create(['cultural_type' => 'Campus Chess', 'competition_format' => 'swiss']);
    $this->actingAs($organization, 'organization');
    $service = app(SwissTournamentService::class);
    $tournament = $service->configure($category, ['max_players' => 8, 'round_count' => 2]);
    $revision = fn () => $tournament->fresh()->revision;

    for ($index = 0; $index < 4; $index++) {
        $student = Student::factory()->create();
        EventRegistration::factory()->for($event)->for($student)->create(['status' => 'registered']);
        $service->addPlayer($tournament, $revision(), $student->id);
    }

    $service->draft($tournament, $revision());
    $round = $tournament->rounds()->firstOrFail();
    $service->publish($tournament, $revision(), $round->id);
    foreach ($round->pairings as $pairing) {
        $service->result($tournament, $revision(), $pairing->id, 'white_win', null);
    }
    $service->draft($tournament, $revision());
    expect($tournament->rounds()->count())->toBe(2);
    auth('organization')->logout();

    $this->get(route('events.public.results', $event->share_slug))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('auth.user', null)
        ->has('categories.0.standings', 4)
        ->where('categories.0.standings.0.points', 1)
        ->has('categories.0.rounds', 1)
        ->where('categories.0.rounds.0.pairings.0.result', 'white_win')
        ->missing('categories.0.rounds.0.pairings.0.white_player_id')
        ->missing('categories.0.standings.0.student_id')
        ->missing('categories.0.audits')
    );
});

test('the public results route is limited to visible competitions', function (string $status, string $category, int $expected) {
    $event = Event::factory()->create(['status' => $status, 'category' => $category]);

    $this->get(route('events.public.results', $event->share_slug))->assertStatus($expected);
})->with([
    'published competition' => ['published', 'competition', 200],
    'ongoing competition' => ['ongoing', 'competition', 200],
    'draft competition' => ['draft', 'competition', 404],
    'cancelled competition' => ['cancelled', 'competition', 404],
    'published workshop' => ['published', 'workshop', 404],
]);
