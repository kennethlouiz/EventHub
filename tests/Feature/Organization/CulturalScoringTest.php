<?php

use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\CulturalScore;
use App\Models\Event;
use App\Models\Organization;

test('organization can view cultural scoring workspace with official rubric', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->cultural()->create([
        'organization_id' => $organization->id,
    ]);
    $cultural = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Radio Drama',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.cultural.show', [$event, $cultural]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/cultural-scoring')
            ->where('culturalEvent.cultural_type', 'Radio Drama')
            ->where('spec.category', 'Literary')
            ->has('spec.criteria', 4)
        );
});

test('organization can register department entry and record judge score with deduction', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->cultural()->create([
        'organization_id' => $organization->id,
    ]);
    $cultural = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Pop Solo',
    ]);

    // 1. Add Department Entry
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.entries.store', [$event, $cultural]), [
            'department' => 'CCS',
            'contestant_name' => 'Maria Santos',
            'entry_number' => 1,
            'materials_submitted' => true,
            'deductions' => 0,
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $entry = CulturalEntry::where('cultural_event_id', $cultural->id)->first();
    expect($entry)->not->toBeNull();
    expect($entry->contestant_name)->toBe('Maria Santos');

    // 2. Submit Judge Scorecard
    // Pop Solo criteria: Tone Quality (40), Musicianship (40), Deportment (20)
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.scores.store', [$event, $cultural, $entry]), [
            'judge_name' => 'Judge 1',
            'criteria_scores' => [
                'Tone Quality (Vocal Technique/Intonation)' => 38,
                'Musicianship (Dynamic nuances, interpretation, intonation, diction)' => 36,
                'Deportment' => 18,
            ],
            'deductions' => 1.0,
            'remarks' => 'Excellent vocal control.',
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $score = CulturalScore::where('cultural_entry_id', $entry->id)->first();
    expect($score)->not->toBeNull();
    expect((float) $score->subtotal)->toEqual(92.0);
    expect((float) $score->deductions)->toEqual(1.0);
    expect((float) $score->total_score)->toEqual(91.0);

    // Entry final score should be updated to 91.00
    expect((float) $entry->fresh()->final_score)->toEqual(91.0);
});

test('organization can finalize rankings across contestants', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->cultural()->create([
        'organization_id' => $organization->id,
    ]);
    $cultural = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Philippine Folk Dance',
    ]);

    // Entry 1: CCS with 95 final score
    $entry1 = CulturalEntry::create([
        'cultural_event_id' => $cultural->id,
        'department' => 'CCS',
        'contestant_name' => 'CCS Folk Dance Troupe',
        'final_score' => 95.0,
    ]);

    // Entry 2: CEA with 88 final score
    $entry2 = CulturalEntry::create([
        'cultural_event_id' => $cultural->id,
        'department' => 'CEA',
        'contestant_name' => 'CEA Dance Guild',
        'final_score' => 88.0,
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.finalize', [$event, $cultural]))
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($entry1->fresh()->rank)->toBe(1);
    expect($entry2->fresh()->rank)->toBe(2);
});

test('cultural scoring enforces criterion maxima and applies approved time deductions', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->cultural()->create(['organization_id' => $organization->id]);
    $cultural = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Radio Drama',
    ]);
    $entry = CulturalEntry::create([
        'cultural_event_id' => $cultural->id,
        'department' => 'CCS',
        'contestant_name' => 'Radio Team',
    ]);
    $scores = [
        'Radio Drama Script (Theme 10, Characters 10, Flow/Continuity 10)' => 30,
        'Technical Quality (Sounds 10, Smoothness 10, Precision/Timing 10)' => 30,
        'Vocal Quality (Flexibility 15, Creativity 15)' => 30,
        'Over-all Appeal (Dramatic effect 5, Rendering/Delivery 5)' => 10,
    ];

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.scores.store', [$event, $cultural, $entry]), [
            'judge_name' => 'Judge 1',
            'criteria_scores' => $scores,
            'duration_seconds' => 450,
        ])
        ->assertRedirect();

    expect((float) $entry->scores()->firstOrFail()->deductions)->toBe(5.0)
        ->and((float) $entry->fresh()->final_score)->toBe(95.0);

    $scores['Over-all Appeal (Dramatic effect 5, Rendering/Delivery 5)'] = 11;
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.scores.store', [$event, $cultural, $entry]), [
            'judge_name' => 'Judge 2',
            'criteria_scores' => $scores,
        ])
        ->assertSessionHasErrors();
});
