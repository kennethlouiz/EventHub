<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\RegistrationQuestion;
use App\Models\Student;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Notification::fake();
    $this->otherStudent = Student::factory()->create();
    $this->otherEvent = Event::factory()->published()->create([
        'start_datetime' => now()->addWeeks(2),
        'end_datetime' => now()->addWeeks(2)->addHours(3),
        'registration_deadline' => now()->addWeek(),
    ]);
});

test('registration accepts structured other answers and preserves punctuation', function (string $type, array $selected) {
    $question = RegistrationQuestion::factory()->create([
        'event_id' => $this->otherEvent->id, 'type' => $type,
        'options' => ['Art, design', 'Sports'], 'allows_other' => true, 'is_required' => true,
    ]);
    $this->actingAs($this->otherStudent, 'student')->post(route('student.events.register', $this->otherEvent), [
        'answers' => [$question->id => ['selected_options' => $selected, 'other_selected' => true, 'other_text' => '  Music, dance & drama  ']],
    ])->assertSessionHasNoErrors()->assertSessionHas('toast_success');
    $answer = $question->answers()->sole();
    expect($answer->other_text)->toBe('Music, dance & drama')
        ->and($answer->selected_options)->toBe($selected)
        ->and($answer->answer_text)->toContain('Other: Music, dance & drama');
})->with([
    'radio' => ['multiple_choice', []],
    'checkbox' => ['checkbox', ['Art, design']],
]);

test('registration rejects invalid other submissions', function (array $payload, bool $allowsOther, string $type) {
    $question = RegistrationQuestion::factory()->create([
        'event_id' => $this->otherEvent->id, 'type' => $type,
        'options' => ['A', 'B'], 'allows_other' => $allowsOther, 'is_required' => true,
    ]);
    $this->actingAs($this->otherStudent, 'student')->post(route('student.events.register', $this->otherEvent), [
        'answers' => [$question->id => $payload],
    ])->assertSessionHasErrors('answers.'.$question->id);
    expect($question->answers()->count())->toBe(0);
})->with([
    'blank' => [['selected_options' => [], 'other_selected' => true, 'other_text' => '  '], true, 'multiple_choice'],
    'too long' => [['selected_options' => [], 'other_selected' => true, 'other_text' => str_repeat('x', 1001)], true, 'checkbox'],
    'disabled' => [['selected_options' => [], 'other_selected' => true, 'other_text' => 'Custom'], false, 'multiple_choice'],
    'dropdown' => [['selected_options' => [], 'other_selected' => true, 'other_text' => 'Custom'], true, 'dropdown'],
    'two radio answers' => [['selected_options' => ['A'], 'other_selected' => true, 'other_text' => 'Custom'], true, 'multiple_choice'],
    'invalid option' => [['selected_options' => ['Invalid'], 'other_selected' => false, 'other_text' => null], true, 'checkbox'],
    'missing flag' => [['selected_options' => [], 'other_text' => 'Custom'], true, 'checkbox'],
    'bad choices shape' => [['selected_options' => 'A', 'other_selected' => false, 'other_text' => null], true, 'checkbox'],
    'duplicate choices' => [['selected_options' => ['A', ' A '], 'other_selected' => false, 'other_text' => null], true, 'checkbox'],
]);

test('deselected other text is discarded and ordinary options named Other remain ordinary', function () {
    $question = RegistrationQuestion::factory()->checkbox(['Other', 'Sports'])->create([
        'event_id' => $this->otherEvent->id, 'allows_other' => true,
    ]);
    $this->actingAs($this->otherStudent, 'student')->post(route('student.events.register', $this->otherEvent), [
        'answers' => [$question->id => ['selected_options' => ['Other'], 'other_selected' => false, 'other_text' => 'Discard me']],
    ])->assertSessionHasNoErrors()->assertSessionHas('toast_success');
    expect($question->answers()->sole()->other_text)->toBeNull()
        ->and($question->answers()->sole()->answer_text)->toBe('Other');
});

test('organizations can enable and remove Other without changing existing answers', function () {
    $organization = $this->otherEvent->organization;
    $question = RegistrationQuestion::factory()->multipleChoice(['A', 'B'])->create(['event_id' => $this->otherEvent->id]);
    $data = ['id' => $question->id, 'question_text' => 'Pick one', 'type' => 'multiple_choice', 'options' => ['A', 'B'], 'is_required' => true, 'allows_other' => true];
    $this->actingAs($organization, 'organization')->put(route('organization.events.registration-form.update', $this->otherEvent), ['questions' => [$data]])->assertSessionHasNoErrors();
    expect($question->refresh()->allows_other)->toBeTrue();
    $registration = EventRegistration::factory()->create(['event_id' => $this->otherEvent->id, 'student_id' => $this->otherStudent->id]);
    $answer = $registration->answers()->create([
        'registration_question_id' => $question->id,
        'answer_text' => 'Other: Music, dance',
        'selected_options' => [],
        'other_text' => 'Music, dance',
    ]);
    $data['allows_other'] = false;
    $this->put(route('organization.events.registration-form.update', $this->otherEvent), ['questions' => [$data]])->assertSessionHasNoErrors();
    expect($question->refresh()->allows_other)->toBeFalse();
    expect($answer->refresh()->other_text)->toBe('Music, dance');
    $data['type'] = 'dropdown';
    $data['allows_other'] = true;
    $this->put(route('organization.events.registration-form.update', $this->otherEvent), ['questions' => [$data]])->assertSessionHasErrors('questions.0.allows_other');
});

test('Other responses are aggregated and exported without splitting commas', function () {
    $question = RegistrationQuestion::factory()->checkbox(['Art, design', 'Sports'])->create([
        'event_id' => $this->otherEvent->id, 'allows_other' => true,
    ]);
    $registration = EventRegistration::factory()->create(['event_id' => $this->otherEvent->id, 'student_id' => $this->otherStudent->id, 'status' => 'registered']);
    $registration->answers()->create([
        'registration_question_id' => $question->id, 'selected_options' => ['Art, design'],
        'other_text' => 'Music, dance', 'answer_text' => 'Art, design, Other: Music, dance',
    ]);
    $this->actingAs($this->otherEvent->organization, 'organization')->get(route('organization.events.registration-responses', $this->otherEvent))
        ->assertInertia(fn (Assert $page) => $page
            ->where('aggregates.0.option_counts.Art, design', 1)
            ->where('aggregates.0.option_counts.Other', 1)
            ->where('aggregates.0.text_answers.0.answer_text', 'Music, dance')
            ->where('responses.0.answers.0.selected_options', ['Art, design', 'Other: Music, dance'])
        );
    $csv = $this->get(route('organization.events.registration-responses.export', $this->otherEvent))->assertSuccessful()->streamedContent();
    expect($csv)->toContain('"Art, design, Other: Music, dance"');
});
