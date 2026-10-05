<?php

use App\Models\Attendance;
use App\Models\EvaluationAnswer;
use App\Models\EvaluationForm;
use App\Models\EvaluationQuestion;
use App\Models\EvaluationResponse;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;

test('organization evaluation results include response counts and averages', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
        'title' => 'Finished Summit',
    ]);
    $form = EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
    ]);
    $ratingQuestion = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
        'question_text' => 'Overall?',
        'order' => 0,
    ]);

    $student = Student::factory()->create(['name' => 'Evaluator One']);
    $response = EvaluationResponse::factory()->create([
        'evaluation_form_id' => $form->id,
        'student_id' => $student->id,
    ]);
    EvaluationAnswer::factory()->create([
        'evaluation_response_id' => $response->id,
        'evaluation_question_id' => $ratingQuestion->id,
        'answer_rating' => 4,
        'answer_text' => null,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.evaluations', ['event' => $event->id]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/evaluations')
            ->has('events', 1)
            ->where('events.0.title', 'Finished Summit')
            ->where('events.0.responses_count', 1)
            ->where('events.0.average_rating', 4)
            ->where('selectedEventId', $event->id)
            ->where('selected.form.responses.0.student.name', 'Evaluator One')
            ->where('selected.form.aggregates.0.average_rating', 4)
            ->where('selected.form.aggregates.0.rating_counts.4', 1)
        );
});

test('organization can download evaluation responses as csv', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
        'title' => 'Finished Summit',
    ]);
    $form = EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
    ]);
    $ratingQuestion = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
        'question_text' => 'Overall?',
        'order' => 0,
    ]);

    $student = Student::factory()->create([
        'name' => 'Evaluator One',
        'student_number' => '2026-0001',
        'department' => 'CCS',
    ]);
    $response = EvaluationResponse::factory()->create([
        'evaluation_form_id' => $form->id,
        'student_id' => $student->id,
        'submitted_at' => now(),
    ]);
    EvaluationAnswer::factory()->create([
        'evaluation_response_id' => $response->id,
        'evaluation_question_id' => $ratingQuestion->id,
        'answer_rating' => 4,
        'answer_text' => null,
    ]);

    $download = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.evaluations.export', $event));

    $download->assertOk()
        ->assertDownload('finished-summit-evaluation-responses.csv');

    $csv = $download->streamedContent();

    expect($csv)
        ->toContain('Submitted at')
        ->toContain('Overall?')
        ->toContain('Evaluator One')
        ->toContain('2026-0001')
        ->toContain('CCS')
        ->toContain('4');
});

test('organization cannot download another organization evaluation csv', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create();
    EvaluationForm::factory()->create([
        'event_id' => $event->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.evaluations.export', $event))
        ->assertForbidden();
});

test('organization can stop accepting responses from results page', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
    ]);
    $form = EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
    ]);

    $student = Student::factory()->create();
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.evaluations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('pending', 1));

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.evaluations.status', $event), [
            'is_active' => false,
        ])
        ->assertRedirect(route('organization.evaluations', ['event' => $event->id]))
        ->assertSessionHas('toast_success');

    expect($form->fresh()->is_active)->toBeFalse();

    $this->actingAs($student, 'student')
        ->get(route('student.evaluations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('pending', 0));
});

test('organization can view results and download csv for ongoing event with responses', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Early Finish Event',
        'start_datetime' => now()->subHour(),
        'end_datetime' => now()->addHours(2),
    ]);
    $form = EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
    ]);
    $question = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
        'question_text' => 'Satisfaction',
    ]);

    $student = Student::factory()->create(['name' => 'Early Bird']);
    $response = EvaluationResponse::factory()->create([
        'evaluation_form_id' => $form->id,
        'student_id' => $student->id,
    ]);
    EvaluationAnswer::factory()->create([
        'evaluation_response_id' => $response->id,
        'evaluation_question_id' => $question->id,
        'answer_rating' => 5,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.evaluations', ['event' => $event->id]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/evaluations')
            ->has('events', 1)
            ->where('events.0.title', 'Early Finish Event')
            ->where('events.0.responses_count', 1)
            ->where('selectedEventId', $event->id)
            ->where('selected.form.responses.0.student.name', 'Early Bird')
        );

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.evaluations.export', $event))
        ->assertOk()
        ->assertDownload('early-finish-event-evaluation-responses.csv');
});

test('enabling evaluation from the results page notifies active registrants', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
    ]);
    $form = EvaluationForm::factory()->inactive()->create([
        'event_id' => $event->id,
    ]);
    $student = Student::factory()->create();
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.evaluations.status', $event), [
            'is_active' => true,
        ])
        ->assertRedirect(route('organization.evaluations', ['event' => $event->id]));

    expect($student->notifications()->count())->toBe(1)
        ->and($student->notifications()->first()->data['type'])->toBe('evaluation_opened');

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.evaluations.status', $event), [
            'is_active' => true,
        ])
        ->assertRedirect();

    expect($student->notifications()->count())->toBe(1);
});

test('organization can view evaluations hub page with event cards list', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Conference 2026',
    ]);
    Event::factory()->published()->create([
        'title' => 'Other Org Conference',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.evaluations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/evaluations')
            ->has('events', 1)
            ->where('events.0.id', $event->id)
            ->where('events.0.title', 'Conference 2026')
            ->where('selectedEventId', null)
            ->where('selected', null)
        );
});
