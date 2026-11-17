<?php

use App\Models\Attendance;
use App\Models\Certificate;
use App\Models\EvaluationForm;
use App\Models\EvaluationQuestion;
use App\Models\EvaluationResponse;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;

test('late attendance still counts as participation and permits evaluation and a certificate', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->completed()->create(['attendance_required' => true]);
    $form = EvaluationForm::factory()->create(['event_id' => $event->id, 'is_active' => true]);
    $question = EvaluationQuestion::factory()->rating()->create(['evaluation_form_id' => $form->id]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => Attendance::STATUS_LATE,
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.my-events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('events.data', fn ($events) => collect($events)->contains(
            fn ($item) => $item['id'] === $event->id && $item['my_status'] === 'attended'
        )));

    $this->get(route('student.evaluations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('pending.0.id', $event->id));

    $this->post(route('student.events.evaluations.store', $event), [
        'answers' => [$question->id => 5],
    ])->assertRedirect(route('student.evaluations'));

    expect(Certificate::query()->where('event_id', $event->id)->where('student_id', $student->id)->exists())->toBeTrue();
});

test('student sees pending evaluation for registered completed event with active form', function () {
    $organization = Organization::factory()->create(['name' => 'JPCS']);
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
        'title' => 'Summit 2026',
    ]);
    $form = EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
        'title' => 'Summit Feedback',
    ]);
    EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
        'question_text' => 'Overall rating?',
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
        ->assertInertia(fn ($page) => $page
            ->component('student/evaluations')
            ->has('pending', 1)
            ->where('pending.0.title', 'Summit 2026')
            ->where('pending.0.organization', 'JPCS')
            ->has('pending.0.banner_image')
            ->has('pending.0.venue')
            ->where('pending.0.form.title', 'Summit Feedback')
            ->has('completed', 0)
        );

    $this->actingAs($student, 'student')
        ->get(route('student.my-events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/my-events')
            ->where('events.data', fn ($events) => collect($events)->contains(
                fn ($item) => $item['id'] === $event->id
                    && $item['my_status'] === 'attended'
                    && $item['has_pending_evaluation'] === true
            ))
        );
});

test('student does not see pending evaluation without recorded attendance', function () {
    $event = Event::factory()->completed()->create();
    EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
    ]);

    $student = Student::factory()->create();
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.evaluations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('pending', 0));

    $this->actingAs($student, 'student')
        ->get(route('student.my-events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('events.data', fn ($events) => collect($events)->contains(
                fn ($item) => $item['id'] === $event->id
                    && $item['my_status'] === 'missed'
                    && $item['has_pending_evaluation'] === false
            ))
        );
});

test('student does not see pending evaluation when form is inactive', function () {
    $event = Event::factory()->completed()->create();
    EvaluationForm::factory()->inactive()->create([
        'event_id' => $event->id,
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
        ->assertInertia(fn ($page) => $page->has('pending', 0));

    $this->actingAs($student, 'student')
        ->get(route('student.my-events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('events.data', fn ($events) => collect($events)->contains(
                fn ($item) => $item['id'] === $event->id
                    && $item['my_status'] === 'attended'
                    && $item['has_pending_evaluation'] === false
            ))
        );
});

test('student sees pending evaluation while the event is ongoing if the form is accepting', function () {
    $event = Event::factory()->create([
        'status' => 'ongoing',
        'start_datetime' => now()->subHour(),
        'end_datetime' => now()->addHours(4),
    ]);
    EvaluationForm::factory()->create([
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

    $this->actingAs($student, 'student')
        ->get(route('student.my-events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('events.data', fn ($events) => collect($events)->contains(
                fn ($item) => $item['id'] === $event->id && $item['has_pending_evaluation'] === true
            ))
        );
});

test('student does not see pending evaluation before the event starts', function () {
    $event = Event::factory()->published()->create([
        'start_datetime' => now()->addDay(),
        'end_datetime' => now()->addDay()->addHours(3),
    ]);
    EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
    ]);

    $student = Student::factory()->create();
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.evaluations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('pending', 0));

    $this->actingAs($student, 'student')
        ->get(route('student.my-events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('events.data', fn ($events) => collect($events)->contains(
                fn ($item) => $item['id'] === $event->id && $item['has_pending_evaluation'] === false
            ))
        );
});

test('student can submit evaluation when eligible', function () {
    $event = Event::factory()->completed()->create();
    $form = EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
    ]);
    $rating = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
        'order' => 0,
    ]);
    $text = EvaluationQuestion::factory()->text()->create([
        'evaluation_form_id' => $form->id,
        'order' => 1,
        'is_required' => false,
    ]);
    $choice = EvaluationQuestion::factory()->multipleChoice()->create([
        'evaluation_form_id' => $form->id,
        'order' => 2,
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
        ->post(route('student.events.evaluations.store', $event), [
            'answers' => [
                (string) $rating->id => 5,
                (string) $text->id => 'Great event!',
                (string) $choice->id => 'Speakers',
            ],
        ])
        ->assertRedirect(route('student.evaluations'))
        ->assertSessionHas('toast_success');

    $this->assertDatabaseHas('evaluation_responses', [
        'evaluation_form_id' => $form->id,
        'student_id' => $student->id,
    ]);

    $this->assertDatabaseHas('evaluation_answers', [
        'evaluation_question_id' => $rating->id,
        'answer_rating' => 5,
    ]);

    $this->assertDatabaseHas('evaluation_answers', [
        'evaluation_question_id' => $choice->id,
        'answer_text' => 'Speakers',
    ]);

    $this->assertDatabaseHas('certificates', [
        'event_id' => $event->id,
        'student_id' => $student->id,
    ]);

    expect($student->notifications()->count())->toBe(1)
        ->and($student->notifications()->first()->data['type'])->toBe('certificate_issued');
});

test('student cannot submit evaluation without recorded attendance', function () {
    $event = Event::factory()->completed()->create();
    $form = EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
    ]);
    $rating = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
    ]);

    $student = Student::factory()->create();
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.evaluations.store', $event), [
            'answers' => [
                (string) $rating->id => 4,
            ],
        ])
        ->assertForbidden();

    $this->assertDatabaseMissing('evaluation_responses', [
        'evaluation_form_id' => $form->id,
        'student_id' => $student->id,
    ]);

    $this->assertDatabaseMissing('certificates', [
        'event_id' => $event->id,
        'student_id' => $student->id,
    ]);
});

test('student can submit evaluation during an ongoing event', function () {
    $event = Event::factory()->create([
        'status' => 'ongoing',
        'start_datetime' => now()->subHour(),
        'end_datetime' => now()->addHours(4),
    ]);
    $form = EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
    ]);
    $rating = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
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
        ->post(route('student.events.evaluations.store', $event), [
            'answers' => [
                (string) $rating->id => 4,
            ],
        ])
        ->assertRedirect(route('student.evaluations'))
        ->assertSessionHas('toast_success');

    $this->assertDatabaseHas('evaluation_responses', [
        'evaluation_form_id' => $form->id,
        'student_id' => $student->id,
    ]);
});

test('student cannot submit evaluation before the event starts', function () {
    $event = Event::factory()->published()->create([
        'start_datetime' => now()->addDay(),
        'end_datetime' => now()->addDay()->addHours(3),
    ]);
    $form = EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
    ]);
    $rating = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
    ]);

    $student = Student::factory()->create();
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.evaluations.store', $event), [
            'answers' => [
                (string) $rating->id => 4,
            ],
        ])
        ->assertForbidden();
});

test('student cannot submit evaluation without registration', function () {
    $event = Event::factory()->completed()->create();
    $form = EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
    ]);
    $rating = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
    ]);

    $student = Student::factory()->create();

    $this->actingAs($student, 'student')
        ->get(route('student.evaluations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('pending', 0));

    $this->actingAs($student, 'student')
        ->post(route('student.events.evaluations.store', $event), [
            'answers' => [
                (string) $rating->id => 4,
            ],
        ])
        ->assertForbidden();
});

test('student cannot submit duplicate evaluation', function () {
    $event = Event::factory()->completed()->create();
    $form = EvaluationForm::factory()->create([
        'event_id' => $event->id,
        'is_active' => true,
    ]);
    $rating = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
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
    EvaluationResponse::factory()->create([
        'evaluation_form_id' => $form->id,
        'student_id' => $student->id,
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.evaluations.store', $event), [
            'answers' => [
                (string) $rating->id => 3,
            ],
        ])
        ->assertForbidden();
});

test('student cannot submit when evaluation is inactive', function () {
    $event = Event::factory()->completed()->create();
    $form = EvaluationForm::factory()->inactive()->create([
        'event_id' => $event->id,
    ]);
    $rating = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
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
        ->post(route('student.events.evaluations.store', $event), [
            'answers' => [
                (string) $rating->id => 5,
            ],
        ])
        ->assertForbidden();
});
