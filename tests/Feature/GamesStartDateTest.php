<?php

use App\Models\AttendanceSession;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\Student;
use App\Support\OrganizationContext;
use App\Support\SportScheduleAllocator;
use App\Support\SwissTournamentService;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;

/** @param array<string, mixed> $overrides @return array<string, mixed> */
function gamesCompetitionPayload(array $overrides = []): array
{
    return array_replace([
        'title' => 'Games begin after opening activities', 'competition_kind' => 'sports', 'competition_ruleset' => null,
        'start_datetime' => '2026-11-23 08:00:00', 'end_datetime' => '2026-11-28 18:00:00',
        'games_start_date' => '2026-11-25', 'is_published' => false,
        'sports' => [['sport_type' => "Basketball (Men's)", 'format' => 'team', 'bracket_format' => 'round_robin']],
    ], $overrides);
}

/** @param array<string, mixed> $overrides @return array{Event, SportEvent} */
function gamesScheduledEvent(Organization $organization, array $overrides = []): array
{
    $event = Event::factory()->sports()->create(array_replace([
        'organization_id' => $organization->id, 'venue' => null,
        'start_datetime' => '2026-11-23 08:00:00', 'end_datetime' => '2026-11-28 18:00:00',
        'games_start_date' => '2026-11-25',
    ], $overrides));
    $sport = SportEvent::factory()->team()->create([
        'event_id' => $event->id, 'sport_type' => "Basketball (Men's)", 'bracket_format' => 'round_robin',
    ]);

    return [$event, $sport];
}

/** @param array<string, mixed> $overrides @return array<string, mixed> */
function gamesUpdatePayload(Event $event, array $overrides = []): array
{
    return gamesCompetitionPayload(array_replace([
        'sports' => $event->sportEvents()->get()->map(fn (SportEvent $sport): array => [
            'id' => $sport->id, 'sport_type' => $sport->sport_type, 'format' => $sport->format,
            'bracket_format' => $sport->bracket_format, 'rules_guidelines' => $sport->rules_guidelines ?? '',
        ])->all(),
    ], $overrides));
}

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-20 10:00:00', 'Asia/Manila'));
    $this->organization = Organization::factory()->create(['status' => 'approved']);
    $this->actingAs($this->organization, 'organization');
});

test('games date saves independently of overall event dates and reloads for organizers and students', function () {
    $this->post(route('organization.sports.store'), gamesCompetitionPayload())->assertSessionHasNoErrors();
    $event = Event::whereTitle('Games begin after opening activities')->firstOrFail();
    expect($event->games_start_date->format('Y-m-d'))->toBe('2026-11-25')
        ->and($event->start_datetime->format('Y-m-d'))->toBe('2026-11-23')
        ->and($event->end_datetime->format('Y-m-d'))->toBe('2026-11-28');
    $this->get(route('organization.sports.edit', $event))->assertInertia(fn (Assert $page) => $page
        ->where('event.data.games_start_date', '2026-11-25')
        ->where('event.data.effective_games_start_date', '2026-11-25'));
    $this->get(route('organization.events.competition-details', $event))->assertJsonPath('games_start_date', '2026-11-25');
    $event->update(['verification_status' => 'verified', 'status' => 'published']);
    $this->actingAs(Student::factory()->create(), 'student')->get(route('student.sports'))->assertInertia(fn (Assert $page) => $page
        ->where('events.data.0.games_start_date', '2026-11-25'));
});

test('games date rejects invalid dates and dates outside the event', function (string $date) {
    $this->post(route('organization.sports.store'), gamesCompetitionPayload(['games_start_date' => $date]))
        ->assertSessionHasErrors('games_start_date');
})->with(['2026-11-22', '2026-11-29', 'not-a-date', '2026-11-25T08:00:00', '2026-02-30']);

test('omitted games date preserves settings and clearing it restores the event start', function () {
    [$event] = gamesScheduledEvent($this->organization);
    $payload = gamesUpdatePayload($event);
    unset($payload['games_start_date']);
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
    expect($event->fresh()->games_start_date->format('Y-m-d'))->toBe('2026-11-25');
    $payload['games_start_date'] = null;
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
    expect($event->fresh()->games_start_date)->toBeNull()
        ->and($event->fresh()->effectiveGamesStartDate()->format('Y-m-d'))->toBe('2026-11-23');
});

test('retained games date is revalidated when overall event dates change', function () {
    [$event] = gamesScheduledEvent($this->organization);
    $payload = gamesUpdatePayload($event, ['start_datetime' => '2026-11-26 08:00:00']);
    unset($payload['games_start_date']);
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasErrors('games_start_date');
    expect($event->fresh()->start_datetime->format('Y-m-d'))->toBe('2026-11-23');
});

test('games must start on a selected event day and auto scheduling skips opening activities', function () {
    $days = array_map(fn (string $date): array => ['date' => $date, 'start_time' => '09:00', 'end_time' => '12:00'], ['2026-11-23', '2026-11-25', '2026-11-28']);
    $payload = gamesCompetitionPayload(['schedule_mode' => 'specific_days', 'schedule_days' => $days, 'games_start_date' => '2026-11-24']);
    $this->post(route('organization.sports.store'), $payload)->assertSessionHasErrors('games_start_date');
    $payload['games_start_date'] = '2026-11-25';
    $this->post(route('organization.sports.store'), $payload)->assertSessionHasNoErrors();
    $event = Event::whereTitle($payload['title'])->firstOrFail();
    $sport = $event->sportEvents()->firstOrFail();
    $match = SportMatch::factory()->create(['sport_event_id' => $sport->id, 'scheduled_at' => null, 'status' => SportMatch::STATUS_SCHEDULED]);
    app(SportScheduleAllocator::class)->allocate($sport, collect([$match]));
    expect($match->fresh()->scheduled_at->format('Y-m-d H:i'))->toBe('2026-11-25 09:00');
    $session = new AttendanceSession(['is_system' => true]);
    $session->setRelation('event', $event);
    expect($session->availabilityError(CarbonImmutable::parse('2026-11-23 10:00:00', 'Asia/Manila')))->toBeNull();
});

test('auto scheduling respects the configured date and legacy defaults', function (?string $date, string $expected) {
    [$event, $sport] = gamesScheduledEvent($this->organization, ['games_start_date' => $date]);
    $match = SportMatch::factory()->create(['sport_event_id' => $sport->id, 'scheduled_at' => null, 'status' => SportMatch::STATUS_SCHEDULED]);
    app(SportScheduleAllocator::class)->allocate($sport, collect([$match]));
    expect($match->fresh()->scheduled_at->format('Y-m-d'))->toBe($expected);
})->with([['2026-11-25', '2026-11-25'], [null, '2026-11-23']]);

test('manual schedules cannot be created or moved before games start', function () {
    [$event, $sport] = gamesScheduledEvent($this->organization);
    $route = ['event' => $event, 'sportEvent' => $sport];
    $this->post(route('organization.events.tournament.matches.store', $route), ['scheduled_at' => '2026-11-24 10:00:00'])
        ->assertSessionHasErrors('scheduled_at');
    $this->post(route('organization.events.tournament.matches.store', $route), ['scheduled_at' => '2026-11-25 10:00:00'])->assertSessionHasNoErrors();
    $match = $sport->matches()->firstOrFail();
    $this->patch(route('organization.events.tournament.matches.update', [...$route, 'match' => $match]), ['scheduled_at' => '2026-11-24 10:00:00'])
        ->assertSessionHasErrors('scheduled_at');
});

test('early match starts and score entry remain available including unchanged schedule fields', function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-23 10:00:00', 'Asia/Manila'));
    [$event, $sport] = gamesScheduledEvent($this->organization);
    $home = SportTeam::factory()->create(['sport_event_id' => $sport->id]);
    $away = SportTeam::factory()->create(['sport_event_id' => $sport->id]);
    $match = SportMatch::factory()->create(['sport_event_id' => $sport->id, 'home_team_id' => $home->id, 'away_team_id' => $away->id, 'scheduled_at' => null]);
    $url = route('organization.events.tournament.matches.update', [$event, $sport, $match]);
    $this->patch($url, ['status' => SportMatch::STATUS_IN_PROGRESS])->assertSessionHasNoErrors();
    expect($match->fresh()->scheduled_at->format('Y-m-d'))->toBe('2026-11-23');
    $this->patch($url, ['status' => SportMatch::STATUS_COMPLETED, 'scheduled_at' => $match->fresh()->scheduled_at->toIso8601String(), 'home_score' => 72, 'away_score' => 60])->assertSessionHasNoErrors();
    expect($match->fresh()->status)->toBe(SportMatch::STATUS_COMPLETED);
});

test('moving games start does not strand pending matches or change live and completed results', function () {
    [$event, $sport] = gamesScheduledEvent($this->organization, ['games_start_date' => '2026-11-23']);
    $match = SportMatch::factory()->create(['sport_event_id' => $sport->id, 'scheduled_at' => '2026-11-24 10:00:00']);
    $payload = gamesUpdatePayload($event);
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasErrors('games_start_date');
    expect($match->fresh()->scheduled_at->format('Y-m-d'))->toBe('2026-11-24');
    $match->update(['status' => SportMatch::STATUS_IN_PROGRESS]);
    $completed = SportMatch::factory()->create(['sport_event_id' => $sport->id, 'scheduled_at' => '2026-11-24 12:00:00', 'status' => SportMatch::STATUS_COMPLETED, 'home_score' => 20, 'away_score' => 10]);
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
    expect($match->fresh()->status)->toBe(SportMatch::STATUS_IN_PROGRESS)
        ->and($completed->fresh()->home_score)->toBe(20)
        ->and($event->fresh()->games_start_date->format('Y-m-d'))->toBe('2026-11-25');
});

test('sports Swiss rounds respect games start while cultural Swiss schedules stay independent', function () {
    [$event] = gamesScheduledEvent($this->organization);
    $sport = SportEvent::factory()->create(['event_id' => $event->id, 'sport_type' => 'Chess (Open)', 'format' => 'individual', 'bracket_format' => 'swiss']);
    $input = ['max_players' => 16, 'round_schedule' => [['number' => 1, 'scheduled_at' => '2026-11-24 10:00:00', 'venue' => 'Hall']]];
    $service = app(SwissTournamentService::class);
    expect(fn () => $service->configure($sport, $input))->toThrow(ValidationException::class);
    $cultural = CulturalEvent::factory()->create(['event_id' => $event->id, 'competition_format' => 'swiss']);
    expect($service->configure($cultural, $input)->configuration['round_schedule'][0]['scheduled_at'])->toContain('2026-11-24');
    $input['round_schedule'][0]['scheduled_at'] = '2026-11-25 10:00:00';
    expect($service->configure($sport, $input)->configuration['round_schedule'][0]['scheduled_at'])->toContain('2026-11-25');
    $this->get(route('organization.events.tournament.swiss.show', [$event, $sport]))->assertInertia(fn (Assert $page) => $page
        ->where('event.games_start_date', '2026-11-25'));
    $this->actingAs(Student::factory()->create(), 'student')->get(route('student.events.tournament.swiss.show', [$event, $sport]))->assertInertia(fn (Assert $page) => $page
        ->where('event.games_start_date', '2026-11-25'));
});

test('moving games start preserves completed Swiss rounds but rejects unfinished earlier rounds', function () {
    [$event, $sport] = gamesScheduledEvent($this->organization, ['games_start_date' => '2026-11-23']);
    $sport->update(['sport_type' => 'Chess (Open)', 'format' => 'individual', 'bracket_format' => 'swiss', 'rules_guidelines' => 'Campus rules.']);
    $tournament = app(SwissTournamentService::class)->configure($sport, ['max_players' => 16, 'round_schedule' => [['number' => 1, 'scheduled_at' => '2026-11-24 10:00:00']]]);
    $payload = gamesUpdatePayload($event);
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasErrors('games_start_date');
    $tournament->rounds()->create(['number' => 1, 'status' => 'completed']);
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
    expect($tournament->fresh()->configuration['round_schedule'][0]['scheduled_at'])->toContain('2026-11-24');
    app(SwissTournamentService::class)->configure($sport->fresh(), ['max_players' => 16], $tournament->fresh()->revision);
});

test('concluded competitions require rescheduling before games date corrections', function () {
    [$event] = gamesScheduledEvent($this->organization, ['status' => 'completed']);
    $payload = gamesUpdatePayload($event, ['start_datetime' => '2026-11-26 08:00:00']);
    unset($payload['games_start_date']);
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasErrors('games_start_date');
    $payload['games_start_date'] = null;
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
    expect($event->fresh()->games_start_date)->toBeNull()
        ->and($event->fresh()->status)->toBe('draft')
        ->and($event->fresh()->verification_status)->toBe('not_submitted');
});

test('games date changes require competition management permission', function () {
    [$event] = gamesScheduledEvent($this->organization);
    $student = Student::factory()->create();
    OrganizationOfficer::factory()->create(['organization_id' => $this->organization->id, 'student_id' => $student->id, 'duties' => ['events']]);
    auth('organization')->logout();
    $this->actingAs($student, 'student')->withSession([OrganizationContext::SESSION_KEY => $this->organization->id]);
    $payload = gamesUpdatePayload($event, ['games_start_date' => '2026-11-26']);
    unset($payload['sports']);
    $this->put(route('organization.sports.update', $event), $payload)->assertForbidden();
    expect($event->fresh()->games_start_date->format('Y-m-d'))->toBe('2026-11-25');
});

test('event lifecycle begins on opening day independently of games start', function () {
    [$event] = gamesScheduledEvent($this->organization);
    $this->travelTo(CarbonImmutable::parse('2026-11-23 10:00:00', 'Asia/Manila'));
    $event->applyScheduleLifecycleStatus();
    expect($event->status)->toBe('ongoing')->and($event->hasConcluded())->toBeFalse();
});

test('removing the selected games day requires a correction even when the date field is omitted', function () {
    $days = array_map(fn (string $date): array => ['date' => $date, 'start_time' => '08:00', 'end_time' => '18:00'], ['2026-11-23', '2026-11-25', '2026-11-28']);
    [$event] = gamesScheduledEvent($this->organization, ['schedule_mode' => 'specific_days', 'schedule_days' => $days]);
    $payload = gamesUpdatePayload($event, ['schedule_mode' => 'specific_days', 'schedule_days' => [$days[0], $days[2]]]);
    unset($payload['games_start_date']);
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasErrors('games_start_date');
});

test('cultural only competitions reject games dates and clear them when sports are removed', function () {
    $cultural = ['cultural_type' => 'Pop Solo', 'max_slots' => 1, 'rules_guidelines' => 'Contest rules.', 'rubrics' => [['name' => 'Performance', 'weight' => 100]]];
    $payload = gamesCompetitionPayload(['competition_kind' => 'cultural', 'culturals' => [$cultural]]);
    unset($payload['sports']);
    $this->post(route('organization.sports.store'), $payload)->assertSessionHasErrors('games_start_date');
    [$event] = gamesScheduledEvent($this->organization);
    $payload = gamesUpdatePayload($event, ['competition_kind' => 'cultural', 'culturals' => [$cultural]]);
    unset($payload['sports'], $payload['games_start_date']);
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
    expect($event->fresh()->games_start_date)->toBeNull();
});
