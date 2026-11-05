<?php

use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\CulturalScore;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;

test('organization can create a custom competition with free-form categories, slots, rules, and rubrics', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);

    $categories = [
        [
            'cultural_type' => 'Web Development',
            'max_slots' => 3,
            'venue' => 'CCS Lab 1',
            'schedule' => '2026-11-10 08:00',
            'rules_guidelines' => 'Build a full-stack web application within 4 hours. External templates are prohibited.',
            'rubrics' => [
                ['name' => 'Functionality & Completeness', 'weight' => 40],
                ['name' => 'UI/UX Design & Responsiveness', 'weight' => 30],
                ['name' => 'Code Quality & Architecture', 'weight' => 30],
            ],
        ],
        [
            'cultural_type' => 'Database Management',
            'max_slots' => 2,
            'venue' => 'CCS Lab 2',
            'schedule' => '2026-11-10 13:00',
            'rules_guidelines' => 'Design a normalized schema and write complex SQL queries.',
            'rubrics' => [
                ['name' => 'Schema Normalization & ERD', 'weight' => 50],
                ['name' => 'Query Accuracy & Performance', 'weight' => 50],
            ],
        ],
        [
            'cultural_type' => 'Capture the Flag Challenge',
            'max_slots' => 4,
            'venue' => 'Cyber Lab',
            'schedule' => '2026-11-11 09:00',
            'rules_guidelines' => 'Jeopardy-style CTF covering web, crypto, forensics, and binary exploitation.',
            'rubrics' => [
                ['name' => 'Flags Captured', 'weight' => 80],
                ['name' => 'Write-up Quality', 'weight' => 20],
            ],
        ],
    ];

    $response = $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'CSPC Programming & IT Olympics 2026',
            'description' => 'Annual programming and IT skills competition.',
            'category' => 'competition',
            'competition_kind' => 'custom',
            'competition_ruleset' => null,
            'status' => 'published',
            'venue' => 'CCS Building',
            'start_datetime' => now()->addDays(5)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addDays(7)->format('Y-m-d H:i:s'),
            'is_featured' => '1',
            'attendance_required' => '1',
            'restrict_departments' => '0',
            'allowed_departments' => [],
            'culturals' => $categories,
        ]);

    $response->assertRedirect();

    $event = Event::where('title', 'CSPC Programming & IT Olympics 2026')->first();
    expect($event)->not->toBeNull()
        ->and($event->competition_kind)->toBe('custom')
        ->and($event->competition_ruleset)->toBeNull();

    $savedCategories = CulturalEvent::where('event_id', $event->id)->orderBy('id')->get();
    expect($savedCategories)->toHaveCount(3);

    expect($savedCategories[0]->cultural_type)->toBe('Web Development')
        ->and($savedCategories[0]->max_slots)->toBe(3)
        ->and($savedCategories[0]->rules_guidelines)->toContain('Build a full-stack web application')
        ->and($savedCategories[0]->rubrics)->toHaveCount(3)
        ->and($savedCategories[0]->rubrics[0]['name'])->toBe('Functionality & Completeness')
        ->and($savedCategories[0]->rubrics[0]['weight'])->toEqual(40);
});

test('custom competition requires category name, allotted slots, rules, and rubrics', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);

    $response = $this->actingAs($organization, 'organization')
        ->post(route('organization.sports.store'), [
            'title' => 'Incomplete Custom Competition',
            'category' => 'competition',
            'competition_kind' => 'custom',
            'status' => 'draft',
            'start_datetime' => now()->addDays(5)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addDays(7)->format('Y-m-d H:i:s'),
            'culturals' => [
                [
                    'cultural_type' => '',
                    'max_slots' => null,
                    'rules_guidelines' => '',
                    'rubrics' => [],
                ],
            ],
        ]);

    $response->assertSessionHasErrors([
        'culturals.0.cultural_type',
        'culturals.0.max_slots',
        'culturals.0.rules_guidelines',
        'culturals.0.rubrics',
    ]);
});

test('organization can update custom competition categories and rubrics', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);

    $event = Event::factory()->competition('custom')->create([
        'organization_id' => $organization->id,
        'title' => 'IT Skills Competition',
    ]);

    $category = CulturalEvent::create([
        'event_id' => $event->id,
        'cultural_type' => 'Mobile Technology',
        'max_slots' => 2,
        'rules_guidelines' => 'Initial mobile rules.',
        'rubrics' => [
            ['name' => 'App Design', 'weight' => 100],
        ],
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.sports.update', $event), [
            'title' => 'IT Skills Competition Updated',
            'category' => 'competition',
            'competition_kind' => 'custom',
            'status' => 'published',
            'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
            'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
            'restrict_departments' => '0',
            'allowed_departments' => [],
            'culturals' => [
                [
                    'id' => $category->id,
                    'cultural_type' => 'Artificial Intelligence',
                    'max_slots' => 5,
                    'venue' => 'AI Lab',
                    'schedule' => '2026-11-12 10:00',
                    'rules_guidelines' => 'Train and evaluate an ML model on the provided dataset.',
                    'rubrics' => [
                        ['name' => 'Model Accuracy & F1 Score', 'weight' => 60],
                        ['name' => 'Feature Engineering & Presentation', 'weight' => 40],
                    ],
                ],
            ],
        ])
        ->assertRedirect();

    $category->refresh();
    expect($category->cultural_type)->toBe('Artificial Intelligence')
        ->and($category->max_slots)->toBe(5)
        ->and($category->rules_guidelines)->toContain('Train and evaluate an ML model')
        ->and($category->rubrics)->toHaveCount(2);
});

test('custom category scoring workspace uses custom rubrics and enforces allotted max slots', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);

    $event = Event::factory()->competition('custom')->published()->create([
        'organization_id' => $organization->id,
    ]);

    $category = CulturalEvent::create([
        'event_id' => $event->id,
        'cultural_type' => 'Software Application Development',
        'max_slots' => 2,
        'rules_guidelines' => 'Maximum of 2 participants per team. Bring your own laptop.',
        'rubrics' => [
            ['name' => 'Problem Solving & Logic', 'weight' => 50],
            ['name' => 'System Innovation & UI', 'weight' => 30],
            ['name' => 'Pitch & Q&A', 'weight' => 20],
        ],
    ]);

    // 1. Verify workspace renders custom spec
    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.cultural.show', [$event, $category]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/cultural-scoring')
            ->where('culturalEvent.cultural_type', 'Software Application Development')
            ->where('spec.category', 'Custom Category')
            ->where('spec.participants.student', 2)
            ->where('spec.rules_guidelines', 'Maximum of 2 participants per team. Bring your own laptop.')
            ->has('spec.criteria', 3)
        );

    // 2. Verify max_slots enforcement when assigning students
    $students = Student::factory()->count(3)->create(['department' => 'CCS']);
    foreach ($students as $student) {
        EventRegistration::create([
            'event_id' => $event->id,
            'student_id' => $student->id,
            'status' => 'registered',
            'registered_at' => now(),
        ]);
    }

    // Assigning 3 students when max_slots is 2 should fail validation
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.entries.store', [$event, $category]), [
            'department' => 'CCS',
            'contestant_name' => 'CCS Dev Team',
            'entry_number' => 1,
            'materials_submitted' => true,
            'student_ids' => $students->pluck('id')->all(),
        ])
        ->assertSessionHasErrors('student_ids');

    // Assigning 2 students within the 2-slot limit succeeds
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.entries.store', [$event, $category]), [
            'department' => 'CCS',
            'contestant_name' => 'CCS Dev Team',
            'entry_number' => 1,
            'materials_submitted' => true,
            'student_ids' => $students->take(2)->pluck('id')->all(),
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $entry = CulturalEntry::where('cultural_event_id', $category->id)->first();
    expect($entry)->not->toBeNull();

    // 3. Submit judge score using the custom rubrics
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.scores.store', [$event, $category, $entry]), [
            'judge_name' => 'Judge 1',
            'criteria_scores' => [
                'Problem Solving & Logic' => 45,
                'System Innovation & UI' => 27,
                'Pitch & Q&A' => 18,
            ],
            'deductions' => 0,
            'remarks' => 'Clean architecture and solid live demo.',
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $score = CulturalScore::where('cultural_entry_id', $entry->id)->first();
    expect($score)->not->toBeNull()
        ->and((float) $score->total_score)->toEqual(90.0)
        ->and((float) $entry->fresh()->final_score)->toEqual(90.0);
});
