<?php

use App\Events\CompetitionUpdated;
use App\Events\LiveSportScoreUpdated;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\Student;
use App\Support\LiveSportScore;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Event as Events;

test('live score events broadcast only display values to the private competition channel', function () {
    $update = new LiveSportScoreUpdated(91, 256, [
        'home_score' => 25,
        'away_score' => 23,
        'score_details' => ['private_note' => 'scorekeeper draft'],
        'score_display' => '25 - 23',
    ]);

    expect($update)->toBeInstanceOf(ShouldBroadcastNow::class)
        ->and($update->broadcastOn()[0]->name)->toBe('private-competition.91')
        ->and($update->broadcastAs())->toBe('LiveSportScoreUpdated')
        ->and($update->broadcastWith())->toBe([
            'event_id' => 91,
            'match_id' => 256,
            'home_score' => 25,
            'away_score' => 23,
            'score_display' => '25 - 23',
        ]);
});

test('live basketball scores reach students without saving the match until the game finishes', function () {
    $organization = Organization::factory()->create();
    $student = Student::factory()->create();
    $event = Event::factory()->competition('sports')->for($organization)->create([
        'status' => 'ongoing',
        'start_datetime' => now()->subDay(),
        'end_datetime' => now()->addDay(),
    ]);
    $sport = SportEvent::factory()->for($event)->team()->create([
        'sport_type' => "Basketball (Men's)",
        'bracket_format' => 'double_elimination',
    ]);
    $home = SportTeam::factory()->for($sport)->create();
    $away = SportTeam::factory()->for($sport)->create();
    $match = SportMatch::factory()->inProgress(5, 0)->create([
        'sport_event_id' => $sport->id,
        'home_team_id' => $home->id,
        'away_team_id' => $away->id,
        'phase' => SportMatch::PHASE_WINNERS_BRACKET,
    ]);
    $details = ['periods' => [
        ['name' => 'Q1', 'home' => 8, 'away' => 0],
        ['name' => 'Q2', 'home' => 0, 'away' => 0],
        ['name' => 'Q3', 'home' => 0, 'away' => 0],
        ['name' => 'Q4', 'home' => 0, 'away' => 0],
    ]];
    Events::fake([LiveSportScoreUpdated::class, CompetitionUpdated::class]);
    $url = route('organization.events.tournament.matches.live-score', [$event, $sport, $match]);
    $payload = [
        'home_score' => 8,
        'away_score' => 0,
        'score_details' => $details,
        'expected_home_team_id' => $home->id,
        'expected_away_team_id' => $away->id,
    ];

    $this->actingAs($student, 'student')->postJson($url, $payload)->assertForbidden();
    Events::assertNotDispatched(LiveSportScoreUpdated::class);

    $this->actingAs($organization, 'organization')->postJson(
        $url,
        $payload,
    )->assertOk()->assertJsonPath('home_score', 8);

    expect($match->fresh()->home_score)->toBe(5)
        ->and($match->fresh()->score_details)->toBeNull();
    Events::assertDispatched(LiveSportScoreUpdated::class, fn (LiveSportScoreUpdated $update): bool => $update->eventId === $event->id && $update->matchId === $match->id && $update->score['home_score'] === 8
    );
    Events::assertNotDispatched(CompetitionUpdated::class);

    $this->actingAs($student, 'student')->get(route('student.sports'))->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('liveMatches.0.home_score', 8)
            ->where('tournaments.0.matches.0.home_score', 8)
        );

    $this->actingAs($organization, 'organization')->patch(
        route('organization.events.tournament.matches.update', [$event, $sport, $match]),
        [
            'status' => 'completed',
            'score_mode' => 'detailed',
            'home_score' => 8,
            'away_score' => 0,
            'score_details' => $details,
            'expected_home_team_id' => $home->id,
            'expected_away_team_id' => $away->id,
        ],
    )->assertRedirect()->assertSessionHasNoErrors();

    expect($match->fresh()->home_score)->toBe(8)
        ->and(app(LiveSportScore::class)->get($match->fresh()))->toBeNull()
        ->and(Cache::store(config('realtime.live_score_cache_store'))->has('competition.live-score.'.$match->id))->toBeFalse();
    Events::assertDispatched(CompetitionUpdated::class);

    $this->actingAs($student, 'student')->get(route('student.sports'))->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('liveMatches', 0)
            ->where('tournaments.0.matches.0.home_score', 8)
        );
});
