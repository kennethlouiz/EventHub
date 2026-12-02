<?php

use App\Broadcasting\CompetitionChannel;
use App\Events\CompetitionUpdated;
use App\Models\Admin;
use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\Student;
use App\Support\EventCollaboration;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use App\Support\SwissTournamentService;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Contracts\Broadcasting\ShouldRescue;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event as Events;

test('competition broadcast contains only an event identifier on its private channel', function () {
    $notification = new CompetitionUpdated(42);
    expect($notification)->toBeInstanceOf(ShouldBroadcastNow::class)
        ->toBeInstanceOf(ShouldRescue::class)
        ->and($notification->broadcastWith())->toBe(['event_id' => 42])
        ->and($notification->broadcastAs())->toBe('CompetitionUpdated')
        ->and($notification->broadcastOn()[0]->name)->toBe('private-competition.42');
});

test('competition broadcasts immediately only after a successful transaction', function () {
    Broadcast::spy();
    DB::beginTransaction();
    CompetitionUpdated::dispatch(42);
    Broadcast::shouldNotHaveReceived('queue');
    DB::rollBack();
    Broadcast::shouldNotHaveReceived('queue');
    DB::transaction(function (): void {
        CompetitionUpdated::dispatch(42);
        Broadcast::shouldNotHaveReceived('queue');
    });
    Broadcast::shouldHaveReceived('queue')->once()->withArgs(fn (CompetitionUpdated $notification): bool => $notification->eventId === 42);
});

test('private channel authorization supports each session guard', function (string $guard) {
    $organization = Organization::factory()->create();
    $competition = Event::factory()->competition()->draft()->create(['organization_id' => $organization->id]);
    $user = match ($guard) {
        'organization' => $organization,
        'admin' => Admin::factory()->create(),
        'student' => Student::factory()->create(),
    };
    if ($guard === 'student') {
        $competition->update(['status' => 'published']);
    }
    config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb.key' => 'test-key', 'broadcasting.connections.reverb.secret' => 'test-secret', 'broadcasting.connections.reverb.app_id' => 'test-app']);
    Broadcast::purge();
    require base_path('routes/channels.php');
    $this->actingAs($user, $guard)->postJson('/broadcasting/auth', [
        'socket_id' => '123.456', 'channel_name' => 'private-competition.'.$competition->id,
    ])->assertOk()->assertJsonStructure(['auth']);
})->with(['organization', 'student', 'admin']);

test('channel rejects guests and unauthorized draft access', function () {
    $competition = Event::factory()->competition()->draft()->create();
    config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb.key' => 'test-key', 'broadcasting.connections.reverb.secret' => 'test-secret', 'broadcasting.connections.reverb.app_id' => 'test-app']);
    Broadcast::purge();
    require base_path('routes/channels.php');
    $payload = ['socket_id' => '123.456', 'channel_name' => 'private-competition.'.$competition->id];
    $this->postJson('/broadcasting/auth', $payload)->assertRedirect(route('login'));
    $this->actingAs(Student::factory()->create(), 'student')->postJson('/broadcasting/auth', $payload)->assertForbidden();
    auth('student')->logout();
    $this->actingAs(Organization::factory()->create(), 'organization')->postJson('/broadcasting/auth', $payload)->assertForbidden();
});

test('channel allows collaborators and officers with competition duty to subscribe to drafts', function () {
    $competition = Event::factory()->competition()->draft()->create();
    $collaborator = Organization::factory()->create();
    $competition->collaborators()->attach($collaborator, ['duties' => json_encode(EventCollaboration::all())]);
    expect(app(CompetitionChannel::class)->join($collaborator, $competition))->toBeTrue();
    $student = Student::factory()->create();
    $membership = OrganizationOfficer::factory()->withDuties([OfficerDuties::SPORTS])->create([
        'organization_id' => $collaborator->id, 'student_id' => $student->id,
    ]);
    $this->actingAs($student, 'student')->withSession([OrganizationContext::SESSION_KEY => $collaborator->id]);
    expect(app(CompetitionChannel::class)->join($student, $competition))->toBeTrue();
    $membership->update(['duties' => [OfficerDuties::ATTENDANCE]]);
    expect(app(CompetitionChannel::class)->join($student, $competition))->toBeFalse();
});

test('channel denies suspended users and noncompetition events', function () {
    $competition = Event::factory()->competition()->create();
    $student = Student::factory()->create(['suspended_at' => now()]);
    expect(app(CompetitionChannel::class)->join($student, $competition))->toBeFalse()
        ->and(app(CompetitionChannel::class)->join(Admin::factory()->create(), Event::factory()->create(['category' => 'seminar'])))->toBeFalse();
});

test('saving sports scores broadcasts updated competition and rejects invalid mutations without broadcasting', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->competition()->create(['organization_id' => $organization->id]);
    $sport = SportEvent::factory()->create(['event_id' => $event->id, 'sport_type' => "Basketball (Men's)"]);
    $teams = SportTeam::factory()->count(2)->create(['sport_event_id' => $sport->id]);
    $match = SportMatch::factory()->create(['sport_event_id' => $sport->id, 'home_team_id' => $teams[0]->id, 'away_team_id' => $teams[1]->id]);
    Events::fake([CompetitionUpdated::class]);
    $this->actingAs($organization, 'organization')->patch(route('organization.events.tournament.matches.update', [$event, $sport, $match]), [
        'home_score' => -1, 'away_score' => 3,
    ])->assertSessionHasErrors();
    Events::assertNotDispatched(CompetitionUpdated::class);
    $this->patch(route('organization.events.tournament.matches.update', [$event, $sport, $match]), [
        'status' => 'in_progress',
    ])->assertRedirect()->assertSessionHasNoErrors();
    Events::assertDispatched(CompetitionUpdated::class, fn (CompetitionUpdated $notification): bool => $notification->eventId === $event->id);
});

test('cultural entry judging and finalization broadcast competition changes', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->cultural()->create(['organization_id' => $organization->id]);
    $category = CulturalEvent::factory()->create(['event_id' => $event->id, 'cultural_type' => 'Pop Solo']);
    Events::fake([CompetitionUpdated::class]);
    $this->actingAs($organization, 'organization')->post(route('organization.events.cultural.entries.store', [$event, $category]), [
        'department' => 'CCS', 'contestant_name' => 'Maria Santos', 'entry_number' => 1, 'materials_submitted' => true, 'deductions' => 0,
    ])->assertSessionHasNoErrors();
    $entry = $category->entries()->sole();
    $this->post(route('organization.events.cultural.scores.store', [$event, $category, $entry]), [
        'judge_name' => 'Judge 1', 'criteria_scores' => [
            'Tone Quality (Vocal Technique/Intonation)' => 38,
            'Musicianship (Dynamic nuances, interpretation, intonation, diction)' => 36,
            'Deportment' => 18,
        ], 'deductions' => 0,
    ])->assertSessionHasNoErrors();
    $this->patch(route('organization.events.cultural.participation.update', [$event, $category, $entry]), [
        'participation_status' => 'participated',
    ])->assertSessionHasNoErrors();
    $this->post(route('organization.events.cultural.finalize', [$event, $category]), ['podium_entry_ids' => [$entry->id]])->assertSessionHasNoErrors();
    Events::assertDispatchedTimes(CompetitionUpdated::class, 4);
});

test('clearing athletics results broadcasts competition changes', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->competition()->create(['organization_id' => $organization->id]);
    $sport = SportEvent::factory()->create(['event_id' => $event->id, 'sport_type' => "Athletics (Men's)", 'locked_disciplines' => ['100m' => now()->toIso8601String()]]);
    Events::fake([CompetitionUpdated::class]);
    $this->actingAs($organization, 'organization')->put(route('organization.events.tournament.athletics-results.update', [$event, $sport]), [
        'discipline' => '100m', 'results' => [],
    ])->assertRedirect()->assertSessionHasNoErrors();
    Events::assertDispatched(CompetitionUpdated::class, fn (CompetitionUpdated $notification): bool => $notification->eventId === $event->id);
});

test('Swiss configuration broadcasts only accepted revisions', function () {
    $organization = Organization::factory()->create();
    $this->actingAs($organization, 'organization');
    $event = Event::factory()->competition('custom')->create(['organization_id' => $organization->id]);
    $category = CulturalEvent::factory()->create(['event_id' => $event->id, 'competition_format' => 'swiss', 'cultural_type' => 'Campus Chess']);
    $tournament = app(SwissTournamentService::class)->configure($category, ['max_players' => 8]);
    $payload = ['revision' => $tournament->revision, 'swiss' => ['max_players' => 16], 'rules_guidelines' => 'Campus rules.'];
    Events::fake([CompetitionUpdated::class]);
    $this->patch(route('organization.events.swiss.configuration', [$event, $category]), $payload)->assertSessionHasNoErrors();
    $this->patch(route('organization.events.swiss.configuration', [$event, $category]), $payload)->assertSessionHasErrors();
    Events::assertDispatchedTimes(CompetitionUpdated::class, 1);
});

test('quiz round scores broadcast competition changes', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->cultural()->create(['organization_id' => $organization->id]);
    $category = CulturalEvent::factory()->create(['event_id' => $event->id, 'cultural_type' => 'Academic Contest / Quiz Bowl']);
    $entry = CulturalEntry::create(['cultural_event_id' => $category->id, 'department' => 'CCS', 'contestant_name' => 'Quiz Team']);
    Events::fake([CompetitionUpdated::class]);

    $this->actingAs($organization, 'organization')->post(route('organization.events.cultural.quiz-score.store', [$event, $category, $entry]), [
        'rounds' => ['Easy' => 5, 'Average' => 3, 'Difficult' => 2, 'Clincher' => 1],
    ])->assertSessionHasNoErrors();

    Events::assertDispatched(CompetitionUpdated::class, fn (CompetitionUpdated $notification): bool => $notification->eventId === $event->id);
});

test('Swiss round publication and results broadcast competition changes', function () {
    $organization = Organization::factory()->create();
    $this->actingAs($organization, 'organization');
    $event = Event::factory()->competition('custom')->create(['organization_id' => $organization->id]);
    $category = CulturalEvent::factory()->create(['event_id' => $event->id, 'competition_format' => 'swiss', 'cultural_type' => 'Campus Chess']);
    $service = app(SwissTournamentService::class);
    $tournament = $service->configure($category, ['max_players' => 8, 'round_count' => 1]);
    foreach (Student::factory()->count(2)->create() as $student) {
        EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $student->id, 'status' => 'registered']);
        $service->addPlayer($tournament, $tournament->fresh()->revision, $student->id);
    }
    $service->draft($tournament, $tournament->fresh()->revision);
    $round = $tournament->rounds()->sole();
    Events::fake([CompetitionUpdated::class]);

    $this->post(route('organization.events.swiss.publish', [$event, $category, $round]), ['revision' => $tournament->fresh()->revision])->assertSessionHasNoErrors();
    $this->patch(route('organization.events.swiss.result', [$event, $category, $round->pairings()->sole()]), ['revision' => $tournament->fresh()->revision, 'result' => 'white_win'])->assertSessionHasNoErrors();

    Events::assertDispatchedTimes(CompetitionUpdated::class, 2);
});

test('competition fixture generation broadcasts generated schedules', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->competition()->create(['organization_id' => $organization->id]);
    $sport = SportEvent::factory()->create(['event_id' => $event->id, 'sport_type' => "Basketball (Men's)", 'bracket_format' => 'round_robin']);
    SportTeam::factory()->count(2)->create(['sport_event_id' => $sport->id]);
    Events::fake([CompetitionUpdated::class]);

    $this->actingAs($organization, 'organization')->post(route('organization.events.tournament.generate-fixtures', [$event, $sport]), [])->assertSessionHasNoErrors();

    expect($sport->matches()->count())->toBeGreaterThan(0);
    Events::assertDispatched(CompetitionUpdated::class, fn (CompetitionUpdated $notification): bool => $notification->eventId === $event->id);
});

test('shared realtime settings expose public connection fields without the secret', function () {
    config([
        'realtime' => ['enabled' => true, 'key' => 'public-key', 'host' => 'localhost', 'port' => 8081, 'scheme' => 'http'],
        'broadcasting.connections.reverb.secret' => 'private-server-secret',
    ]);

    $response = $this->get(route('login'))->assertOk()->assertInertia(fn ($page) => $page
        ->where('realtime', [
            'enabled' => true, 'key' => 'public-key', 'host' => 'localhost', 'port' => 8081, 'scheme' => 'http', 'authEndpoint' => '/broadcasting/auth',
        ])
    );
    expect($response->getContent())->not->toContain('private-server-secret');
});
