<?php

use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Services\AttendanceQrService;
use App\Support\EventVenueConflictValidator;
use App\Support\SportFixtureGenerator;
use App\Support\SportScheduleAllocator;
use App\Support\SportScheduleConflictValidator;
use Carbon\CarbonImmutable;

function selectedEventDays(): array
{
    return [
        ['date' => now()->addDays(3)->format('Y-m-d'), 'start_time' => '09:00', 'end_time' => '12:00'],
        ['date' => now()->addDays(6)->format('Y-m-d'), 'start_time' => '13:00', 'end_time' => '17:00'],
    ];
}

function scheduledEventPayload(array $overrides = []): array
{
    return array_replace([
        'title' => 'Separate event days', 'category' => 'seminar',
        'schedule_mode' => 'specific_days', 'schedule_days' => selectedEventDays(),
        'is_featured' => false, 'attendance_required' => true,
    ], $overrides);
}

test('organizers can save separate days and envelope dates are derived', function () {
    $organization = Organization::factory()->create();
    $this->actingAs($organization, 'organization')->post(route('organization.events.store'), scheduledEventPayload())->assertSessionHasNoErrors();
    $event = Event::query()->where('title', 'Separate event days')->firstOrFail();
    expect($event->schedule_mode)->toBe('specific_days')
        ->and($event->scheduleDaysPayload())->toBe(selectedEventDays())
        ->and($event->start_datetime->format('Y-m-d H:i'))->toBe(selectedEventDays()[0]['date'].' 09:00')
        ->and($event->end_datetime->format('Y-m-d H:i'))->toBe(selectedEventDays()[1]['date'].' 17:00');
});

test('specific event day validation rejects duplicates and reverse times', function () {
    $organization = Organization::factory()->create();
    $days = selectedEventDays();
    $days[1]['date'] = $days[0]['date'];
    $this->actingAs($organization, 'organization')->post(route('organization.events.store'), scheduledEventPayload(['schedule_days' => $days]))->assertSessionHasErrors('schedule_days.0.date');
    $days = selectedEventDays();
    $days[0]['end_time'] = '08:00';
    $this->post(route('organization.events.store'), scheduledEventPayload(['schedule_days' => $days]))->assertSessionHasErrors('schedule_days.0.end_time');
});

test('legacy events remain continuous and omitted schedule preserves selected days', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id, 'category' => 'seminar', 'schedule_mode' => 'specific_days', 'schedule_days' => selectedEventDays()]);
    $this->actingAs($organization, 'organization')->put(route('organization.events.update', $event), [
        'title' => 'Updated title', 'category' => 'seminar',
        'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
        'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
    ])->assertSessionHasNoErrors();
    expect($event->refresh()->scheduleDaysPayload())->toBe(selectedEventDays())
        ->and(Event::factory()->create()->schedule_mode)->toBe('continuous');
});

test('gap days do not reserve the venue and do not allow attendance', function () {
    $event = Event::factory()->create([
        'venue' => 'Main Hall', 'schedule_mode' => 'specific_days', 'schedule_days' => selectedEventDays(),
        'start_datetime' => selectedEventDays()[0]['date'].' 09:00',
        'end_datetime' => selectedEventDays()[1]['date'].' 17:00',
    ]);
    $gap = now()->addDays(4)->format('Y-m-d');
    $validator = app(EventVenueConflictValidator::class);
    expect($validator->check('Main Hall', $gap.' 09:00', $gap.' 11:00')['has_conflict'])->toBeFalse()
        ->and($validator->check('Main Hall', selectedEventDays()[0]['date'].' 15:00', selectedEventDays()[0]['date'].' 16:00')['has_conflict'])->toBeTrue();
    $session = new AttendanceSession(['is_system' => true]);
    $session->setRelation('event', $event);
    expect($session->availabilityError(CarbonImmutable::parse($gap.' 10:00'))['code'])->toBe('session_outside_event');
});

test('matches must fit a selected day window', function () {
    $event = Event::factory()->create(['schedule_mode' => 'specific_days', 'schedule_days' => selectedEventDays(), 'start_datetime' => selectedEventDays()[0]['date'].' 09:00', 'end_datetime' => selectedEventDays()[1]['date'].' 17:00']);
    $sport = SportEvent::factory()->create(['event_id' => $event->id, 'match_duration_minutes' => 60]);
    $validator = app(SportScheduleConflictValidator::class);
    expect($validator->conflicts($sport, null, null, now()->addDays(4)->format('Y-m-d').' 10:00', null))->toContain('The full match must fit within a selected event day and time.')
        ->and($validator->conflicts($sport, null, null, selectedEventDays()[0]['date'].' 11:30', null))->toContain('The full match must fit within a selected event day and time.')
        ->and($validator->conflicts($sport, null, null, selectedEventDays()[0]['date'].' 10:00', null))->toBe([]);
});

test('competition creation and editing preserve separate days', function () {
    $organization = Organization::factory()->create();
    $payload = [
        'title' => 'Separate competition days', 'competition_kind' => 'sports',
        'schedule_mode' => 'specific_days', 'schedule_days' => selectedEventDays(),
        'sports' => [['sport_type' => "Basketball (Men's)", 'format' => 'team', 'bracket_format' => 'round_robin']],
    ];
    $this->actingAs($organization, 'organization')->post(route('organization.sports.store'), $payload)->assertSessionHasNoErrors();
    $event = Event::query()->where('title', $payload['title'])->firstOrFail();
    expect($event->scheduleDaysPayload())->toBe(selectedEventDays());
    $payload['sports'][0]['id'] = $event->sportEvents()->firstOrFail()->id;
    $payload['schedule_days'][1]['start_time'] = '14:00';
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
    expect($event->refresh()->scheduleDaysPayload()[1]['start_time'])->toBe('14:00');
});

test('switching to continuous clears rows and ignores inactive day inputs', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id, 'category' => 'seminar', 'schedule_mode' => 'specific_days', 'schedule_days' => selectedEventDays()]);
    $this->actingAs($organization, 'organization')->put(route('organization.events.update', $event), scheduledEventPayload([
        'schedule_mode' => 'continuous', 'schedule_days' => [['date' => 'invalid']],
        'start_datetime' => now()->addDay()->format('Y-m-d H:i:s'), 'end_datetime' => now()->addDays(2)->format('Y-m-d H:i:s'),
    ]))->assertSessionHasNoErrors();
    expect($event->refresh()->schedule_mode)->toBe('continuous')->and($event->scheduleDaysPayload())->toBe([]);
});

test('future attendance sessions protect their selected day and time from schedule edits', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id, 'category' => 'seminar', 'schedule_mode' => 'specific_days', 'schedule_days' => selectedEventDays()]);
    AttendanceSession::factory()->create(['event_id' => $event->id, 'session_date' => selectedEventDays()[1]['date'], 'start_time' => '13:00', 'end_time' => '15:00']);
    $payload = scheduledEventPayload();
    $payload['schedule_days'][1]['start_time'] = '14:00';
    $this->actingAs($organization, 'organization')->put(route('organization.events.update', $event), $payload)->assertSessionHasErrors('schedule_days');
    expect($event->refresh()->scheduleDaysPayload())->toBe(selectedEventDays());
});

test('system and named attendance scans reject a gap day', function (bool $system) {
    $organization = Organization::factory()->create();
    $days = selectedEventDays();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'attendance_required' => true,
        'schedule_mode' => 'specific_days', 'schedule_days' => $days,
        'start_datetime' => $days[0]['date'].' 09:00', 'end_datetime' => $days[1]['date'].' 17:00']);
    $session = AttendanceSession::factory()->open()->create(['event_id' => $event->id, 'is_system' => $system, 'session_date' => now()->addDays(4)->format('Y-m-d')]);
    $registration = EventRegistration::factory()->create(['event_id' => $event->id, 'status' => 'registered']);
    $this->travelTo(CarbonImmutable::parse(now()->addDays(4)->format('Y-m-d').' 10:00'));
    $token = app(AttendanceQrService::class)->generate($registration, $session)['token'];
    $this->actingAs($organization, 'organization')->postJson(route('organization.attendance.scan'), ['event_id' => $event->id, 'token' => $token])
        ->assertUnprocessable()->assertJsonPath('code', 'session_outside_event');
    $this->assertDatabaseCount('attendances', 0);
})->with([true, false]);

test('automatic match allocation skips gap dates and clips slots to each day window', function () {
    $days = selectedEventDays();
    $days[0]['end_time'] = '10:00';
    $days[1]['start_time'] = '09:00';
    $days[1]['end_time'] = '11:00';
    $event = Event::factory()->competition('sports')->create(['schedule_mode' => 'specific_days', 'schedule_days' => $days,
        'start_datetime' => $days[0]['date'].' 09:00', 'end_datetime' => $days[1]['date'].' 11:00']);
    $sport = SportEvent::factory()->create(['event_id' => $event->id, 'bracket_format' => 'round_robin', 'schedule_start_time' => '08:00', 'schedule_end_time' => '18:00', 'match_duration_minutes' => 60, 'minimum_rest_minutes' => 0, 'schedule_venues' => ['Court A']]);
    SportTeam::factory()->count(3)->create(['sport_event_id' => $sport->id]);
    app(SportFixtureGenerator::class)->generate($sport);
    expect(app(SportScheduleAllocator::class)->allocate($sport, $sport->matches()->get()))->toBe(3);
    $matches = $sport->matches()->orderBy('scheduled_at')->get();
    expect($matches->pluck('scheduled_at')->map(fn ($date) => $date->format('Y-m-d'))->unique()->values()->all())->toBe([$days[0]['date'], $days[1]['date']]);
    foreach ($matches as $match) {
        expect($event->containsScheduleWindow($match->scheduled_at, $match->scheduled_at->copy()->addHour()))->toBeTrue();
    }
});

test('switching to continuous cannot exclude an unfinished match', function () {
    $organization = Organization::factory()->create();
    $days = selectedEventDays();
    $event = Event::factory()->competition('sports')->create(['organization_id' => $organization->id,
        'schedule_mode' => 'specific_days', 'schedule_days' => $days,
        'start_datetime' => $days[0]['date'].' 09:00', 'end_datetime' => $days[1]['date'].' 17:00']);
    $sport = SportEvent::factory()->create(['event_id' => $event->id, 'sport_type' => "Basketball (Men's)", 'match_duration_minutes' => 60]);
    SportMatch::factory()->create(['sport_event_id' => $sport->id, 'scheduled_at' => $days[1]['date'].' 14:00', 'status' => 'scheduled']);
    $this->actingAs($organization, 'organization')->put(route('organization.sports.update', $event), [
        'title' => $event->title, 'competition_kind' => 'sports', 'schedule_mode' => 'continuous',
        'start_datetime' => $days[0]['date'].' 09:00', 'end_datetime' => $days[0]['date'].' 17:00',
        'sports' => [['id' => $sport->id, 'sport_type' => $sport->sport_type, 'format' => $sport->format]],
    ])->assertSessionHasErrors('schedule_days');
    expect($event->refresh()->schedule_mode)->toBe('specific_days');
});

test('attendance sessions require a selected date and times inside its window', function () {
    $organization = Organization::factory()->create();
    $days = selectedEventDays();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'attendance_required' => true,
        'schedule_mode' => 'specific_days', 'schedule_days' => $days,
        'start_datetime' => $days[0]['date'].' 09:00', 'end_datetime' => $days[1]['date'].' 17:00']);
    $this->actingAs($organization, 'organization')->post(route('organization.events.attendance-sessions.store', $event), [
        'name' => 'Gap', 'session_date' => now()->addDays(4)->format('Y-m-d'),
    ])->assertSessionHasErrors('session_date');
    $this->post(route('organization.events.attendance-sessions.store', $event), [
        'name' => 'Too early', 'session_date' => $days[1]['date'], 'start_time' => '12:00',
    ])->assertSessionHasErrors('start_time');
    $this->post(route('organization.events.attendance-sessions.store', $event), [
        'name' => 'Day two', 'session_date' => $days[1]['date'],
    ])->assertSessionHasNoErrors();
    expect($event->attendanceSessions()->firstOrFail()->scheduledStartAt()->format('Y-m-d H:i'))->toBe($days[1]['date'].' 13:00');
});
