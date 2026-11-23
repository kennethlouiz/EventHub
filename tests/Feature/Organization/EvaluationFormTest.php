<?php

use App\Models\Attendance;
use App\Models\EvaluationForm;
use App\Models\EvaluationQuestion;
use App\Models\EvaluationResponse;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;

test('organization can view evaluation form for completed event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.evaluation-form.edit', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/evaluation-form')
            ->where('event.data.id', $event->id)
            ->where('form.data.is_active', false)
            ->where('form.data.allows_evaluation_without_attendance', false)
        );

    $this->assertDatabaseHas('evaluation_forms', [
        'event_id' => $event->id,
        'is_active' => false,
        'allows_evaluation_without_attendance' => false,
    ]);
});

test('organization can save and clear the attendance exception for one evaluation form', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->for($organization)->create();
    $form = EvaluationForm::factory()->inactive()->for($event)->create();
    $otherEvent = Event::factory()->completed()->for($organization)->create();
    $otherForm = EvaluationForm::factory()->inactive()->for($otherEvent)->create();
    $update = route('organization.events.evaluation-form.update', $event);
    $data = ['title' => 'Event feedback', 'is_active' => false, 'questions' => []];

    $this->actingAs(Organization::factory()->create(), 'organization')
        ->put($update, [...$data, 'allows_evaluation_without_attendance' => true])
        ->assertForbidden();

    $this->actingAs($organization, 'organization')
        ->put($update, [...$data, 'allows_evaluation_without_attendance' => 'sometimes'])
        ->assertSessionHasErrors('allows_evaluation_without_attendance');

    $this->put($update, [...$data, 'allows_evaluation_without_attendance' => true])
        ->assertSessionHasNoErrors();
    $this->put($update, $data)->assertSessionHasNoErrors();
    $this->patch(route('organization.events.evaluations.status', $event), ['is_active' => true])
        ->assertSessionHasNoErrors();

    $this->get(route('organization.events.evaluation-form.edit', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('form.data.is_active', true)
            ->where('form.data.allows_evaluation_without_attendance', true));

    expect($otherForm->refresh()->allows_evaluation_without_attendance)->toBeFalse();

    $this->put($update, [...$data, 'is_active' => true, 'allows_evaluation_without_attendance' => false])
        ->assertSessionHasNoErrors();

    expect($form->refresh()->allows_evaluation_without_attendance)->toBeFalse()
        ->and($form->is_active)->toBeTrue();
});

test('organization can view and save evaluation form while event is running', function (string $status) {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'status' => $status,
        'start_datetime' => now()->subHour(),
        'end_datetime' => now()->addHours(4),
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.evaluation-form.edit', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/evaluation-form')
            ->where('event.data.id', $event->id)
            ->where('form.data.is_active', false)
        );

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.evaluation-form.update', $event), [
            'title' => 'Draft Feedback',
            'description' => null,
            'is_active' => false,
            'questions' => [
                [
                    'id' => null,
                    'question_text' => 'How was the event?',
                    'type' => 'rating',
                    'options' => [],
                    'is_required' => true,
                    'order' => 0,
                ],
            ],
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $this->assertDatabaseHas('evaluation_questions', [
        'question_text' => 'How was the event?',
        'type' => 'rating',
    ]);
})->with(['published', 'ongoing']);

test('organization cannot manage evaluation form for draft or cancelled events', function (string $status) {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'status' => $status,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.evaluation-form.edit', $event))
        ->assertForbidden();

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.evaluation-form.update', $event), [
            'title' => 'Too Early',
            'description' => null,
            'is_active' => false,
            'questions' => [],
        ])
        ->assertForbidden();
})->with(['draft', 'cancelled']);

test('organization can sync evaluation questions and activate form', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
    ]);
    $form = EvaluationForm::factory()->inactive()->create([
        'event_id' => $event->id,
        'title' => 'Old title',
    ]);
    $existing = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
        'question_text' => 'Old rating',
        'order' => 0,
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.evaluation-form.update', $event), [
            'title' => 'Event Feedback',
            'description' => 'Please share your thoughts.',
            'is_active' => true,
            'questions' => [
                [
                    'id' => $existing->id,
                    'question_text' => 'Overall rating?',
                    'type' => 'rating',
                    'options' => [],
                    'is_required' => true,
                    'order' => 0,
                ],
                [
                    'id' => null,
                    'question_text' => 'Favorite part?',
                    'type' => 'multiple_choice',
                    'options' => ['Talks', 'Workshops'],
                    'is_required' => false,
                    'order' => 1,
                ],
                [
                    'id' => null,
                    'question_text' => 'Comments?',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => false,
                    'order' => 2,
                ],
            ],
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($form->fresh()->questions()->count())->toBe(3)
        ->and($form->fresh()->is_active)->toBeTrue()
        ->and($form->fresh()->title)->toBe('Event Feedback');

    $this->assertDatabaseHas('evaluation_questions', [
        'id' => $existing->id,
        'question_text' => 'Overall rating?',
        'type' => 'rating',
    ]);

    $this->assertDatabaseHas('evaluation_questions', [
        'evaluation_form_id' => $form->id,
        'question_text' => 'Favorite part?',
        'type' => 'multiple_choice',
        'is_required' => false,
    ]);
});

test('organization cannot update evaluation form for another organization event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create();

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.evaluation-form.update', $event), [
            'title' => 'Hacked',
            'description' => null,
            'is_active' => true,
            'questions' => [],
        ])
        ->assertForbidden();
});

test('enabling evaluation during the event shows it to registered students', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'status' => 'ongoing',
        'start_datetime' => now()->subHour(),
        'end_datetime' => now()->addHours(4),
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

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.evaluation-form.update', $event), [
            'title' => 'Live Feedback',
            'description' => null,
            'is_active' => true,
            'questions' => [
                [
                    'id' => null,
                    'question_text' => 'Overall rating?',
                    'type' => 'rating',
                    'options' => [],
                    'is_required' => true,
                    'order' => 0,
                ],
            ],
        ])
        ->assertRedirect();

    expect($event->fresh()->evaluationForm?->is_active)->toBeTrue();

    $this->actingAs($student, 'student')
        ->get(route('student.evaluations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/evaluations')
            ->has('pending', 1)
        );

    $this->actingAs($student, 'student')
        ->get(route('student.my-events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('events.data', fn ($events) => collect($events)->contains(
                fn ($item) => $item['id'] === $event->id && $item['has_pending_evaluation'] === true
            ))
        );
});

test('activating an evaluation form notifies active registrants who have not submitted', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
    ]);
    $form = EvaluationForm::factory()->inactive()->create([
        'event_id' => $event->id,
        'title' => 'Feedback',
    ]);
    $question = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
    ]);

    $registeredStudent = Student::factory()->create();
    $submittedStudent = Student::factory()->create();
    $cancelledStudent = Student::factory()->create();

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $registeredStudent->id,
        'status' => 'registered',
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $submittedStudent->id,
        'status' => 'registered',
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $cancelledStudent->id,
        'status' => 'cancelled',
    ]);
    EvaluationResponse::factory()->create([
        'evaluation_form_id' => $form->id,
        'student_id' => $submittedStudent->id,
    ]);

    $payload = [
        'title' => 'Feedback',
        'description' => null,
        'is_active' => true,
        'questions' => [
            [
                'id' => $question->id,
                'question_text' => $question->question_text,
                'type' => 'rating',
                'options' => [],
                'is_required' => true,
                'order' => 0,
            ],
        ],
    ];

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.evaluation-form.update', $event), $payload)
        ->assertRedirect();

    expect($registeredStudent->notifications()->count())->toBe(1)
        ->and($registeredStudent->notifications()->first()->data['type'])->toBe('evaluation_opened')
        ->and($submittedStudent->notifications()->count())->toBe(0)
        ->and($cancelledStudent->notifications()->count())->toBe(0);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.evaluation-form.update', $event), $payload)
        ->assertRedirect();

    expect($registeredStudent->notifications()->count())->toBe(1);
});
