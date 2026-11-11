<?php

use App\Models\EvaluationForm;
use App\Models\EvaluationFormSection;
use App\Models\EvaluationQuestion;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\RegistrationAnswer;
use App\Models\RegistrationFormSection;
use App\Models\RegistrationQuestion;
use App\Models\Student;

test('organization can create registration form sections and assign questions using draft keys', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $response = $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'sections' => [
                [
                    'id' => null,
                    'key' => 'sec-contact',
                    'title' => 'Contact Details',
                    'description' => 'Where can we reach you?',
                    'order' => 0,
                ],
                [
                    'id' => null,
                    'key' => 'sec-emergency',
                    'title' => 'Emergency Info',
                    'description' => null,
                    'order' => 1,
                ],
            ],
            'questions' => [
                [
                    'id' => null,
                    'section_key' => 'sec-contact',
                    'question_text' => 'Phone number',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => true,
                    'order' => 0,
                ],
                [
                    'id' => null,
                    'section_key' => 'sec-emergency',
                    'question_text' => 'Emergency Contact Person',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => false,
                    'order' => 1,
                ],
                [
                    'id' => null,
                    'section_key' => null,
                    'question_text' => 'Any medical concerns?',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => false,
                    'order' => 2,
                ],
            ],
        ]);

    $response->assertRedirect();

    $this->assertDatabaseHas('registration_form_sections', [
        'event_id' => $event->id,
        'title' => 'Contact Details',
        'description' => 'Where can we reach you?',
        'order' => 0,
    ]);

    $this->assertDatabaseHas('registration_form_sections', [
        'event_id' => $event->id,
        'title' => 'Emergency Info',
        'order' => 1,
    ]);

    $contactSection = RegistrationFormSection::where('event_id', $event->id)->where('title', 'Contact Details')->first();
    $emergencySection = RegistrationFormSection::where('event_id', $event->id)->where('title', 'Emergency Info')->first();

    $this->assertDatabaseHas('registration_questions', [
        'event_id' => $event->id,
        'section_id' => $contactSection->id,
        'question_text' => 'Phone number',
    ]);

    $this->assertDatabaseHas('registration_questions', [
        'event_id' => $event->id,
        'section_id' => $emergencySection->id,
        'question_text' => 'Emergency Contact Person',
    ]);

    $this->assertDatabaseHas('registration_questions', [
        'event_id' => $event->id,
        'section_id' => null,
        'question_text' => 'Any medical concerns?',
    ]);
});

test('organization can edit and reorder evaluation form sections and move questions between sections', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create(['organization_id' => $organization->id]);

    $form = EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'title' => 'Event Evaluation',
        'is_active' => true,
    ]);

    $sec1 = EvaluationFormSection::factory()->create([
        'evaluation_form_id' => $form->id,
        'title' => 'First Section',
        'order' => 0,
    ]);
    $sec2 = EvaluationFormSection::factory()->create([
        'evaluation_form_id' => $form->id,
        'title' => 'Second Section',
        'order' => 1,
    ]);

    $q1 = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
        'section_id' => $sec1->id,
        'question_text' => 'Rate speakers',
        'order' => 0,
    ]);

    // Swap section order and move q1 from section 1 to section 2
    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.evaluation-form.update', $event), [
            'title' => 'Updated Evaluation',
            'description' => 'Please provide feedback',
            'is_active' => true,
            'sections' => [
                [
                    'id' => $sec2->id,
                    'key' => 'sec-2',
                    'title' => 'Renamed Second Section',
                    'description' => 'Section description',
                    'order' => 0,
                ],
                [
                    'id' => $sec1->id,
                    'key' => 'sec-1',
                    'title' => 'First Section',
                    'description' => null,
                    'order' => 1,
                ],
            ],
            'questions' => [
                [
                    'id' => $q1->id,
                    'section_key' => 'sec-2',
                    'question_text' => 'Rate speakers',
                    'type' => 'rating',
                    'options' => [],
                    'is_required' => true,
                    'order' => 0,
                ],
            ],
        ])
        ->assertRedirect();

    expect($sec2->fresh()->order)->toBe(0)
        ->and($sec2->fresh()->title)->toBe('Renamed Second Section')
        ->and($sec1->fresh()->order)->toBe(1)
        ->and($q1->fresh()->section_id)->toBe($sec2->id);
});

test('removing a section keeps its questions and appends them to preceding section or ungrouped', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $sec1 = RegistrationFormSection::factory()->create([
        'event_id' => $event->id,
        'title' => 'Section A',
        'order' => 0,
    ]);
    $sec2 = RegistrationFormSection::factory()->create([
        'event_id' => $event->id,
        'title' => 'Section B',
        'order' => 1,
    ]);

    $qSec1 = RegistrationQuestion::factory()->text()->create([
        'event_id' => $event->id,
        'section_id' => $sec1->id,
        'question_text' => 'Question in A',
        'order' => 0,
    ]);
    $qSec2 = RegistrationQuestion::factory()->text()->create([
        'event_id' => $event->id,
        'section_id' => $sec2->id,
        'question_text' => 'Question in B',
        'order' => 1,
    ]);

    // Remove Section B (omit it from sections array). Its question should append to preceding Section A
    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'sections' => [
                [
                    'id' => $sec1->id,
                    'key' => 'sec-a',
                    'title' => 'Section A',
                    'description' => null,
                    'order' => 0,
                ],
            ],
            'questions' => [
                [
                    'id' => $qSec1->id,
                    'section_key' => 'sec-a',
                    'question_text' => 'Question in A',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => true,
                    'order' => 0,
                ],
                [
                    'id' => $qSec2->id,
                    'section_key' => 'sec-a',
                    'question_text' => 'Question in B',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => true,
                    'order' => 1,
                ],
            ],
        ])
        ->assertRedirect();

    $this->assertDatabaseMissing('registration_form_sections', ['id' => $sec2->id]);
    expect($qSec2->fresh()->section_id)->toBe($sec1->id);

    // Now remove Section A as well. Its questions should move to ungrouped (section_id = null)
    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'sections' => [],
            'questions' => [
                [
                    'id' => $qSec1->id,
                    'section_key' => null,
                    'question_text' => 'Question in A',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => true,
                    'order' => 0,
                ],
                [
                    'id' => $qSec2->id,
                    'section_key' => null,
                    'question_text' => 'Question in B',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => true,
                    'order' => 1,
                ],
            ],
        ])
        ->assertRedirect();

    $this->assertDatabaseMissing('registration_form_sections', ['id' => $sec1->id]);
    expect($qSec1->fresh()->section_id)->toBeNull()
        ->and($qSec2->fresh()->section_id)->toBeNull();
});

test('regrouping questions preserves question IDs and recorded student answers', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $sec1 = RegistrationFormSection::factory()->create([
        'event_id' => $event->id,
        'title' => 'Initial Section',
        'order' => 0,
    ]);

    $question = RegistrationQuestion::factory()->text()->create([
        'event_id' => $event->id,
        'section_id' => $sec1->id,
        'question_text' => 'Student T-Shirt Size',
        'order' => 0,
    ]);

    $student = Student::factory()->create();
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
    ]);

    $answer = RegistrationAnswer::factory()->create([
        'event_registration_id' => $registration->id,
        'registration_question_id' => $question->id,
        'answer_text' => 'Medium',
    ]);

    // Move question into a newly added section
    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'sections' => [
                [
                    'id' => null,
                    'key' => 'sec-apparel',
                    'title' => 'Apparel & Sizing',
                    'description' => 'For event kit',
                    'order' => 0,
                ],
            ],
            'questions' => [
                [
                    'id' => $question->id,
                    'section_key' => 'sec-apparel',
                    'question_text' => 'Student T-Shirt Size',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => true,
                    'order' => 0,
                ],
            ],
        ])
        ->assertRedirect();

    // Verify question ID is preserved and answer remains attached
    $newSection = RegistrationFormSection::where('event_id', $event->id)->where('title', 'Apparel & Sizing')->firstOrFail();
    expect($question->fresh()->id)->toBe($question->id)
        ->and($question->fresh()->section_id)->toBe($newSection->id)
        ->and($answer->fresh()->registration_question_id)->toBe($question->id)
        ->and($answer->fresh()->answer_text)->toBe('Medium');
});

test('legacy flat question payload preserves existing section assignments', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $section = RegistrationFormSection::factory()->create([
        'event_id' => $event->id,
        'title' => 'Existing Section',
        'order' => 0,
    ]);

    $question = RegistrationQuestion::factory()->text()->create([
        'event_id' => $event->id,
        'section_id' => $section->id,
        'question_text' => 'Original text',
        'order' => 0,
    ]);

    // Legacy payload omits 'sections' entirely
    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'questions' => [
                [
                    'id' => $question->id,
                    'question_text' => 'Updated text without touching section',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => true,
                    'order' => 0,
                ],
            ],
        ])
        ->assertRedirect();

    expect($question->fresh()->section_id)->toBe($section->id)
        ->and($question->fresh()->question_text)->toBe('Updated text without touching section');
});

test('rejects section or question IDs that belong to another event or form', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $otherEvent = Event::factory()->create(['organization_id' => $organization->id]);
    $otherSection = RegistrationFormSection::factory()->create([
        'event_id' => $otherEvent->id,
        'title' => 'Other Section',
    ]);
    $otherQuestion = RegistrationQuestion::factory()->text()->create([
        'event_id' => $otherEvent->id,
        'question_text' => 'Other Question',
    ]);

    // Try referencing other event's section ID
    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'sections' => [
                [
                    'id' => $otherSection->id,
                    'key' => 'sec-stolen',
                    'title' => 'Hijacked Section',
                    'description' => null,
                    'order' => 0,
                ],
            ],
            'questions' => [],
        ])
        ->assertSessionHasErrors(['sections.0.id']);

    // Try referencing other event's question ID
    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'sections' => [],
            'questions' => [
                [
                    'id' => $otherQuestion->id,
                    'section_key' => null,
                    'question_text' => 'Hijacked Question',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => true,
                    'order' => 0,
                ],
            ],
        ])
        ->assertSessionHasErrors(['questions.0.id']);
});

test('rejects questions referencing an unknown section key', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'sections' => [
                [
                    'id' => null,
                    'key' => 'valid-sec',
                    'title' => 'Valid Section',
                    'description' => null,
                    'order' => 0,
                ],
            ],
            'questions' => [
                [
                    'id' => null,
                    'section_key' => 'invalid-nonexistent-key',
                    'question_text' => 'Some Question',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => true,
                    'order' => 0,
                ],
            ],
        ])
        ->assertSessionHasErrors(['questions.0.section_key']);
});

test('rejects sections with titles exceeding 255 chars or descriptions exceeding 5000 chars', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'sections' => [
                [
                    'id' => null,
                    'key' => 'sec-long',
                    'title' => str_repeat('A', 256),
                    'description' => str_repeat('B', 5001),
                    'order' => 0,
                ],
            ],
            'questions' => [],
        ])
        ->assertSessionHasErrors(['sections.0.title', 'sections.0.description']);
});

test('student can view and submit registration questions across multiple sections', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);

    $sec1 = RegistrationFormSection::factory()->create([
        'event_id' => $event->id,
        'title' => 'Personal Background',
        'description' => 'Tell us about yourself',
        'order' => 0,
    ]);
    $sec2 = RegistrationFormSection::factory()->create([
        'event_id' => $event->id,
        'title' => 'Preferences',
        'description' => null,
        'order' => 1,
    ]);

    $q1 = RegistrationQuestion::factory()->text()->create([
        'event_id' => $event->id,
        'section_id' => $sec1->id,
        'question_text' => 'Nick name',
        'is_required' => true,
        'order' => 0,
    ]);
    $q2 = RegistrationQuestion::factory()->create([
        'event_id' => $event->id,
        'section_id' => $sec2->id,
        'question_text' => 'Preferred Shirt Color',
        'type' => 'dropdown',
        'options' => ['Blue', 'White'],
        'is_required' => true,
        'order' => 1,
    ]);

    $student = Student::factory()->create();

    // Verify student view includes sections and questions
    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->has('event.data.registration_sections', 2)
            ->where('event.data.registration_sections.0.title', 'Personal Background')
            ->where('event.data.registration_sections.1.title', 'Preferences')
            ->has('event.data.registration_questions', 2)
            ->where('event.data.registration_questions.0.section_id', $sec1->id)
            ->where('event.data.registration_questions.1.section_id', $sec2->id)
        );

    // Submit answers across both sections
    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event), [
            'answers' => [
                $q1->id => 'Ken',
                $q2->id => 'Blue',
            ],
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $registration = EventRegistration::where('event_id', $event->id)->where('student_id', $student->id)->firstOrFail();
    $this->assertDatabaseHas('registration_answers', [
        'event_registration_id' => $registration->id,
        'registration_question_id' => $q1->id,
        'answer_text' => 'Ken',
    ]);
    $this->assertDatabaseHas('registration_answers', [
        'event_registration_id' => $registration->id,
        'registration_question_id' => $q2->id,
        'answer_text' => 'Blue',
    ]);
});
