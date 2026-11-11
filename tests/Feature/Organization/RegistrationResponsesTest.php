<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\RegistrationAnswer;
use App\Models\RegistrationFormSection;
use App\Models\RegistrationQuestion;
use App\Models\Student;
use Inertia\Testing\AssertableInertia as Assert;

test('organization can view registration responses with aggregated statistics and individual records', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $section = RegistrationFormSection::factory()->create([
        'event_id' => $event->id,
        'title' => 'Preferences',
        'description' => 'Your event preferences',
        'order' => 0,
    ]);

    $qChoice = RegistrationQuestion::factory()->create([
        'event_id' => $event->id,
        'section_id' => $section->id,
        'question_text' => 'T-Shirt Size',
        'type' => 'multiple_choice',
        'options' => ['Small', 'Medium', 'Large'],
        'order' => 0,
    ]);

    $qDropdown = RegistrationQuestion::factory()->create([
        'event_id' => $event->id,
        'section_id' => $section->id,
        'question_text' => 'Skill Level',
        'type' => 'dropdown',
        'options' => ['Beginner', 'Intermediate', 'Advanced'],
        'order' => 1,
    ]);

    $qCheckbox = RegistrationQuestion::factory()->create([
        'event_id' => $event->id,
        'section_id' => null, // ungrouped
        'question_text' => 'Activities Interested In',
        'type' => 'checkbox',
        'options' => ['Keynote', 'Workshop', 'Networking', 'Game Night'],
        'order' => 2,
    ]);

    $qText = RegistrationQuestion::factory()->create([
        'event_id' => $event->id,
        'section_id' => null,
        'question_text' => 'Special Dietary Needs',
        'type' => 'text',
        'options' => [],
        'order' => 3,
    ]);

    $studentA = Student::factory()->create([
        'name' => 'Alice Johnson',
        'student_number' => '2026-0001',
        'department' => 'CCS',
    ]);
    $regA = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $studentA->id,
        'status' => 'registered',
        'registered_at' => now()->subDay(),
    ]);

    RegistrationAnswer::create([
        'event_registration_id' => $regA->id,
        'registration_question_id' => $qChoice->id,
        'answer_text' => 'Medium',
    ]);
    RegistrationAnswer::create([
        'event_registration_id' => $regA->id,
        'registration_question_id' => $qDropdown->id,
        'answer_text' => 'Beginner',
    ]);
    RegistrationAnswer::create([
        'event_registration_id' => $regA->id,
        'registration_question_id' => $qCheckbox->id,
        'answer_text' => 'Keynote, Workshop',
    ]);
    RegistrationAnswer::create([
        'event_registration_id' => $regA->id,
        'registration_question_id' => $qText->id,
        'answer_text' => 'Vegetarian only',
    ]);

    $studentB = Student::factory()->create([
        'name' => 'Bob Smith',
        'student_number' => '2026-0002',
        'department' => 'CEA',
    ]);
    $regB = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $studentB->id,
        'status' => 'registered',
        'registered_at' => now()->subHours(2),
    ]);

    RegistrationAnswer::create([
        'event_registration_id' => $regB->id,
        'registration_question_id' => $qChoice->id,
        'answer_text' => 'Large',
    ]);
    RegistrationAnswer::create([
        'event_registration_id' => $regB->id,
        'registration_question_id' => $qDropdown->id,
        'answer_text' => 'Beginner',
    ]);
    RegistrationAnswer::create([
        'event_registration_id' => $regB->id,
        'registration_question_id' => $qCheckbox->id,
        'answer_text' => 'Workshop, Game Night',
    ]);
    RegistrationAnswer::create([
        'event_registration_id' => $regB->id,
        'registration_question_id' => $qText->id,
        'answer_text' => 'No dairy please',
    ]);

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.registration-responses', $event));

    $response->assertOk();
    $response->assertInertia(fn (Assert $page) => $page
        ->component('organization/events/registration-responses')
        ->has('event.data')
        ->has('questions.data', 4)
        ->has('sections.data', 1)
        ->where('stats.total_registrations', 2)
        ->where('stats.total_questions', 4)
        ->where('stats.total_sections', 1)
        ->has('aggregates', 4)
        ->where('aggregates.0.question_id', $qChoice->id)
        ->where('aggregates.0.option_counts.Medium', 1)
        ->where('aggregates.0.option_counts.Large', 1)
        ->where('aggregates.0.option_counts.Small', 0)
        ->where('aggregates.1.question_id', $qDropdown->id)
        ->where('aggregates.1.option_counts.Beginner', 2)
        ->where('aggregates.2.question_id', $qCheckbox->id)
        ->where('aggregates.2.option_counts.Workshop', 2)
        ->where('aggregates.2.option_counts.Keynote', 1)
        ->where('aggregates.2.option_counts.Game Night', 1)
        ->where('aggregates.2.option_counts.Networking', 0)
        ->where('aggregates.3.question_id', $qText->id)
        ->has('aggregates.3.text_answers', 2)
        ->has('responses', 2)
        ->where('responses.0.student.name', 'Bob Smith') // latest registered
        ->where('responses.1.student.name', 'Alice Johnson')
    );
});

test('unauthorized organization cannot access another organization registration responses', function () {
    $ownerOrg = Organization::factory()->create();
    $otherOrg = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $ownerOrg->id]);

    $response = $this->actingAs($otherOrg, 'organization')
        ->get(route('organization.events.registration-responses', $event));

    $response->assertForbidden();
});

test('organization can export registration responses as CSV spreadsheet', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Innovate Tech 2026',
    ]);

    $section = RegistrationFormSection::factory()->create([
        'event_id' => $event->id,
        'title' => 'Dietary',
    ]);

    $question = RegistrationQuestion::factory()->create([
        'event_id' => $event->id,
        'section_id' => $section->id,
        'question_text' => 'Meal Choice',
        'type' => 'multiple_choice',
        'options' => ['Vegan', 'Halal', 'Standard'],
    ]);

    $student = Student::factory()->create([
        'name' => 'Charlie Day',
        'student_number' => '2026-9999',
    ]);

    $reg = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    RegistrationAnswer::create([
        'event_registration_id' => $reg->id,
        'registration_question_id' => $question->id,
        'answer_text' => 'Halal',
    ]);

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.registration-responses.export', $event));

    $response->assertOk();
    $response->assertHeader('content-type', 'text/csv; charset=UTF-8');
    $this->assertStringContainsString('innovate-tech-2026-registration-responses.csv', (string) $response->headers->get('content-disposition'));

    $content = $response->streamedContent();
    expect($content)->toContain('Registration ID')
        ->toContain('Charlie Day')
        ->toContain('2026-9999')
        ->toContain('[Dietary] Meal Choice')
        ->toContain('Halal');
});

test('registration responses page handles events with no questions or registrations gracefully', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.registration-responses', $event));

    $response->assertOk();
    $response->assertInertia(fn (Assert $page) => $page
        ->component('organization/events/registration-responses')
        ->where('stats.total_registrations', 0)
        ->where('stats.total_questions', 0)
        ->where('stats.total_sections', 0)
        ->has('aggregates', 0)
        ->has('responses', 0)
    );
});
