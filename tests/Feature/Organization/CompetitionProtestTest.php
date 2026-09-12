<?php

use App\Models\CompetitionProtest;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;

test('organization can file an official protest with fee verification', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->sports()->create([
        'organization_id' => $organization->id,
        'title' => 'CSPC Intramurals 2025',
    ]);
    $sport = SportEvent::factory()->create([
        'event_id' => $event->id,
        'sport_type' => "Basketball (Men's)",
    ]);
    $match = SportMatch::factory()->completed()->create([
        'sport_event_id' => $sport->id,
    ]);

    // Test rejection without fee_paid
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.protests.store', $event), [
            'sport_event_id' => $sport->id,
            'sport_match_id' => $match->id,
            'game_name' => "Basketball (Men's) Semifinals",
            'contested_decision' => 'Contested shot clock violation in Q4',
            'reason' => 'The referee called a 24-second violation when the ball had clearly struck the rim with 2 seconds remaining.',
            'fee_paid' => false,
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_error');

    expect(CompetitionProtest::count())->toBe(0);

    // Test acceptance with fee_paid
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.protests.store', $event), [
            'sport_event_id' => $sport->id,
            'sport_match_id' => $match->id,
            'game_name' => "Basketball (Men's) Semifinals",
            'contested_decision' => 'Contested shot clock violation in Q4',
            'reason' => 'The referee called a 24-second violation when the ball had clearly struck the rim with 2 seconds remaining.',
            'fee_paid' => true,
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $protest = CompetitionProtest::first();
    expect($protest)->not->toBeNull();
    expect($protest->fee_amount)->toEqual(5000.00);
    expect($protest->fee_paid)->toBeTrue();
    expect($protest->status)->toBe('pending');
});

test('organization officer can adjudicate an official protest', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->sports()->create([
        'organization_id' => $organization->id,
    ]);
    $protest = CompetitionProtest::create([
        'event_id' => $event->id,
        'organization_id' => $organization->id,
        'filed_at' => now(),
        'fee_amount' => 5000.00,
        'fee_paid' => true,
        'game_name' => 'Volleyball Match',
        'contested_decision' => 'Touch ball call',
        'reason' => 'Ball landed out without blocker touch.',
        'status' => 'pending',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.protests.update', [$event, $protest]), [
            'status' => 'upheld',
            'adjudication_notes' => 'Video evidence confirms block was untouched. Replay granted.',
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($protest->fresh()->status)->toBe('upheld');
    expect($protest->fresh()->adjudication_notes)->toContain('Video evidence confirms');
});
