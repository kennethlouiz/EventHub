<?php

use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\CulturalScore;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\Student;

test('student sports page lists published sport events', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    $sportEvent = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Campus Basketball Finals',
    ]);

    SportEvent::factory()->create([
        'event_id' => $sportEvent->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
    ]);

    Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Regular Seminar',
    ]);

    Event::factory()->draft()->create([
        'organization_id' => $organization->id,
        'title' => 'Draft Sport Event',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.sports'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/sports')
            ->has('events.data', 1)
            ->where('events.data.0.id', $sportEvent->id)
            ->where('events.data.0.title', 'Campus Basketball Finals')
            ->where('events.data.0.sport_event.sport_type', 'Basketball')
            ->has('liveMatches')
            ->has('upcomingMatches')
            ->has('recentMatches')
            ->has('tournaments', 1)
        );
});

test('student sports payload identifies matches for each sport category', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->competition('sports')->create();
    $basketball = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
    ]);
    $volleyball = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Volleyball',
    ]);

    foreach ([$basketball, $volleyball] as $index => $sportEvent) {
        $teams = SportTeam::factory()->count(2)->create([
            'sport_event_id' => $sportEvent->id,
        ]);
        SportMatch::factory()->create([
            'sport_event_id' => $sportEvent->id,
            'home_team_id' => $teams[0]->id,
            'away_team_id' => $teams[1]->id,
            'status' => SportMatch::STATUS_SCHEDULED,
            'scheduled_at' => now()->addDays($index + 1),
        ]);
    }

    $this->actingAs($student, 'student')
        ->get(route('student.sports'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('tournaments', 2)
            ->where('upcomingMatches', fn ($matches) => collect($matches)
                ->pluck('tournament_id')
                ->sort()
                ->values()
                ->all() === collect([$basketball->id, $volleyball->id])
                ->sort()
                ->values()
                ->all())
        );
});

test('student sports page lists cultural-only published competitions', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    $culturalCompetition = Event::factory()->published()->competition('cultural')->create([
        'organization_id' => $organization->id,
        'title' => 'Campus Cultural Night',
    ]);

    CulturalEvent::factory()->create([
        'event_id' => $culturalCompetition->id,
        'cultural_type' => 'Dance',
    ]);

    Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Academic Workshop',
        'category' => 'academic',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.sports'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/sports')
            ->has('events.data', 1)
            ->where('events.data.0.id', $culturalCompetition->id)
            ->where('events.data.0.title', 'Campus Cultural Night')
            ->has('events.data.0.cultural_events', 1)
            ->where('events.data.0.cultural_events.0.cultural_type', 'Dance')
            ->has('tournaments', 0)
        );
});

test('student sports page excludes non-sport published events', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Academic Workshop',
        'category' => 'academic',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.sports'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/sports')
            ->has('events.data', 0)
            ->has('liveMatches', 0)
            ->has('tournaments', 0)
        );
});

test('student sports page includes live matches and standings from real tournament data', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    $event = Event::factory()->published()->competition('sports')->create([
        'organization_id' => $organization->id,
        'title' => 'Intramurals',
        'status' => 'ongoing',
        'start_datetime' => now()->subDay(),
        'end_datetime' => now()->addDay(),
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
        'bracket_format' => 'round_robin',
        'playoff_format' => 'single_elimination',
        'playoff_qualifiers' => 2,
    ]);

    $home = SportTeam::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'name' => 'CCS Giallo',
        'department' => 'CCS',
    ]);
    $away = SportTeam::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'name' => 'CEA Argento',
        'department' => 'CEA',
    ]);
    $home->memberships()->create([
        'student_id' => $student->id,
        'name' => null,
    ]);
    $home->update([
        'seed' => 1,
        'qualification_status' => SportTeam::QUALIFICATION_QUALIFIED,
    ]);
    $away->update([
        'seed' => 2,
        'qualification_status' => SportTeam::QUALIFICATION_QUALIFIED,
    ]);
    $sportEvent->update([
        'qualification_finalized_at' => now(),
        'champion_team_id' => $home->id,
    ]);

    SportMatch::factory()->inProgress(12, 8)->create([
        'sport_event_id' => $sportEvent->id,
        'home_team_id' => $home->id,
        'away_team_id' => $away->id,
        'round' => 1,
        'venue' => 'CSPC Gymnasium',
    ]);

    SportMatch::factory()->completed(20, 15)->create([
        'sport_event_id' => $sportEvent->id,
        'home_team_id' => $home->id,
        'away_team_id' => $away->id,
        'round' => 1,
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.sports'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/sports')
            ->has('liveMatches', 1)
            ->where('liveMatches.0.home_team.name', 'CCS Giallo')
            ->where('liveMatches.0.away_team.name', 'CEA Argento')
            ->where('liveMatches.0.tournament_id', $sportEvent->id)
            ->where('liveMatches.0.sport_type', 'Basketball')
            ->where('liveMatches.0.event_id', $event->id)
            ->where('liveMatches.0.event_title', 'Intramurals')
            ->has('recentMatches', 1)
            ->has('tournaments', 1)
            ->where('tournaments.0.sport_type', 'Basketball')
            ->where('tournaments.0.playoff_format', 'single_elimination')
            ->where('tournaments.0.playoff_qualifiers', 2)
            ->where('tournaments.0.qualification_finalized_at', fn ($value) => is_string($value))
            ->where('tournaments.0.champion.name', 'CCS Giallo')
            ->where('tournaments.0.teams.0.qualification_status', 'qualified')
            ->where('tournaments.0.teams.0.is_my_team', true)
            ->where('tournaments.0.teams.0.players.0.id', $student->id)
            ->has('tournaments.0.matches', 2)
            ->where('tournaments.0.matches.0.home_team.name', 'CCS Giallo')
            ->where('tournaments.0.matches.0.away_team.name', 'CEA Argento')
            ->has('tournaments.0.standings', 2)
            ->where('tournaments.0.standings.0.team_name', 'CCS Giallo')
            ->where('tournaments.0.standings.0.wins', 1)
            ->where('tournaments.0.standings.0.points', 3)
        );
});

test('student sports payload exposes cultural results without judge scorecards or criteria', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->competition('cultural')->create();

    $finalized = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Pop Solo',
    ]);
    $winner = CulturalEntry::create([
        'cultural_event_id' => $finalized->id,
        'department' => 'CCS',
        'contestant_name' => 'CCS Singer',
        'final_score' => 92.5,
        'rank' => 1,
        'deductions' => 1,
        'notes' => 'Internal organizer note',
    ]);
    CulturalEntry::create([
        'cultural_event_id' => $finalized->id,
        'department' => 'CHS',
        'contestant_name' => 'CHS Singer',
        'final_score' => 88,
        'rank' => 2,
    ]);
    CulturalScore::create([
        'cultural_entry_id' => $winner->id,
        'judge_name' => 'Judge Secret',
        'criteria_scores' => ['Voice quality' => 45],
        'subtotal' => 93.5,
        'deductions' => 1,
        'total_score' => 92.5,
    ]);

    $pending = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Kundiman',
    ]);
    CulturalEntry::create([
        'cultural_event_id' => $pending->id,
        'department' => 'CEA',
        'contestant_name' => 'CEA Singer',
        'rank' => null,
    ]);

    $response = $this->actingAs($student, 'student')
        ->get(route('student.sports'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/sports')
            ->has('events.data.0.cultural_events', 2)
            ->where('events.data.0.cultural_events.1.cultural_type', 'Pop Solo')
            ->where('events.data.0.cultural_events.1.category', 'Musical')
            ->where('events.data.0.cultural_events.1.is_finalized', true)
            ->where('events.data.0.cultural_events.1.entries.0.rank', 1)
            ->where('events.data.0.cultural_events.1.entries.0.points', 5)
            ->where('events.data.0.cultural_events.1.entries.1.points', 4)
            ->has('events.data.0.cultural_events.1.points_table')
            ->where('events.data.0.cultural_events.0.is_finalized', false)
            ->where('events.data.0.cultural_events.0.entries.0.points', null)
            ->where("culturalStandingsByEvent.{$event->id}.contests_total", 2)
            ->where("culturalStandingsByEvent.{$event->id}.contests_finalized", 1)
            ->where("culturalStandingsByEvent.{$event->id}.departments.0.department_code", 'CCS')
            ->where("culturalStandingsByEvent.{$event->id}.departments.0.points", 5)
        );

    $payload = json_encode($response->viewData('page')['props']['events']);

    expect($payload)
        ->not->toContain('Judge Secret')
        ->not->toContain('criteria_scores')
        ->not->toContain('Voice quality')
        ->not->toContain('Internal organizer note')
        ->not->toContain('deduction_details');
});

test('unfinished matches of an ended event are never live for students', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->competition('sports')->create([
        'status' => 'completed',
        'start_datetime' => now()->subDays(3),
        'end_datetime' => now()->subDay(),
    ]);
    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
    ]);
    $home = SportTeam::factory()->create(['sport_event_id' => $sportEvent->id]);
    $away = SportTeam::factory()->create(['sport_event_id' => $sportEvent->id]);

    SportMatch::factory()->inProgress(0, 0)->create([
        'sport_event_id' => $sportEvent->id,
        'home_team_id' => $home->id,
        'away_team_id' => $away->id,
    ]);
    SportMatch::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'home_team_id' => $home->id,
        'away_team_id' => $away->id,
        'status' => SportMatch::STATUS_SCHEDULED,
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.sports'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('liveMatches', 0)
            ->has('upcomingMatches', 0)
            ->has('tournaments.0.matches', 2)
            ->where('tournaments.0.matches.0.display_status', 'unscored')
            ->where('tournaments.0.matches.1.display_status', 'unscored')
            ->where("eventStats.{$event->id}.matches_total", 2)
        );
});
