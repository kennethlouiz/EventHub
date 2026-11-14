<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\RegistrationAnswer;
use App\Models\RegistrationFormSection;
use App\Models\RegistrationQuestion;
use App\Models\Student;
use App\Support\OrganizationContext;
use Illuminate\Support\Facades\View;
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

test('registration PDF downloads exact sectioned answers and all active respondents', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id, 'title' => 'Campus Registration', 'fee' => 50,
        'schedule_mode' => 'specific_days', 'start_datetime' => '2030-11-17 08:00:00', 'end_datetime' => '2030-11-20 17:00:00',
        'schedule_days' => [
            ['date' => '2030-11-17', 'start_time' => '08:00', 'end_time' => '12:00'],
            ['date' => '2030-11-20', 'start_time' => '13:00', 'end_time' => '17:00'],
        ],
    ]);
    $section = RegistrationFormSection::factory()->create(['event_id' => $event->id, 'title' => 'Preferences', 'description' => 'Your activity choices']);
    $question = RegistrationQuestion::factory()->checkbox(['Art, design', 'Sports'])->create([
        'event_id' => $event->id, 'section_id' => $section->id, 'question_text' => 'Preferred activity', 'allows_other' => true,
    ]);
    RegistrationQuestion::factory()->create(['event_id' => $event->id, 'question_text' => 'Optional note', 'is_required' => false]);
    foreach (['registered' => 'Ana Respondent', 'waitlisted' => 'Ben Respondent', 'cancelled' => 'Excluded Respondent'] as $status => $name) {
        $student = Student::factory()->create(['name' => $name, 'department' => 'CCS']);
        $registration = EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $student->id, 'status' => $status, 'payment_status' => 'paid']);
        RegistrationAnswer::factory()->create([
            'event_registration_id' => $registration->id, 'registration_question_id' => $question->id,
            'selected_options' => ['Art, design'], 'other_text' => 'Music, dance & <drama>', 'answer_text' => 'Art, design, Other: Music, dance & <drama>',
        ]);
    }
    $data = null;
    View::composer('reports.registration-responses', function ($view) use (&$data) {
        $data = $view->getData();
    });
    $response = $this->actingAs($organization, 'organization')->get(route('organization.events.registration-responses.export-pdf', ['event' => $event->id, 'search' => 'unmatched', 'page' => 99]));
    $response->assertOk()->assertHeader('content-type', 'application/pdf')->assertDownload('campus-registration-registration-responses.pdf');
    $html = view('reports.registration-responses', $data)->render();
    expect($response->getContent())->toStartWith('%PDF-')
        ->and($data['responses'])->toHaveCount(2)
        ->and($html)->toContain('Ana Respondent', 'Ben Respondent', 'Preferences', 'Preferred activity', 'Art, design, Other: Music, dance &amp; &lt;drama&gt;', 'Not answered', 'Payment status', 'Nov 17, 2030', 'Nov 20, 2030')
        ->and($html)->not->toContain('Excluded Respondent')
        ->and(preg_match_all('/\/Type\s*\/Page\b/', $response->getContent()))->toBeGreaterThanOrEqual(2);
    if ($directory = getenv('REGISTRATION_PDF_QA_DIR')) {
        file_put_contents($directory.'/registration-short.pdf', $response->getContent());
    }
});

test('registration PDF supports empty events and long answers spanning pages', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);
    $data = null;
    View::composer('reports.registration-responses', function ($view) use (&$data) {
        $data = $view->getData();
    });
    $url = route('organization.events.registration-responses.export-pdf', $event);
    $this->actingAs($organization, 'organization')->get($url)->assertOk();
    expect(view('reports.registration-responses', $data)->render())->toContain('No registration responses yet.');
    $question = RegistrationQuestion::factory()->create(['event_id' => $event->id, 'type' => 'text', 'question_text' => str_repeat('Additional information ', 30)]);
    $registration = EventRegistration::factory()->create(['event_id' => $event->id, 'status' => 'registered']);
    RegistrationAnswer::factory()->create([
        'event_registration_id' => $registration->id, 'registration_question_id' => $question->id,
        'answer_text' => str_repeat("Detailed registration answer for PDF pagination.\n", 180),
    ]);
    $response = $this->get($url)->assertOk();
    expect(preg_match_all('/\/Type\s*\/Page\b/', $response->getContent()))->toBeGreaterThan(1);
    if ($directory = getenv('REGISTRATION_PDF_QA_DIR')) {
        file_put_contents($directory.'/registration-long.pdf', $response->getContent());
    }
});

test('registration PDF checks organization ownership and collaborator access', function () {
    $event = Event::factory()->create();
    $organization = Organization::factory()->create();
    $url = route('organization.events.registration-responses.export-pdf', $event);
    $this->get($url)->assertRedirect(route('login'));
    $this->actingAs($organization, 'organization')->get($url)->assertForbidden();
    $event->collaborators()->attach($organization);
    $this->get($url)->assertOk();
});

test('registration PDF requires the current officer registration responses duty', function () {
    $officer = OrganizationOfficer::factory()->withDuties([])->create();
    $event = Event::factory()->create(['organization_id' => $officer->organization_id]);
    $url = route('organization.events.registration-responses.export-pdf', $event);
    $this->actingAs($officer->student, 'student')->withSession([OrganizationContext::SESSION_KEY => $officer->organization_id])->get($url)->assertForbidden();
    $officer->update(['duties' => ['registration_responses']]);
    $this->get($url)->assertOk();
    $officer->update(['duties' => []]);
    $this->get($url)->assertForbidden();
});
