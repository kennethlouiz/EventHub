<?php

use App\Models\Attendance;
use App\Models\EvaluationAnswer;
use App\Models\EvaluationForm;
use App\Models\EvaluationQuestion;
use App\Models\EvaluationResponse;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\Student;
use App\Support\EventCollaboration;
use App\Support\OrganizationContext;
use Illuminate\Support\Facades\View;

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

    $this->get(route('organization.events.evaluation-responses', $event))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->component('organization/events/evaluation-responses')
        ->where('event.data.id', $event->id)
        ->where('selected.id', $event->id)
        ->where('selected.form.responses.0.student.name', 'Evaluator One')
        ->where('selected.form.aggregates.0.average_rating', 4)
        ->where('averageRating', 4)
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

test('rating summary tallies every indicator including zero ratings and skipped optional answers', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create(['organization_id' => $organization->id, 'title' => 'Rating tally']);
    $form = EvaluationForm::factory()->create(['event_id' => $event->id]);
    $question = EvaluationQuestion::factory()->rating()->create(['evaluation_form_id' => $form->id, 'question_text' => 'Registration procedure', 'order' => 0]);
    $emptyQuestion = EvaluationQuestion::factory()->rating()->create(['evaluation_form_id' => $form->id, 'question_text' => 'Optional indicator', 'is_required' => false, 'order' => 1]);
    foreach ([5, 5, 4, 1, null] as $rating) {
        $response = EvaluationResponse::factory()->create(['evaluation_form_id' => $form->id]);
        if ($rating !== null) {
            EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $question->id, 'answer_rating' => $rating, 'answer_text' => null]);
        }
    }
    $this->actingAs($organization, 'organization')->get(route('organization.evaluations', ['event' => $event->id]))
        ->assertInertia(fn ($page) => $page
            ->where('selected.form.aggregates.0.rating_counts', ['1' => 1, '2' => 0, '3' => 0, '4' => 1, '5' => 2])
            ->where('selected.form.aggregates.0.average_rating', 3.8)
            ->where('selected.form.aggregates.1.average_rating', null)
            ->where('selected.form.aggregates.1.rating_counts.5', 0));
    $export = $this->get(route('organization.events.evaluations.export', ['event' => $event->id, 'summary' => true]));
    $export->assertOk()->assertDownload('rating-tally-evaluation-summary.csv');
    $rows = array_map('str_getcsv', array_filter(explode("\n", trim($export->streamedContent()))));
    expect($rows[0])->toBe(['Section', 'Indicator', '5', '4', '3', '2', '1', 'Answered', 'Unanswered', 'Average', 'Question type', 'Option', 'Option count', 'Written feedback'])
        ->and(array_slice($rows[1], 2, 8))->toBe(['2', '1', '0', '0', '1', '4', '1', '3.8'])
        ->and(array_slice($rows[2], 2, 8))->toBe(['0', '0', '0', '0', '0', '0', '5', '']);
    $this->actingAs(Organization::factory()->create(), 'organization')
        ->get(route('organization.events.evaluations.export', ['event' => $event->id, 'summary' => true]))->assertForbidden();
});

test('evaluation summary PDF uses current indicator counts and anonymous written feedback', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create(['organization_id' => $organization->id, 'title' => 'Campus Evaluation']);
    $form = EvaluationForm::factory()->create(['event_id' => $event->id]);
    $section = $form->sections()->create(['title' => 'Experience', 'order' => 0]);
    $question = EvaluationQuestion::factory()->rating()->create(['evaluation_form_id' => $form->id, 'section_id' => $section->id, 'question_text' => 'Registration procedure', 'order' => 0]);
    $comment = EvaluationQuestion::factory()->create(['evaluation_form_id' => $form->id, 'type' => 'text', 'question_text' => 'Suggestions – español', 'order' => 1]);
    $choice = EvaluationQuestion::factory()->create(['evaluation_form_id' => $form->id, 'type' => 'multiple_choice', 'question_text' => 'Would you attend again?', 'options' => ['Yes', 'No'], 'order' => 2]);
    foreach ([5, 4, null] as $rating) {
        $response = EvaluationResponse::factory()->create(['evaluation_form_id' => $form->id]);
        if ($rating !== null) {
            EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $question->id, 'answer_rating' => $rating, 'answer_text' => null]);
        }
        EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $comment->id, 'answer_rating' => null, 'answer_text' => 'More workshops & activities <please>.']);
        EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $choice->id, 'answer_rating' => null, 'answer_text' => 'Yes']);
    }
    $data = null;
    View::composer('reports.evaluation-summary', function ($view) use (&$data) {
        $data = $view->getData();
    });
    $result = $this->actingAs($organization, 'organization')->get(route('organization.events.evaluations.export-pdf', $event));
    $result->assertOk()->assertDownload('campus-evaluation-evaluation-summary.pdf')->assertHeader('content-type', 'application/pdf');
    expect($result->getContent())->toStartWith('%PDF-')
        ->and($data['responsesCount'])->toBe(3)
        ->and($data['groups']->firstWhere('id', $section->id)['questions'][0]['rating_counts'])->toBe([1 => 0, 2 => 0, 3 => 0, 4 => 1, 5 => 1]);
    $html = view('reports.evaluation-summary', $data)->render();
    expect($html)->toContain('EventHub', 'Evaluation summary', e($organization->name), e($form->title), $event->start_datetime->format('M d, Y g:i A'), 'Experience', '1 = lowest, 5 = highest', 'Average', 'More workshops &amp; activities &lt;please&gt;.', 'Would you attend again?')
        ->not->toContain('CSPC-F-SASO-06', 'STUDENT AFFAIRS AND SERVICES OFFICE', 'cspclogo.png', 'Rev. 2', 'Effectivity Date', 'Name: __________________');
    $this->get(route('organization.evaluations', ['event' => $event->id]))
        ->assertInertia(fn ($page) => $page
            ->where('selected.form.questions.0.section_id', $section->id)
            ->where('selected.form.questions.0.section_title', 'Experience')
            ->where('selected.form.aggregates.0.rating_counts', ['1' => 0, '2' => 0, '3' => 0, '4' => 1, '5' => 1]));
    $csv = $this->get(route('organization.events.evaluations.export', ['event' => $event->id, 'summary' => true]));
    $rows = array_map('str_getcsv', array_filter(explode("\n", trim($csv->streamedContent()))));
    expect(array_slice($rows[1], 2, 7))->toBe(['1', '1', '0', '0', '0', '2', '1']);
    foreach ($form->responses()->with('student')->get() as $response) {
        expect($html)->not->toContain($response->student->name);
    }
    if ($directory = getenv('EVALUATION_PDF_QA_DIR')) {
        file_put_contents($directory.'/evaluation-short.pdf', $result->getContent());
    }
    $this->actingAs(Organization::factory()->create(), 'organization')->get(route('organization.events.evaluations.export-pdf', $event))->assertForbidden();
});

test('PDF export handles long multipage feedback and empty forms', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create(['organization_id' => $organization->id]);
    $form = EvaluationForm::factory()->create(['event_id' => $event->id]);
    $data = null;
    View::composer('reports.evaluation-summary', function ($view) use (&$data) {
        $data = $view->getData();
    });
    $this->actingAs($organization, 'organization')->get(route('organization.events.evaluations.export-pdf', $event))->assertOk();
    expect(view('reports.evaluation-summary', $data)->render())->toContain('No evaluations submitted yet.');
    $question = EvaluationQuestion::factory()->rating()->create(['evaluation_form_id' => $form->id, 'question_text' => str_repeat('Long indicator wording ', 100)]);
    $text = EvaluationQuestion::factory()->create(['evaluation_form_id' => $form->id, 'type' => 'text']);
    $response = EvaluationResponse::factory()->create(['evaluation_form_id' => $form->id]);
    EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $question->id, 'answer_rating' => 5]);
    EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $text->id, 'answer_rating' => null, 'answer_text' => str_repeat("Helpful workshop and practical exercises.\n", 160)]);
    EvaluationQuestion::factory()->rating()->count(40)->sequence(fn ($sequence) => ['order' => $sequence->index + 2])->create(['evaluation_form_id' => $form->id, 'question_text' => 'Optional indicator with long but readable wording on registration, venue and organization of the activity.', 'is_required' => false]);
    $result = $this->get(route('organization.events.evaluations.export-pdf', $event))->assertOk();
    expect(preg_match_all('/\/Type\s*\/Page\b/', $result->getContent()))->toBeGreaterThan(1);
    if ($directory = getenv('EVALUATION_PDF_QA_DIR')) {
        file_put_contents($directory.'/evaluation-long.pdf', $result->getContent());
    }
});

test('PDF availability matches evaluation exports for unfinished events and missing forms', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'start_datetime' => now()->addDays(2), 'end_datetime' => now()->addDays(3)]);
    $form = EvaluationForm::factory()->create(['event_id' => $event->id]);
    $this->actingAs($organization, 'organization')->get(route('organization.events.evaluations.export-pdf', $event))->assertNotFound();
    EvaluationResponse::factory()->create(['evaluation_form_id' => $form->id]);
    $this->get(route('organization.events.evaluations.export-pdf', $event))->assertOk();
    $withoutForm = Event::factory()->completed()->create(['organization_id' => $organization->id]);
    $this->get(route('organization.events.evaluations.export-pdf', $withoutForm))->assertNotFound();
});

test('PDF export requires current officer evaluation duty', function () {
    $officer = OrganizationOfficer::factory()->withDuties([])->create();
    $event = Event::factory()->completed()->create(['organization_id' => $officer->organization_id]);
    EvaluationForm::factory()->create(['event_id' => $event->id]);
    $url = route('organization.events.evaluations.export-pdf', $event);
    $this->get($url)->assertRedirect(route('login'));
    $this->actingAs($officer->student, 'student')->withSession([OrganizationContext::SESSION_KEY => $officer->organization_id])->get($url)->assertForbidden();
    $officer->update(['duties' => ['evaluations']]);
    $this->get($url)->assertOk();
    $officer->update(['duties' => []]);
    $this->get($url)->assertForbidden();
});

test('summary CSV includes mixed question types and skipped answers without student identities', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create(['organization_id' => $organization->id]);
    $form = EvaluationForm::factory()->create(['event_id' => $event->id]);
    $section = $form->sections()->create(['title' => 'Experience', 'order' => 1]);
    $firstSection = $form->sections()->create(['title' => 'Logistics', 'order' => 0]);
    $rating = EvaluationQuestion::factory()->rating()->create(['evaluation_form_id' => $form->id, 'section_id' => $firstSection->id, 'question_text' => 'Venue', 'order' => 0]);
    $choice = EvaluationQuestion::factory()->create(['evaluation_form_id' => $form->id, 'section_id' => $section->id, 'type' => 'multiple_choice', 'question_text' => 'Attend again?', 'options' => ['Yes', 'No'], 'order' => 1]);
    $text = EvaluationQuestion::factory()->create(['evaluation_form_id' => $form->id, 'section_id' => $section->id, 'type' => 'text', 'question_text' => 'Comments', 'order' => 2]);
    EvaluationQuestion::factory()->create(['evaluation_form_id' => $form->id, 'type' => 'text', 'question_text' => 'Optional feedback', 'is_required' => false, 'order' => 3]);
    $feedback = "Line 1, \"quoted\"\nSecond line & café";
    foreach ([5, 3] as $index => $score) {
        $response = EvaluationResponse::factory()->create(['evaluation_form_id' => $form->id, 'student_id' => Student::factory()->create(['name' => 'Private Respondent '.$index])->id]);
        EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $rating->id, 'answer_rating' => $score, 'answer_text' => null]);
        if ($index === 0) {
            EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $choice->id, 'answer_rating' => null, 'answer_text' => 'Yes']);
            EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $text->id, 'answer_rating' => null, 'answer_text' => $feedback]);
        }
    }
    $result = $this->actingAs($organization, 'organization')->get(route('organization.events.evaluations.export', ['event' => $event->id, 'summary' => true, 'search' => 'does not match anyone', 'page' => 99]))->assertOk();
    $csv = $result->streamedContent();
    expect($csv)->not->toContain('Private Respondent');
    $handle = fopen('php://memory', 'r+');
    fwrite($handle, $csv);
    rewind($handle);
    $rows = [];
    while (($row = fgetcsv($handle, 0, ',', '"', '')) !== false) {
        $rows[] = $row;
    }
    fclose($handle);
    expect($rows)->toHaveCount(6)
        ->and($rows[1])->toBe(['Logistics', 'Venue', '1', '0', '1', '0', '0', '2', '0', '4', 'rating', '', '', ''])
        ->and($rows[2])->toBe(['Experience', 'Attend again?', '', '', '', '', '', '1', '1', '', 'multiple_choice', 'Yes', '1', ''])
        ->and($rows[3][12])->toBe('0')
        ->and($rows[4][13])->toBe($feedback)
        ->and(array_slice($rows[5], 7))->toBe(['0', '2', '', 'text', '', '', '']);
    $reportData = null;
    View::composer('reports.evaluation-summary', function ($view) use (&$reportData) {
        $reportData = $view->getData();
    });
    $this->get(route('organization.events.evaluations.export-pdf', $event))->assertOk();
    expect($reportData['groups']->pluck('title')->all())->toBe([null, 'Logistics', 'Experience'])
        ->and($reportData['groups'][1]['questions'][0]['answered_count'])->toBe(2)
        ->and($reportData['groups'][2]['questions'][0]['unanswered_count'])->toBe(1);
});

test('individual PDF includes all student details and sectioned answers for the selected event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create(['organization_id' => $organization->id, 'title' => 'Campus Review']);
    $form = EvaluationForm::factory()->create(['event_id' => $event->id]);
    $section = $form->sections()->create(['title' => 'Activity feedback', 'order' => 0]);
    $rating = EvaluationQuestion::factory()->rating()->create(['evaluation_form_id' => $form->id, 'section_id' => $section->id, 'question_text' => 'Overall rating', 'order' => 0]);
    $text = EvaluationQuestion::factory()->create(['evaluation_form_id' => $form->id, 'section_id' => $section->id, 'type' => 'text', 'question_text' => 'Suggestions', 'order' => 1]);
    $choice = EvaluationQuestion::factory()->create(['evaluation_form_id' => $form->id, 'section_id' => $section->id, 'type' => 'multiple_choice', 'question_text' => 'Attend again?', 'options' => ['Yes', 'No'], 'order' => 2]);
    EvaluationQuestion::factory()->create(['evaluation_form_id' => $form->id, 'type' => 'text', 'question_text' => 'Optional comment', 'is_required' => false, 'order' => 3]);
    foreach (['Ana Evaluator', 'Ben Evaluator'] as $index => $name) {
        $student = Student::factory()->create(['name' => $name, 'student_number' => '22100110'.$index, 'department' => 'College of Computer Studies']);
        $response = EvaluationResponse::factory()->create(['evaluation_form_id' => $form->id, 'student_id' => $student->id, 'submitted_at' => now()->subMinutes($index)]);
        EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $rating->id, 'answer_rating' => $index + 4, 'answer_text' => null]);
        EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $text->id, 'answer_rating' => null, 'answer_text' => 'More workshops & café <activities>.']);
        EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $choice->id, 'answer_rating' => null, 'answer_text' => 'Yes']);
    }
    $data = null;
    View::composer('reports.evaluation-responses', function ($view) use (&$data) {
        $data = $view->getData();
    });
    $result = $this->actingAs($organization, 'organization')->get(route('organization.events.evaluations.export-pdf', ['event' => $event->id, 'individual' => true, 'search' => 'unmatched', 'page' => 99]));
    $result->assertOk()->assertHeader('content-type', 'application/pdf')->assertDownload('campus-review-evaluation-responses.pdf');
    $html = view('reports.evaluation-responses', $data)->render();
    expect($result->getContent())->toStartWith('%PDF-')
        ->and($data['responsesCount'])->toBe(2)
        ->and($data['form']->responses->count())->toBe(2)
        ->and($html)->toContain('Individual evaluation responses', 'EventHub', 'Campus Review', e($organization->name), 'Ana Evaluator', 'Ben Evaluator', '221001100', 'College of Computer Studies', 'Submitted at', 'Activity feedback', 'Overall rating', '4/5', '5/5', 'More workshops &amp; café &lt;activities&gt;.', 'Attend again?', 'Yes', 'Not answered')
        ->and(preg_match_all('/\/Type\s*\/Page\b/', $result->getContent()))->toBeGreaterThanOrEqual(2);
    if ($directory = getenv('EVALUATION_PDF_QA_DIR')) {
        file_put_contents($directory.'/evaluation-individual-short.pdf', $result->getContent());
    }
    $data['form']->responses->first()->setRelation('student', null);
    expect(view('reports.evaluation-responses', $data)->render())->toContain('Student unavailable', 'Not recorded');
    $this->actingAs(Organization::factory()->create(), 'organization')->get(route('organization.events.evaluations.export-pdf', ['event' => $event->id, 'individual' => true]))->assertForbidden();
});

test('individual PDF supports empty reports and long answers across pages', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->completed()->create(['organization_id' => $organization->id]);
    $form = EvaluationForm::factory()->create(['event_id' => $event->id]);
    $data = null;
    View::composer('reports.evaluation-responses', function ($view) use (&$data) {
        $data = $view->getData();
    });
    $url = route('organization.events.evaluations.export-pdf', ['event' => $event->id, 'individual' => true]);
    $this->actingAs($organization, 'organization')->get($url)->assertOk();
    expect(view('reports.evaluation-responses', $data)->render())->toContain('No evaluations submitted yet.');
    $question = EvaluationQuestion::factory()->create(['evaluation_form_id' => $form->id, 'type' => 'text', 'question_text' => str_repeat('Extended question wording ', 70)]);
    $response = EvaluationResponse::factory()->create(['evaluation_form_id' => $form->id]);
    EvaluationAnswer::factory()->create(['evaluation_response_id' => $response->id, 'evaluation_question_id' => $question->id, 'answer_rating' => null, 'answer_text' => str_repeat("Helpful activities and practical workshops.\n", 180)]);
    $result = $this->get($url)->assertOk();
    expect(preg_match_all('/\/Type\s*\/Page\b/', $result->getContent()))->toBeGreaterThan(1);
    if ($directory = getenv('EVALUATION_PDF_QA_DIR')) {
        file_put_contents($directory.'/evaluation-individual-long.pdf', $result->getContent());
    }
});

test('individual PDF requires current evaluation duty and follows export availability', function () {
    $officer = OrganizationOfficer::factory()->withDuties([])->create();
    $event = Event::factory()->published()->create(['organization_id' => $officer->organization_id, 'start_datetime' => now()->addDays(2), 'end_datetime' => now()->addDays(3)]);
    $form = EvaluationForm::factory()->create(['event_id' => $event->id]);
    $url = route('organization.events.evaluations.export-pdf', ['event' => $event->id, 'individual' => true]);
    $this->get($url)->assertRedirect(route('login'));
    $this->actingAs($officer->student, 'student')->withSession([OrganizationContext::SESSION_KEY => $officer->organization_id])->get($url)->assertForbidden();
    $officer->update(['duties' => ['evaluations']]);
    $this->get($url)->assertNotFound();
    EvaluationResponse::factory()->create(['evaluation_form_id' => $form->id]);
    $this->get($url)->assertOk();
    $officer->update(['duties' => []]);
    $this->get($url)->assertForbidden();
    $officer->update(['duties' => ['evaluations']]);
    $withoutForm = Event::factory()->completed()->create(['organization_id' => $officer->organization_id]);
    $this->get(route('organization.events.evaluations.export-pdf', ['event' => $withoutForm->id, 'individual' => true]))->assertNotFound();
});

test('event evaluation responses preserve lifecycle rules without creating missing forms', function (string $status, bool $allowed) {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id, 'status' => $status,
        'start_datetime' => $status === 'completed' ? now()->subDays(2) : ($status === 'ongoing' ? now()->subHour() : now()->addDay()),
        'end_datetime' => $status === 'completed' ? now()->subDay() : now()->addDays(2),
    ]);
    $response = $this->actingAs($organization, 'organization')->get(route('organization.events.evaluation-responses', $event));
    if ($allowed) {
        $response->assertOk()->assertInertia(fn ($page) => $page
            ->component('organization/events/evaluation-responses')
            ->where('selected.form', null)->where('averageRating', null)
        );
    } else {
        $response->assertForbidden();
    }
    $this->assertDatabaseMissing('evaluation_forms', ['event_id' => $event->id]);
})->with([['published', true], ['ongoing', true], ['completed', true], ['draft', false], ['cancelled', false]]);

test('event evaluation responses are scoped to accessible events and allow existing collaborators', function () {
    $owner = Organization::factory()->create();
    $other = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $owner->id]);
    $this->actingAs($other, 'organization')->get(route('organization.events.evaluation-responses', $event))->assertForbidden();
    $event->collaborators()->attach($other->id, ['duties' => json_encode(EventCollaboration::all())]);
    $this->get(route('organization.events.evaluation-responses', $event))->assertOk();
});

test('response availability changes return to the event workspace when requested', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id]);
    $form = EvaluationForm::factory()->create(['event_id' => $event->id, 'is_active' => false]);
    $this->actingAs($organization, 'organization')->patch(route('organization.events.evaluations.status', $event), ['is_active' => true, 'return_to' => 'event'])
        ->assertRedirect(route('organization.events.evaluation-responses', $event));
    expect($form->fresh()->is_active)->toBeTrue();
    $this->patch(route('organization.events.evaluations.status', $event), ['is_active' => false, 'return_to' => 'https://example.com'])
        ->assertSessionHasErrors('return_to');
    expect($form->fresh()->is_active)->toBeTrue();
});
