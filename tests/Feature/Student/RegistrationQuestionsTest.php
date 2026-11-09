<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\RegistrationAnswer;
use App\Models\RegistrationQuestion;
use App\Models\Student;

test('student can register with valid answers', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'registration_deadline' => now()->addWeek(),
        'start_datetime' => now()->addWeeks(2),
        'end_datetime' => now()->addWeeks(2)->addHours(3),
    ]);

    $textQuestion = RegistrationQuestion::factory()->text()->create([
        'event_id' => $event->id,
        'question_text' => 'Team name?',
        'is_required' => true,
        'order' => 0,
    ]);

    $choiceQuestion = RegistrationQuestion::factory()->multipleChoice(['A', 'B'])->create([
        'event_id' => $event->id,
        'question_text' => 'Bracket?',
        'is_required' => true,
        'order' => 1,
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event), [
            'answers' => [
                $textQuestion->id => 'Thunder',
                $choiceQuestion->id => 'A',
            ],
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $registration = EventRegistration::query()
        ->where('event_id', $event->id)
        ->where('student_id', $student->id)
        ->first();

    expect($registration)->not->toBeNull();
    expect($registration->answers()->count())->toBe(2);

    $this->assertDatabaseHas('registration_answers', [
        'event_registration_id' => $registration->id,
        'registration_question_id' => $textQuestion->id,
        'answer_text' => 'Thunder',
    ]);
});

test('student cannot register without required answers', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'registration_deadline' => now()->addWeek(),
    ]);

    $question = RegistrationQuestion::factory()->text()->create([
        'event_id' => $event->id,
        'is_required' => true,
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event), [
            'answers' => [
                $question->id => '',
            ],
        ])
        ->assertSessionHasErrors("answers.{$question->id}");

    $this->assertDatabaseMissing('event_registrations', [
        'event_id' => $event->id,
        'student_id' => $student->id,
    ]);
});

test('student cannot submit invalid multiple choice answer', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'registration_deadline' => now()->addWeek(),
    ]);

    $question = RegistrationQuestion::factory()->multipleChoice(['Yes', 'No'])->create([
        'event_id' => $event->id,
        'is_required' => true,
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event), [
            'answers' => [
                $question->id => 'Maybe',
            ],
        ])
        ->assertSessionHasErrors("answers.{$question->id}");
});

test('student can register with dropdown and checkbox answers', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'registration_deadline' => now()->addWeek(),
        'start_datetime' => now()->addWeeks(2),
        'end_datetime' => now()->addWeeks(2)->addHours(3),
    ]);

    $dropdownQuestion = RegistrationQuestion::factory()->dropdown(['1st Year', '2nd Year', '3rd Year', '4th Year'])->create([
        'event_id' => $event->id,
        'question_text' => 'Year level?',
        'is_required' => true,
        'order' => 0,
    ]);

    $checkboxQuestion = RegistrationQuestion::factory()->checkbox(['Programming', 'Design', 'Gaming'])->create([
        'event_id' => $event->id,
        'question_text' => 'Interests?',
        'is_required' => true,
        'order' => 1,
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event), [
            'answers' => [
                $dropdownQuestion->id => '3rd Year',
                $checkboxQuestion->id => ['Programming', 'Gaming'],
            ],
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $registration = EventRegistration::query()
        ->where('event_id', $event->id)
        ->where('student_id', $student->id)
        ->first();

    expect($registration)->not->toBeNull();
    expect($registration->answers()->count())->toBe(2);

    $this->assertDatabaseHas('registration_answers', [
        'event_registration_id' => $registration->id,
        'registration_question_id' => $dropdownQuestion->id,
        'answer_text' => '3rd Year',
    ]);

    $this->assertDatabaseHas('registration_answers', [
        'event_registration_id' => $registration->id,
        'registration_question_id' => $checkboxQuestion->id,
        'answer_text' => 'Programming, Gaming',
    ]);
});

test('student cannot submit invalid dropdown or checkbox answers', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'registration_deadline' => now()->addWeek(),
    ]);

    $dropdownQuestion = RegistrationQuestion::factory()->dropdown(['Option A', 'Option B'])->create([
        'event_id' => $event->id,
        'is_required' => true,
    ]);

    $checkboxQuestion = RegistrationQuestion::factory()->checkbox(['Topic X', 'Topic Y'])->create([
        'event_id' => $event->id,
        'is_required' => true,
    ]);

    // Invalid dropdown option and invalid checkbox option
    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event), [
            'answers' => [
                $dropdownQuestion->id => 'Option Invalid',
                $checkboxQuestion->id => ['Topic Invalid'],
            ],
        ])
        ->assertSessionHasErrors([
            "answers.{$dropdownQuestion->id}",
            "answers.{$checkboxQuestion->id}",
        ]);

    // Empty required checkbox
    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event), [
            'answers' => [
                $dropdownQuestion->id => 'Option A',
                $checkboxQuestion->id => [],
            ],
        ])
        ->assertSessionHasErrors("answers.{$checkboxQuestion->id}");
});

test('student can still register when event has no questions', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'registration_deadline' => now()->addWeek(),
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.events.register', $event))
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $this->assertDatabaseHas('event_registrations', [
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
});

test('browse events includes registration questions', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'registration_deadline' => now()->addWeek(),
    ]);

    RegistrationQuestion::factory()->text()->create([
        'event_id' => $event->id,
        'question_text' => 'Shirt size?',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events')
            ->where('events.data', fn ($events) => collect($events)->contains(
                fn ($item) => $item['id'] === $event->id
                    && ($item['has_registration_questions'] ?? false) === true
                    && collect($item['registration_questions'] ?? [])->contains(
                        fn ($question) => $question['question_text'] === 'Shirt size?'
                    )
            ))
        );
});

test('organization participants include registration answers', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
    ]);
    $student = Student::factory()->create();
    $question = RegistrationQuestion::factory()->text()->create([
        'event_id' => $event->id,
        'question_text' => 'Team name?',
    ]);
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
    RegistrationAnswer::factory()->create([
        'event_registration_id' => $registration->id,
        'registration_question_id' => $question->id,
        'answer_text' => 'Falcons',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.participants', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/participants')
            ->where('participants.data', fn ($participants) => collect($participants)->contains(
                fn ($participant) => $participant['id'] === $registration->id
                    && collect($participant['answers'] ?? [])->contains(
                        fn ($answer) => $answer['question_text'] === 'Team name?'
                            && $answer['answer_text'] === 'Falcons'
                    )
            ))
        );
});
