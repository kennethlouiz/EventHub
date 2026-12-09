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
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

beforeEach(fn () => Storage::fake('private'));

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

test('attendance exception controls evaluation access and keeps submitted feedback after it is turned off', function () {
    $event = Event::factory()->completed()->create();
    $form = EvaluationForm::factory()->for($event)->create(['allows_evaluation_without_attendance' => true]);
    $rating = EvaluationQuestion::factory()->rating()->for($form, 'form')->create();
    $student = Student::factory()->create();
    EventRegistration::factory()->for($event)->for($student)->create(['status' => 'registered']);
    $submit = route('student.events.evaluations.store', $event);
    $answers = ['answers' => [$rating->id => 4]];

    $this->actingAs($student, 'student')
        ->get(route('student.evaluations'))
        ->assertInertia(fn ($page) => $page->where('pending.0.id', $event->id));

    $this->get(route('student.my-events'))
        ->assertInertia(fn ($page) => $page
            ->where('events.data.0.id', $event->id)
            ->where('events.data.0.has_attended', false)
            ->where('events.data.0.has_pending_evaluation', true)
            ->where('events.data.0.has_certificate', false));

    $this->get(route('student.events.show', $event))
        ->assertInertia(fn ($page) => $page->where('event.data.has_pending_evaluation', true));

    $form->update(['allows_evaluation_without_attendance' => false]);
    $this->post($submit, $answers)->assertForbidden();

    $form->update(['allows_evaluation_without_attendance' => true]);
    $this->post($submit, $answers)->assertRedirect(route('student.evaluations'));
    $this->post($submit, $answers)->assertForbidden();

    expect($student->attendances()->exists())->toBeFalse()
        ->and($student->certificates()->exists())->toBeFalse()
        ->and($student->evaluationResponses()->count())->toBe(1)
        ->and(Mail::mailer('array')->getSymfonyTransport()->messages())->toBeEmpty();

    $form->update(['allows_evaluation_without_attendance' => false]);
    $this->get(route('student.evaluations'))
        ->assertInertia(fn ($page) => $page
            ->has('pending', 0)
            ->where('completed.0.event_id', $event->id)
            ->where('completed.0.answers.0.answer_rating', 4));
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

test('student can submit an eligible evaluation and receive the portal certificate by email', function (bool $uploadedTemplate) {
    Storage::fake('public');
    $template = null;
    if ($uploadedTemplate) {
        $template = 'certificate-templates/certificate.webp';
        $background = imagecreatetruecolor(2400, 1600);
        imagefill($background, 0, 0, 0xFFECD1);
        ob_start();
        imagewebp($background);
        Storage::disk('public')->put($template, ob_get_clean());
    }
    $event = Event::factory()->completed()->create([
        'certificate_size' => 'a4_portrait',
        'certificate_template' => $template === null ? null : "/storage/{$template}",
    ]);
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

    $submit = route('student.events.evaluations.store', $event);
    $answers = [
        'answers' => [
            (string) $rating->id => 5,
            (string) $text->id => 'Great event!',
            (string) $choice->id => 'Speakers',
        ],
    ];

    $this->actingAs($student, 'student')
        ->post($submit, $answers)
        ->assertRedirect(route('student.evaluations'))
        ->assertSessionHas('toast_success');

    $this->post($submit, $answers)->assertForbidden();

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

    $certificate = $student->certificates()->whereBelongsTo($event)->sole();

    expect($student->notifications()->count())->toBe(1)
        ->and($student->notifications()->first()->data['type'])->toBe('certificate_issued');

    $messages = Mail::mailer('array')->getSymfonyTransport()->messages();
    expect($messages)->toHaveCount(1);

    $email = $messages->sole()->getOriginalMessage();
    expect($email->getTo())->toHaveCount(1)
        ->and($email->getTo()[0]->getAddress())->toBe($student->email)
        ->and($email->getSubject())->toContain($event->title)
        ->and($email->getAttachments())->toHaveCount(1);

    $attachment = $email->getAttachments()[0];
    $pdf = $attachment->getBody();
    expect($attachment->getFilename())->toBe("certificate-{$certificate->certificate_code}.pdf")
        ->and($attachment->getMediaType().'/'.$attachment->getMediaSubtype())->toBe('application/pdf')
        ->and($pdf)->toStartWith('%PDF')->toContain('/Subtype /Image', "/Count 1\n");

    $png = $this->get(route('student.certificates.image', $certificate))
        ->assertOk()
        ->assertHeader('Content-Type', 'image/png')
        ->assertHeader('Content-Disposition', "inline; filename={$certificate->certificate_code}.png")
        ->getContent();
    $download = $this->get(route('student.certificates.image', ['certificate' => $certificate, 'download' => 1]))
        ->assertOk()
        ->assertDownload("{$certificate->certificate_code}.png")
        ->getContent();

    expect($download === $png)->toBeTrue()
        ->and(array_slice(getimagesizefromstring($png), 0, 3))->toBe($uploadedTemplate ? [1920, 1280, IMAGETYPE_PNG] : [1000, 1414, IMAGETYPE_PNG])
        ->and(Storage::disk('private')->get($certificate->file_path) === $png)->toBeTrue();

    $imageData = '';
    for ($offset = 8; $offset < strlen($png); $offset += $length + 12) {
        $length = unpack('Nlength', substr($png, $offset, 4))['length'];
        if (substr($png, $offset + 4, 4) === 'IDAT') {
            $imageData .= substr($png, $offset + 8, $length);
        }
    }

    expect($imageData)->not->toBeEmpty()
        ->and(str_contains($pdf, "stream\n".$imageData."\nendstream"))->toBeTrue();
})->with([
    'uploaded WebP template' => true,
    'default portrait template' => false,
]);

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
        'allows_evaluation_without_attendance' => true,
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
        'allows_evaluation_without_attendance' => true,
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
        'allows_evaluation_without_attendance' => true,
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
