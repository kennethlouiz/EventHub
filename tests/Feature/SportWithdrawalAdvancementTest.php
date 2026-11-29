<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\Student;
use App\Support\SportByeResolver;
use App\Support\SportFixtureGenerator;

/** @return array{Organization, Event, SportEvent} */
function withdrawalBracket(string $format = 'double_elimination', int $teamCount = 4): array
{
    $organization = Organization::factory()->create();
    $event = Event::factory()->competition('sports')->create(['organization_id' => $organization->id]);
    $sport = SportEvent::factory()->for($event)->create([
        'sport_type' => 'Basketball',
        'bracket_format' => $format,
        'format' => 'team',
    ]);
    SportTeam::factory()->count($teamCount)->create(['sport_event_id' => $sport->id]);
    app(SportFixtureGenerator::class)->generate($sport);

    return [$organization, $event, $sport];
}

test('a withdrawal forfeits the saved pairing and leaves its loser slot empty in every bracket view', function () {
    [$organization, $event, $sport] = withdrawalBracket();
    $opening = $sport->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->where('round', 1)->orderBy('id')->get();
    [$first, $second] = $opening;
    $lowerMatch = $sport->matches()->findOrFail($first->loser_to_match_id);
    $winningTarget = $sport->matches()->findOrFail($first->winner_to_match_id);
    $withdrawnId = $first->home_team_id;

    $this->actingAs($organization, 'organization')->post(route('organization.events.tournament.teams.withdraw', [$event, $sport, $withdrawnId]))
        ->assertSessionHasNoErrors();

    expect($first->refresh()->result_type)->toBe(SportMatch::RESULT_FORFEIT)
        ->and($first->winnerTeamId())->toBe($first->away_team_id)
        ->and($first->home_team_id)->toBe($withdrawnId)
        ->and($winningTarget->refresh()->{$first->winner_to_slot.'_team_id'})->toBe($first->away_team_id)
        ->and($lowerMatch->refresh()->{$first->loser_to_slot.'_team_id'})->toBeNull();

    $slots = app(SportByeResolver::class)->byeSlots($sport->matches()->with(['homeTeam', 'awayTeam'])->get());
    expect($slots[$lowerMatch->id][$first->loser_to_slot])->toBeTrue()
        ->and($second->refresh()->status)->toBe(SportMatch::STATUS_SCHEDULED);

    $organizerMatches = $this->get(route('organization.events.tournament.show', [$event, $sport]))
        ->assertOk()->inertiaProps('matches.data');
    auth('organization')->logout();

    $publicMatches = $this->get(route('events.public.results', ['event' => $event->share_slug]))
        ->assertOk()->inertiaProps('categories.0.matches');
    $studentMatches = $this->actingAs(Student::factory()->create(), 'student')->get(route('student.sports'))
        ->assertOk()->inertiaProps('tournaments.0.matches');

    foreach ([$organizerMatches, $publicMatches, $studentMatches] as $matches) {
        expect(collect($matches)->firstWhere('id', $first->id)['loser_slot_vacated'])->toBeTrue();
    }

    auth('student')->logout();
    $this->actingAs($organization, 'organization')->patch(route('organization.events.tournament.matches.update', [$event, $sport, $second]), [
        'status' => SportMatch::STATUS_COMPLETED,
        'home_score' => 80,
        'away_score' => 66,
    ])->assertSessionHasNoErrors();

    expect($lowerMatch->refresh()->status)->toBe(SportMatch::STATUS_COMPLETED)
        ->and($lowerMatch->result_type)->toBe(SportMatch::RESULT_BYE)
        ->and($lowerMatch->winnerTeamId())->toBe($second->away_team_id)
        ->and($sport->matches()->findOrFail($lowerMatch->winner_to_match_id)->{$lowerMatch->winner_to_slot.'_team_id'})->toBe($second->away_team_id);
});

test('a withdrawn finalist forfeits once the pending opponent advances', function () {
    [$organization, $event, $sport] = withdrawalBracket('single_elimination');
    [$first, $second] = $sport->matches()->where('round', 1)->orderBy('id')->get();
    $final = $sport->matches()->findOrFail($first->winner_to_match_id);

    $this->actingAs($organization, 'organization');
    $saveResult = fn (SportMatch $match) => $this->patch(route('organization.events.tournament.matches.update', [$event, $sport, $match]), [
        'status' => SportMatch::STATUS_COMPLETED,
        'home_score' => 70,
        'away_score' => 56,
    ])->assertSessionHasNoErrors();

    $saveResult($first);
    $this->post(route('organization.events.tournament.teams.withdraw', [$event, $sport, $first->home_team_id]))
        ->assertSessionHasNoErrors();
    expect($final->refresh()->status)->toBe(SportMatch::STATUS_SCHEDULED)
        ->and($final->winnerTeamId())->toBeNull()
        ->and($first->refresh()->home_score)->toBe(70);

    $saveResult($second);
    expect($final->refresh()->status)->toBe(SportMatch::STATUS_COMPLETED)
        ->and($final->result_type)->toBe(SportMatch::RESULT_FORFEIT)
        ->and($final->winnerTeamId())->toBe($second->home_team_id)
        ->and($sport->refresh()->champion_team_id)->toBe($second->home_team_id);
});

test('a saved pairing with two withdrawn teams has no winner and leaves its next opponent a bye', function () {
    [$organization, $event, $sport] = withdrawalBracket('single_elimination');
    [$first, $second] = $sport->matches()->where('round', 1)->orderBy('id')->get();
    $final = $sport->matches()->findOrFail($first->winner_to_match_id);

    $this->actingAs($organization, 'organization')->patch(route('organization.events.tournament.matches.update', [$event, $sport, $second]), [
        'status' => SportMatch::STATUS_COMPLETED,
        'home_score' => 80,
        'away_score' => 65,
    ])->assertSessionHasNoErrors();

    $first->homeTeam()->update(['qualification_status' => SportTeam::QUALIFICATION_DISQUALIFIED]);
    $this->post(route('organization.events.tournament.teams.withdraw', [$event, $sport, $first->away_team_id]))
        ->assertSessionHasNoErrors();

    expect($first->refresh()->status)->toBe(SportMatch::STATUS_CANCELLED)
        ->and($first->winnerTeamId())->toBeNull()
        ->and($final->refresh()->status)->toBe(SportMatch::STATUS_COMPLETED)
        ->and($final->result_type)->toBe(SportMatch::RESULT_BYE)
        ->and($final->winnerTeamId())->toBe($second->home_team_id)
        ->and($sport->refresh()->champion_team_id)->toBe($second->home_team_id);

    auth('organization')->logout();
    $this->get(route('events.public.results', ['event' => $event->share_slug]))->assertInertia(fn ($page) => $page
        ->where('categories.0.rankings.sections.0.rows.0.id', $second->home_team_id)
        ->where('categories.0.rankings.sections.0.rows.0.place', 1)
        ->where('categories.0.rankings.sections.0.rows.0.note', 'Champion')
    );
});

test('a forfeit without withdrawal still sends the losing team to the lower bracket', function () {
    [$organization, $event, $sport] = withdrawalBracket();
    $opening = $sport->matches()->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->where('round', 1)->firstOrFail();
    $lowerMatch = $sport->matches()->findOrFail($opening->loser_to_match_id);

    $this->actingAs($organization, 'organization')->patch(route('organization.events.tournament.matches.update', [$event, $sport, $opening]), [
        'status' => SportMatch::STATUS_COMPLETED,
        'result_type' => SportMatch::RESULT_FORFEIT,
        'awarded_winner_team_id' => $opening->home_team_id,
    ])->assertSessionHasNoErrors();

    expect($opening->refresh()->loserSlotVacated())->toBeFalse()
        ->and($lowerMatch->refresh()->{$opening->loser_to_slot.'_team_id'})->toBe($opening->away_team_id);
});
