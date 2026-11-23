<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\Student;
use App\Support\CspcIntramuralsRules;
use App\Support\PublicStoragePath;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('competition event creation auto-provisions official sports templates when sports omitted', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();

    $payload = [
        'title' => 'CCS Sportsfest 2026',
        'description' => 'Annual CCS intramural sports fest.',
        'category' => 'competition',
        'competition_kind' => 'sports_and_cultural',
        'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        'venue' => 'Main Gymnasium',
        'start_datetime' => now()->addDays(2)->format('Y-m-d H:i:s'),
        'end_datetime' => now()->addDays(4)->format('Y-m-d H:i:s'),
        'is_published' => false,
        'declared_teams' => [
            ['name' => 'Zephyr', 'code' => 'ZPH', 'color' => '#0284c7', 'avatar' => UploadedFile::fake()->image('zephyr.png')->size(10240)],
            ['name' => 'Wind', 'code' => 'WND', 'color' => '#10b981'],
            ['name' => 'Fire', 'code' => 'FIR', 'color' => '#ef4444'],
            'Water',
        ],
    ];

    $invalid = $payload;
    $invalid['declared_teams'][0]['avatar'] = UploadedFile::fake()->create('invalid.txt');
    $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), $invalid)
        ->assertSessionHasErrors('declared_teams.0.avatar');

    $response = $this->post(route('organization.sports.store'), $payload);

    $response->assertRedirect(route('organization.sports'));

    $event = Event::where('title', 'CCS Sportsfest 2026')->first();
    expect($event)->not->toBeNull();

    // Check declared teams
    expect($event->competitionTeams()->count())->toBe(4);
    expect($event->competitionTeams()->pluck('name')->all())
        ->toContain('Zephyr', 'Wind', 'Fire', 'Water');
    $zephyr = $event->competitionTeams()->where('name', 'Zephyr')->firstOrFail();
    Storage::disk('public')->assertExists($zephyr->logo_path);

    // Check that official sport templates were automatically provisioned
    expect($event->sportEvents()->count())->toBe(count(CspcIntramuralsRules::getOfficialSportsTemplates()));
    $sportTypes = $event->sportEvents()->pluck('sport_type')->all();
    expect($sportTypes)->toContain(
        "Basketball (Men's)",
        "Basketball (Women's)",
        "Volleyball (Men's)",
        "Volleyball (Women's)",
        "Sepak Takraw (Men's)",
        "Chess (Men's)",
        "Chess (Women's)",
        "Badminton (Men's)",
        "Badminton (Women's)",
        "Table Tennis (Men's)",
        "Table Tennis (Women's)",
        "Lawn Tennis (Men's)",
        "Lawn Tennis (Women's)",
        'E-Games (Mobile Legends: Bang Bang)',
        'E-Games (Call of Duty: Mobile)',
    );

    // Check basketball has official FIBA rules and single elimination attached
    $basketball = $event->sportEvents()->where('sport_type', "Basketball (Men's)")->first();
    expect($basketball->bracket_format)->toBe('single_elimination');
    expect($basketball->match_duration_minutes)->toBe(40);
});

test('declared avatars replace and restore sport logos throughout competition results', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->sports()->published()->create([
        'organization_id' => $organization->id,
        'start_datetime' => now()->addDay(),
        'end_datetime' => now()->addDays(2),
    ]);
    $sport = SportEvent::factory()->team()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'bracket_format' => 'round_robin',
    ]);
    $declared = $event->competitionTeams()->create(['name' => 'Falcons', 'code' => 'CCS', 'department' => 'CCS']);
    $home = SportTeam::factory()->create([
        'sport_event_id' => $sport->id,
        'competition_team_id' => $declared->id,
        'department' => 'CCS',
        'logo_path' => 'team-logos/legacy.png',
    ]);
    $away = SportTeam::factory()->create(['sport_event_id' => $sport->id, 'department' => 'CEA']);
    SportMatch::factory()->completed()->create([
        'sport_event_id' => $sport->id,
        'home_team_id' => $home->id,
        'away_team_id' => $away->id,
        'phase' => SportMatch::PHASE_ROUND_ROBIN,
    ]);
    Storage::disk('public')->put($home->logo_path, 'sport logo');

    $this->actingAs($organization, 'organization');
    $avatarRoute = route('organization.events.competition-teams.avatar', [$event, $declared]);
    $this->post($avatarRoute, ['_method' => 'PATCH', 'avatar' => UploadedFile::fake()->image('first.png')])->assertOk();
    $firstPath = $declared->fresh()->logo_path;
    Storage::disk('public')->assertExists($firstPath);

    $this->post($avatarRoute, ['_method' => 'PATCH', 'avatar' => UploadedFile::fake()->image('replacement.jpg')])->assertOk();
    $secondPath = $declared->fresh()->logo_path;
    expect($secondPath)->not->toBe($firstPath);
    $logoUrl = PublicStoragePath::toUrl($secondPath);
    Storage::disk('public')->assertExists($secondPath);
    Storage::disk('public')->assertMissing($firstPath);

    $this->getJson(route('organization.events.competition-details', $event))
        ->assertJsonPath('declared_teams.0.logo_url', $logoUrl)
        ->assertJsonPath('can_edit_declared_team_avatars', true);
    $workspace = route('organization.events.tournament.show', [$event, $sport]);
    $this->get($workspace)->assertInertia(fn ($page) => $page
        ->where('teams.data.0.logo_url', $logoUrl)
        ->where('teams.data.0.own_logo_url', PublicStoragePath::toUrl($home->logo_path))
        ->where('matches.data.0.home_team.logo_url', $logoUrl)
        ->where('standings.0.logo_url', $logoUrl)
        ->where('sportRankings.sections.0.rows.0.logo_url', $logoUrl)
        ->where('overallDepartmentStandings.departments.0.logo_url', $logoUrl)
    );

    $this->patchJson($avatarRoute, ['remove_avatar' => true])->assertOk()->assertJsonPath('logo_url', null);
    Storage::disk('public')->assertMissing($secondPath);
    Storage::disk('public')->assertExists($home->logo_path);
    $this->get($workspace)->assertInertia(fn ($page) => $page
        ->where('teams.data.0.logo_url', PublicStoragePath::toUrl($home->logo_path))
    );
});

test('invalid or failed avatar replacements preserve the saved avatar', function () {
    $disk = Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->sports()->published()->create(['organization_id' => $organization->id]);
    $team = $event->competitionTeams()->create(['name' => 'Falcons']);
    $this->actingAs($organization, 'organization');
    $route = route('organization.events.competition-teams.avatar', [$event, $team]);
    $this->post($route, ['_method' => 'PATCH', 'avatar' => UploadedFile::fake()->image('first.png')])->assertOk();
    $path = $team->fresh()->logo_path;

    foreach ([UploadedFile::fake()->create('invalid.txt'), UploadedFile::fake()->image('oversized.png')->size(10241)] as $file) {
        $this->post($route, ['_method' => 'PATCH', 'avatar' => $file], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('avatar');
    }

    $failedDisk = Mockery::mock(FilesystemAdapter::class);
    $failedDisk->shouldReceive('putFileAs')->once()->andReturn(false);
    Storage::shouldReceive('disk')->with('public')->andReturn($failedDisk);
    $this->post($route, ['_method' => 'PATCH', 'avatar' => UploadedFile::fake()->image('replacement.png')], ['Accept' => 'application/json'])
        ->assertUnprocessable()->assertJsonValidationErrors('avatar');
    expect($team->fresh()->logo_path)->toBe($path);
    $disk->assertExists($path);
});

test('declared team avatars accept images up to the ten megabyte limit', function (int $size) {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->sports()->published()->create(['organization_id' => $organization->id]);
    $team = $event->competitionTeams()->create(['name' => 'Falcons']);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.competition-teams.avatar', [$event, $team]), [
            '_method' => 'PATCH',
            'avatar' => UploadedFile::fake()->image('avatar.png')->size($size),
        ], ['Accept' => 'application/json'])
        ->assertOk();

    $path = $team->fresh()->logo_path;
    expect($path)->not->toBeNull();
    Storage::disk('public')->assertExists($path);
})->with([2049, 5120, 10240]);

test('declared avatar edits are limited to the event and close when it concludes', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->sports()->published()->create(['organization_id' => $organization->id]);
    $otherEvent = Event::factory()->sports()->published()->create(['organization_id' => $organization->id]);
    $team = $event->competitionTeams()->create(['name' => 'Falcons']);
    $route = route('organization.events.competition-teams.avatar', [$event, $team]);

    $this->actingAs(Organization::factory()->create(), 'organization')
        ->patchJson($route, ['remove_avatar' => true])->assertForbidden();
    $this->actingAs($organization, 'organization')
        ->patchJson(route('organization.events.competition-teams.avatar', [$otherEvent, $team]), ['remove_avatar' => true])
        ->assertNotFound();

    $event->update(['status' => 'completed', 'start_datetime' => now()->subDays(2), 'end_datetime' => now()->subDay()]);
    $this->patchJson($route, ['remove_avatar' => true])->assertForbidden();
    $this->getJson(route('organization.events.competition-details', $event))
        ->assertJsonPath('can_edit_declared_team_avatars', false);
});

test('organization can only add declared teams to a sport event', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    // Declare teams: Zephyr, Wind, Fire, Water
    $event->syncDeclaredTeams([
        ['name' => 'Zephyr', 'code' => 'ZPH'],
        ['name' => 'Wind', 'code' => 'WND'],
        ['name' => 'Fire', 'code' => 'FIR'],
        ['name' => 'Water', 'code' => 'WTR'],
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
    ]);

    $zephyr = $event->competitionTeams()->where('name', 'Zephyr')->first();

    // 1. Adding declared team Zephyr succeeds
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Zephyr',
            'competition_team_id' => $zephyr->id,
        ])
        ->assertRedirect();

    expect($sportEvent->teams()->count())->toBe(1);
    expect($sportEvent->teams()->first()->name)->toBe('Zephyr');
    expect($sportEvent->teams()->first()->competition_team_id)->toBe($zephyr->id);

    // 2. Adding undeclared team "Earth" fails validation
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Earth',
        ])
        ->assertSessionHasErrors(['name']);

    expect($sportEvent->teams()->count())->toBe(1);

    // 3. Adding Zephyr again to the same sport fails validation (duplicate team in sport)
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Zephyr',
            'competition_team_id' => $zephyr->id,
        ])
        ->assertSessionHasErrors(['name']);

    expect($sportEvent->teams()->count())->toBe(1);
});

test('organization can declare a team directly and then assign it to a sport', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Volleyball',
        'format' => 'team',
    ]);

    // Declare team via competition-teams endpoint
    $response = $this->actingAs($organization, 'organization')
        ->post(route('organization.events.competition-teams.store', $event), [
            'name' => 'Storm',
            'code' => 'STM',
            'color' => '#8b5cf6',
        ]);

    $response->assertRedirect();

    $declaredTeam = $event->competitionTeams()->where('name', 'Storm')->first();
    expect($declaredTeam)->not->toBeNull();
    expect($declaredTeam->code)->toBe('STM');

    // Now assign Storm to Volleyball
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Storm',
            'competition_team_id' => $declaredTeam->id,
        ])
        ->assertRedirect();

    expect($sportEvent->teams()->where('name', 'Storm')->exists())->toBeTrue();
});

test('roster enforces sport template player limits', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    // Sepak Takraw: max_players = 4 according to official CSPC rules
    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Sepak Takraw',
        'format' => 'team',
    ]);

    $team = SportTeam::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'name' => 'Takraw Warriors',
    ]);

    // Create 5 students
    $students = Student::factory()->count(5)->create();

    // Register all students to the event
    foreach ($students as $student) {
        EventRegistration::factory()->create([
            'event_id' => $event->id,
            'student_id' => $student->id,
            'status' => 'registered',
        ]);
    }

    // Updating roster with 4 players succeeds (limit is 4)
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $team]), [
            'name' => 'Shuttle Masters',
            'student_ids' => [
                $students[0]->id,
                $students[1]->id,
                $students[2]->id,
                $students[3]->id,
            ],
        ])
        ->assertRedirect();

    expect($team->students()->count())->toBe(4);

    // Updating roster with 5 players fails because Badminton max is 4
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $team]), [
            'name' => 'Shuttle Masters',
            'student_ids' => [
                $students[0]->id,
                $students[1]->id,
                $students[2]->id,
                $students[3]->id,
                $students[4]->id,
            ],
        ])
        ->assertSessionHasErrors(['student_ids']);
});

test('organization can add team players by typing names directly without mentioning accounts', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'Fire', 'code' => 'FIR'],
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Basketball',
        'format' => 'team',
    ]);

    $fire = $event->competitionTeams()->where('name', 'Fire')->first();

    // Add Fire team with 3 typed player names directly without any account
    $response = $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Fire',
            'competition_team_id' => $fire->id,
            'player_names' => [
                'Juan Dela Cruz',
                'Pedro Penduko',
                'Jose Rizal',
            ],
        ]);

    $response->assertRedirect();

    $team = $sportEvent->teams()->where('name', 'Fire')->first();
    expect($team)->not->toBeNull();
    // 3 real players + 2 TBD slots padded to meet min_players (5 for Basketball)
    expect($team->memberships()->where('name', '!=', 'TBD')->count())->toBe(3);
    expect($team->memberships()->where('name', 'TBD')->count())->toBe(2);
    expect($team->memberships()->count())->toBe(5);

    $memberNames = $team->memberships()->pluck('name')->all();
    expect($memberNames)->toContain('Juan Dela Cruz', 'Pedro Penduko', 'Jose Rizal');

    // All student_ids are null because no accounts were mentioned (or TBD)
    expect($team->memberships()->whereNull('student_id')->count())->toBe(5);

    // Now update the team: add another custom player name
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $team]), [
            'name' => 'Fire',
            'player_names' => [
                'Juan Dela Cruz',
                'Pedro Penduko',
                'Jose Rizal',
                'Andres Bonifacio',
            ],
        ])
        ->assertRedirect();

    expect($team->refresh()->memberships()->where('name', '!=', 'TBD')->count())->toBe(4);
    expect($team->memberships()->where('name', 'TBD')->count())->toBe(1);
    expect($team->memberships()->count())->toBe(5);
    expect($team->memberships()->pluck('name')->all())->toContain('Andres Bonifacio');
});

test('organization must tag individual participants to a declared team in competition events', function () {
    $organization = Organization::factory()->create();

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'Zephyr', 'code' => 'ZPH', 'color' => '#0284c7'],
        ['name' => 'Fire', 'code' => 'FIR', 'color' => '#ef4444'],
    ]);

    $sportEvent = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => 'Badminton',
        'format' => 'individual',
    ]);

    $zephyr = $event->competitionTeams()->where('name', 'Zephyr')->first();
    $fire = $event->competitionTeams()->where('name', 'Fire')->first();

    // 1. Adding individual without declared team fails
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Juan Dela Cruz',
        ])
        ->assertSessionHasErrors(['competition_team_id']);

    // 2. Adding individual with declared team Zephyr succeeds
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.teams.store', [$event, $sportEvent]), [
            'name' => 'Juan Dela Cruz',
            'competition_team_id' => $zephyr->id,
        ])
        ->assertRedirect();

    $player = $sportEvent->teams()->where('name', 'Juan Dela Cruz')->first();
    expect($player)->not->toBeNull();
    expect($player->competition_team_id)->toBe($zephyr->id);
    expect($player->competitionTeam->name)->toBe('Zephyr');

    // 3. Updating individual to represent Fire succeeds
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.teams.update', [$event, $sportEvent, $player]), [
            'name' => 'Juan Dela Cruz',
            'competition_team_id' => $fire->id,
        ])
        ->assertRedirect();

    expect($player->refresh()->competition_team_id)->toBe($fire->id);
    expect($player->competitionTeam->name)->toBe('Fire');
});
