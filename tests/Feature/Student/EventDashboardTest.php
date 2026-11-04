<?php

use App\Models\Announcement;
use App\Models\Attendance;
use App\Models\Certificate;
use App\Models\EvaluationAnswer;
use App\Models\EvaluationForm;
use App\Models\EvaluationQuestion;
use App\Models\EvaluationResponse;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Support\AppDateTime;

test('student can view a published event dashboard', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);
    Announcement::factory()->recycle($event)->create([
        'title' => 'Bring your ID',
        'body' => 'IDs are required at the entrance.',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->where('event.data.id', $event->id)
            ->where('event.data.title', $event->title)
            ->where('event.data.is_registered', false)
            ->where('event.data.can_register', true)
            ->where('event.data.announcements.0.title', 'Bring your ID')
            ->has('event.data.registration_questions')
            ->has('event.data.registrations_count')
        );
});

test('draft events are not viewable on the student dashboard', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->draft()->create(['organization_id' => $organization->id]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertNotFound();
});

test('cancelled events are not viewable on the student dashboard', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'status' => 'cancelled',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertNotFound();
});

test('registered student sees participation data on the dashboard', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->where('event.data.is_registered', true)
            ->where('event.data.registration_status', 'registered')
            ->where('event.data.my_status', 'upcoming')
            ->has('event.data.attendance_sessions')
        );
});

test('dashboard reports evaluation state for completed attended events', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => null,
        'student_id' => $student->id,
    ]);
    EvaluationForm::factory()->create(['event_id' => $event->id]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->where('event.data.my_status', 'attended')
            ->where('event.data.has_attended', true)
            ->where('event.data.is_evaluated', false)
            ->where('event.data.has_pending_evaluation', true)
        );
});

test('registered student sees receipt, evaluation and certificate for the event', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => $organization->id,
        'fee' => 150.00,
    ]);
    $registration = EventRegistration::factory()->feePaid()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);
    $form = EvaluationForm::factory()->create(['event_id' => $event->id]);
    $question = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
        'question_text' => 'Overall rating?',
    ]);
    $response = EvaluationResponse::factory()->create([
        'evaluation_form_id' => $form->id,
        'student_id' => $student->id,
    ]);
    EvaluationAnswer::factory()->ratingAnswer()->create([
        'evaluation_response_id' => $response->id,
        'evaluation_question_id' => $question->id,
        'answer_rating' => 4,
    ]);
    $certificate = Certificate::issueFor($event, $student);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->where('receipt.receipt_number', sprintf('EH-%06d', $registration->id))
            ->where('receipt.fee', 150)
            ->where('receipt.event.title', $event->title)
            ->where('receipt.event.venue', $event->venue)
            ->where('receipt.event.start_datetime', AppDateTime::toAppString($event->start_datetime))
            ->where('receipt.event.organization.name', $organization->name)
            ->missing('receipt.event.data')
            ->where('evaluation.id', $response->id)
            ->where('evaluation.average_rating', 4)
            ->where('evaluation.answers.0.question_text', 'Overall rating?')
            ->where('certificate.certificate_code', $certificate->certificate_code)
        );
});

test('event dashboard has no records when none exist', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => Organization::factory()->create()->id,
        'fee' => 150.00,
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
        'fee_paid_at' => null,
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('receipt', null)
            ->where('evaluation', null)
            ->where('certificate', null)
        );
});

test('free event registration never exposes a receipt on the dashboard', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => Organization::factory()->create()->id,
        'fee' => null,
    ]);
    EventRegistration::factory()->feePaid()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('receipt', null));
});

test('unregistered student does not see records for the event', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->completed()->create([
        'organization_id' => Organization::factory()->create()->id,
        'fee' => 150.00,
    ]);
    Certificate::issueFor($event, $student);

    $this->actingAs($student, 'student')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('receipt', null)
            ->where('evaluation', null)
            ->where('certificate', null)
        );
});
