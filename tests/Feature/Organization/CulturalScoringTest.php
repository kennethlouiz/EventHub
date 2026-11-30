<?php

use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\CulturalScore;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportTeam;
use App\Models\Student;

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
        'participation_status' => CulturalEntry::PARTICIPATED,
        'final_score' => 95.0,
    ]);

    // Entry 2: CEA with 88 final score
    $entry2 = CulturalEntry::create([
        'cultural_event_id' => $cultural->id,
        'department' => 'CEA',
        'contestant_name' => 'CEA Dance Guild',
        'participation_status' => CulturalEntry::PARTICIPATED,
        'final_score' => 88.0,
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.finalize', [$event, $cultural]), ['podium_entry_ids' => [$entry1->id, $entry2->id]])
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

test('siklab limit counts sport memberships and cultural contestants together', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports_and_cultural',
        'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025,
        'status' => 'published',
    ]);
    $student = Student::factory()->create(['department' => 'CCS']);
    $buhi = Student::factory()->create(['department' => 'BUHI']);

    foreach ([$student, $buhi] as $participant) {
        EventRegistration::factory()->create([
            'event_id' => $event->id,
            'student_id' => $participant->id,
            'status' => 'registered',
        ]);
    }

    foreach (['Basketball', 'Volleyball'] as $sport) {
        $sportEvent = SportEvent::factory()->create([
            'event_id' => $event->id,
            'sport_type' => $sport,
        ]);
        $team = SportTeam::factory()->create([
            'sport_event_id' => $sportEvent->id,
            'department' => 'CCS',
        ]);
        $team->memberships()->create([
            'student_id' => $student->id,
            'name' => $student->name,
        ]);
        $team->memberships()->create([
            'student_id' => $buhi->id,
            'name' => $buhi->name,
        ]);
    }

    $cultural = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Pop Solo',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.entries.store', [$event, $cultural]), [
            'department' => 'CCS',
            'contestant_name' => $student->name,
            'student_ids' => [$student->id],
        ])
        ->assertSessionHasErrors('student_ids');

    expect(CulturalEntry::query()->count())->toBe(0);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.entries.store', [$event, $cultural]), [
            'department' => 'BUHI',
            'contestant_name' => $buhi->name,
            'student_ids' => [$buhi->id],
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $entry = CulturalEntry::query()->where('department', 'BUHI')->first();
    expect($entry)->not->toBeNull()
        ->and($entry->students()->pluck('students.id')->all())->toBe([$buhi->id]);
});

test('quiz bowl keeps round scores while organizers confirm the podium', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->cultural()->create(['organization_id' => $organization->id]);
    $cultural = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Academic Contest / Quiz Bowl',
    ]);
    $first = CulturalEntry::create([
        'cultural_event_id' => $cultural->id,
        'department' => 'CCS',
        'contestant_name' => 'CCS Quiz Team',
        'participation_status' => CulturalEntry::PARTICIPATED,
    ]);
    $second = CulturalEntry::create([
        'cultural_event_id' => $cultural->id,
        'department' => 'CEA',
        'contestant_name' => 'CEA Quiz Team',
        'participation_status' => CulturalEntry::PARTICIPATED,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.cultural.show', [$event, $cultural]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('spec.rounds', 4));

    $rounds = ['Easy' => 5, 'Average' => 3, 'Difficult' => 2, 'Clincher' => 1];

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.quiz-score.store', [$event, $cultural, $first]), [
            'rounds' => $rounds,
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.quiz-score.store', [$event, $cultural, $second]), [
            'rounds' => $rounds,
            'tiebreak_points' => 3,
        ])
        ->assertRedirect();

    // 5x1 + 3x3 + 2x5 + 1x7 = 31
    expect($first->fresh()->quiz_scores['points'])->toBe(['Easy' => 5, 'Average' => 9, 'Difficult' => 10, 'Clincher' => 7])
        ->and((float) $first->fresh()->final_score)->toBe(31.0)
        ->and((float) $second->fresh()->final_score)->toBe(34.0)
        ->and($first->scores()->count())->toBe(0);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.finalize', [$event, $cultural]), ['podium_entry_ids' => [$second->id, $first->id]])
        ->assertRedirect();

    expect($second->fresh()->rank)->toBe(1)
        ->and($first->fresh()->rank)->toBe(2);
});

test('quiz bowl rejects more than five correct answers per round and judge scoring', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->cultural()->create(['organization_id' => $organization->id]);
    $cultural = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Academic Contest / Quiz Bowl',
    ]);
    $entry = CulturalEntry::create([
        'cultural_event_id' => $cultural->id,
        'department' => 'CCS',
        'contestant_name' => 'CCS Quiz Team',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.quiz-score.store', [$event, $cultural, $entry]), [
            'rounds' => ['Easy' => 6, 'Average' => 0, 'Difficult' => 0, 'Clincher' => 0],
        ])
        ->assertSessionHasErrors('rounds.Easy');

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.scores.store', [$event, $cultural, $entry]), [
            'judge_name' => 'Judge 1',
            'criteria_scores' => ['Quiz Score Total' => 80],
        ])
        ->assertStatus(422);

    expect($entry->fresh()->quiz_scores)->toBeNull();
});

test('quiz score endpoint is rejected for contests that are judged', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->cultural()->create(['organization_id' => $organization->id]);
    $cultural = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Pop Solo',
    ]);
    $entry = CulturalEntry::create([
        'cultural_event_id' => $cultural->id,
        'department' => 'CCS',
        'contestant_name' => 'Maria',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.quiz-score.store', [$event, $cultural, $entry]), [
            'rounds' => ['Easy' => 1],
        ])
        ->assertStatus(422);
});
