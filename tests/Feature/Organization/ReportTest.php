<?php

use App\Models\Attendance;
use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\CulturalScore;
use App\Models\EvaluationAnswer;
use App\Models\EvaluationForm;
use App\Models\EvaluationQuestion;
use App\Models\EvaluationResponse;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\Student;
use Illuminate\Support\Carbon;

test('dashboard computes metrics from real records', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $event = Event::factory()->create(['organization_id' => $organization->id]);
    $students = Student::factory()->count(4)->create(['department' => 'CCS']);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $students[0]->id,
        'status' => 'registered',
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $students[1]->id,
        'status' => 'registered',
    ]);
    EventRegistration::factory()->waitlisted()->create([
        'event_id' => $event->id,
        'student_id' => $students[2]->id,
    ]);
    EventRegistration::factory()->cancelled()->create([
        'event_id' => $event->id,
        'student_id' => $students[3]->id,
    ]);

    Attendance::factory()->create(['event_id' => $event->id, 'student_id' => $students[0]->id]);
    Attendance::factory()->create(['event_id' => $event->id, 'student_id' => $students[1]->id]);

    $form = EvaluationForm::factory()->create(['event_id' => $event->id]);
    $question = EvaluationQuestion::factory()->rating()->create([
        'evaluation_form_id' => $form->id,
        'question_text' => 'Overall rating',
    ]);
    $firstResponse = EvaluationResponse::factory()->create([
        'evaluation_form_id' => $form->id,
        'student_id' => $students[0]->id,
    ]);
    EvaluationAnswer::factory()->create([
        'evaluation_response_id' => $firstResponse->id,
        'evaluation_question_id' => $question->id,
        'answer_rating' => 4,
    ]);
    $secondResponse = EvaluationResponse::factory()->create([
        'evaluation_form_id' => $form->id,
        'student_id' => $students[1]->id,
    ]);
    EvaluationAnswer::factory()->create([
        'evaluation_response_id' => $secondResponse->id,
        'evaluation_question_id' => $question->id,
        'answer_rating' => 5,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports'))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page
            ->component('organization/reports')
            ->where('filters.event_id', null)
            ->where('filters.category', null)
            ->where('filters.status', null)
            ->where('filters.sort', 'start_datetime')
            ->where('filters.direction', 'desc')
            ->where('filters.page', 1)
            ->where('summary.managed_events', 1)
            ->where('summary.total_registrations', 4)
            ->where('summary.confirmed_registrations', 2)
            ->where('summary.eligible_registrations', 3)
            ->where('summary.distinct_attendees', 2)
            ->where('summary.attendance_rate', 66.7)
            ->where('registration.total', 4)
            ->where('registration.confirmed', 2)
            ->where('registration.waitlisted', 1)
            ->where('registration.cancelled', 1)
            ->where('registration.attended', 2)
            ->where('evaluation.responses', 2)
            ->where('evaluation.response_rate', 66.7)
            ->where('evaluation.average_rating', 4.5)
            ->has('eventPerformance.data', 1)
            ->where('eventPerformance.data.0.registrations', 4)
            ->where('eventPerformance.data.0.attendance_rate', 66.7)
            ->where('eventPerformance.data.0.evaluation_response_rate', 66.7)
            ->where('eventPerformance.data.0.average_rating', 4.5)
        );
});

test('dashboard shows all event participants by default and filters by department when specified', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $event = Event::factory()->create(['organization_id' => $organization->id]);
    $ccsStudent = Student::factory()->create(['department' => 'CCS']);
    $ceaStudent = Student::factory()->create(['department' => 'CEA']);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $ccsStudent->id,
        'status' => 'registered',
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $ceaStudent->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports'))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page
            ->where('filters.department', null)
            ->where('summary.total_registrations', 2)
            ->where('registration.total', 2)
            ->where('eventPerformance.data.0.registrations', 2)
        );

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports', ['department' => 'CCS']))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page
            ->where('filters.department', 'CCS')
            ->where('summary.total_registrations', 1)
            ->where('registration.total', 1)
            ->where('registration.departments.0.label', 'CCS')
            ->where('eventPerformance.data.0.registrations', 1)
        );
});

test('dashboard returns zero percentages when denominators are zero', function () {
    $organization = Organization::factory()->create();
    Event::factory()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports'))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page
            ->where('summary.eligible_registrations', 0)
            ->where('summary.attendance_rate', 0)
            ->where('evaluation.response_rate', 0)
            ->where('evaluation.average_rating', null)
            ->where('eventPerformance.data.0.attendance_rate', 0)
            ->where('eventPerformance.data.0.average_rating', null)
        );
});

test('dashboard is scoped to owned and collaborated events only', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $otherOrganization = Organization::factory()->create();

    $ownEvent = Event::factory()->create(['organization_id' => $organization->id]);
    $otherEvent = Event::factory()->create(['organization_id' => $otherOrganization->id]);
    $student = Student::factory()->create(['department' => 'CCS']);

    EventRegistration::factory()->create(['event_id' => $ownEvent->id, 'student_id' => $student->id, 'status' => 'registered']);
    EventRegistration::factory()->create(['event_id' => $otherEvent->id, 'student_id' => $student->id, 'status' => 'registered']);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports'))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page
            ->where('summary.managed_events', 1)
            ->where('summary.total_registrations', 1)
            ->has('eventOptions', 1)
        );

    $otherEvent->collaborators()->attach($organization->id, ['duties' => json_encode(['reports'])]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports'))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page->where('summary.managed_events', 2));
});

test('dashboard filters by category, status, search, and date range', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);

    $academic = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'academic',
        'title' => 'Research Colloquium',
        'start_datetime' => Carbon::parse('2026-03-10 09:00'),
        'end_datetime' => Carbon::parse('2026-03-10 17:00'),
    ]);
    $summit = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'seminar',
        'title' => 'Leadership Summit',
        'status' => 'draft',
        'start_datetime' => Carbon::parse('2026-06-01 09:00'),
        'end_datetime' => Carbon::parse('2026-06-02 17:00'),
    ]);
    Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'workshop',
        'title' => 'Coding Workshop',
        'status' => 'cancelled',
        'start_datetime' => Carbon::parse('2026-07-15 09:00'),
        'end_datetime' => Carbon::parse('2026-07-16 17:00'),
    ]);

    $visit = fn (?string $category = null, ?string $status = null, ?string $search = null, ?string $from = null) => $this
        ->actingAs($organization, 'organization')
        ->get(route('organization.reports', array_filter([
            'category' => $category,
            'status' => $status,
            'search' => $search,
            'date_from' => $from,
        ])));

    $visit(category: 'seminar')->assertInertia(
        fn ($page) => $page
            ->where('filters.category', 'seminar')
            ->where('summary.managed_events', 1)
            ->where('eventPerformance.data.0.title', $summit->title),
    );

    $visit(status: 'draft')->assertInertia(
        fn ($page) => $page->where('summary.managed_events', 1)->where('eventPerformance.data.0.id', $summit->id),
    );

    $visit(search: 'Leadership')->assertInertia(
        fn ($page) => $page->where('summary.managed_events', 1)->where('eventPerformance.data.0.id', $summit->id),
    );

    $visit(from: '2026-05-01')->assertInertia(fn ($page) => $page->where('summary.managed_events', 2));

    expect(Event::query()->find($academic->id))->not->toBeNull();
});

test('dashboard sorts by title and paginates results', function () {
    $organization = Organization::factory()->create();

    Event::factory()->create(['organization_id' => $organization->id, 'title' => 'Alpha Event']);
    Event::factory()->create(['organization_id' => $organization->id, 'title' => 'Beta Event']);
    Student::factory()->count(10)->create()->each(function (Student $student) use ($organization) {
        $event = Event::factory()->create(['organization_id' => $organization->id, 'title' => 'Filler '.$student->id]);

        EventRegistration::factory()->create([
            'event_id' => $event->id,
            'student_id' => $student->id,
            'status' => 'registered',
        ]);
    });

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports', ['sort' => 'title', 'direction' => 'asc']))
        ->assertInertia(fn ($page) => $page
            ->where('eventPerformance.data.0.title', 'Alpha Event')
            ->where('eventPerformance.per_page', 10)
            ->where('eventPerformance.last_page', 2)
            ->where('eventPerformance.total', 12)
        );

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports', ['sort' => 'title', 'direction' => 'desc', 'page' => 2]))
        ->assertInertia(fn ($page) => $page->where('eventPerformance.current_page', 2));
});

test('event report page shows full breakdown including sports and cultural sections', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $event = Event::factory()->sports()->create(['organization_id' => $organization->id]);

    $studentA = Student::factory()->create(['department' => 'CCS']);
    $studentB = Student::factory()->create(['department' => 'CEA']);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $studentA->id,
        'status' => 'registered',
    ]);
    EventRegistration::factory()->waitlisted()->create([
        'event_id' => $event->id,
        'student_id' => $studentB->id,
    ]);

    $sport = SportEvent::factory()->team()->create([
        'event_id' => $event->id,
        'sport_type' => 'basketball',
        'format' => 'team',
    ]);
    $homeTeam = SportTeam::factory()->create(['sport_event_id' => $sport->id, 'name' => 'CCS Kings']);
    $awayTeam = SportTeam::factory()->create(['sport_event_id' => $sport->id, 'name' => 'CEA Lions']);
    $homeTeam->students()->attach($studentA->id);
    $awayTeam->students()->attach($studentB->id);

    SportMatch::factory()->completed(12, 8)->create([
        'sport_event_id' => $sport->id,
        'home_team_id' => $homeTeam->id,
        'away_team_id' => $awayTeam->id,
    ]);
    SportMatch::factory()->create([
        'sport_event_id' => $sport->id,
        'home_team_id' => $awayTeam->id,
        'away_team_id' => $homeTeam->id,
    ]);

    CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'choral_singing',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.show', ['event' => $event->id]))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page
            ->component('organization/reports/event')
            ->where('report.event.id', $event->id)
            ->where('report.summary.eligible', 2)
            ->where('report.sports.0.teams_count', 2)
            ->where('report.sports.0.participants_count', 2)
            ->where('report.sports.0.matches_count', 2)
            ->where('report.sports.0.completed_matches_count', 1)
            ->where('report.sports.0.remaining_matches_count', 1)
            ->where('report.cultural.scored_results_available', false)
            ->where('report.cultural.disciplines.0.cultural_type', 'choral_singing')
            ->has('report.sports.0.standings', 2)
        );

    // Can still filter by department on single event report if requested
    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.show', ['event' => $event->id, 'department' => 'CCS']))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page
            ->where('report.summary.eligible', 1)
            ->where('report.demographics.departments.0.label', 'CCS')
            ->where('report.sports.0.teams_count', 1)
            ->where('report.sports.0.participants_count', 1)
        );
});

test('officers cannot open reports of events their organization does not manage', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $otherOrganization = Organization::factory()->create();
    $foreignEvent = Event::factory()->create(['organization_id' => $otherOrganization->id]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.show', ['event' => $foreignEvent->id]))
        ->assertForbidden();
});

test('organization can download overall pdf and event pdf reports with all participants', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $event = Event::factory()->create(['organization_id' => $organization->id]);
    $student = Student::factory()->create(['department' => 'CEA']);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.export.pdf'))
        ->assertSuccessful()
        ->assertHeader('content-type', 'application/pdf');

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.export.pdf', ['event' => $event->id]))
        ->assertSuccessful()
        ->assertHeader('content-type', 'application/pdf');
});

test('event report includes scored cultural results and exports them to csv and pdf', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $event = Event::factory()->cultural()->create([
        'organization_id' => $organization->id,
        'title' => 'Intramurals Cultural Show',
    ]);

    $cultural = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Pop Solo',
        'venue' => 'CSPC Gymnasium',
        'schedule' => now()->addDays(2),
    ]);

    $entry1 = CulturalEntry::create([
        'cultural_event_id' => $cultural->id,
        'department' => 'CCS',
        'contestant_name' => 'Maria Santos',
        'participation_status' => 'participated',
        'entry_number' => 1,
        'final_score' => 95.0,
        'rank' => 1,
    ]);

    CulturalScore::create([
        'cultural_entry_id' => $entry1->id,
        'judge_name' => 'Judge 1',
        'criteria_scores' => ['Tone Quality' => 40, 'Musicianship' => 38, 'Deportment' => 17],
        'subtotal' => 95.0,
        'deductions' => 0,
        'total_score' => 95.0,
    ]);

    $entry2 = CulturalEntry::create([
        'cultural_event_id' => $cultural->id,
        'department' => 'CEA',
        'contestant_name' => 'John Doe',
        'participation_status' => 'participated',
        'entry_number' => 2,
        'final_score' => 88.5,
        'rank' => 2,
    ]);

    $cultural->update(['finalized_at' => now()]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.show', ['event' => $event->id]))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page
            ->component('organization/reports/event')
            ->where('report.event.id', $event->id)
            ->where('report.cultural.scored_results_available', true)
            ->where('report.cultural.disciplines.0.has_scored_results', true)
            ->where('report.cultural.disciplines.0.entries.0.rank', 1)
            ->where('report.cultural.disciplines.0.entries.0.contestant_name', 'Maria Santos')
            ->where('report.cultural.disciplines.0.entries.0.final_score', 95)
            ->where('report.cultural.disciplines.0.entries.0.scores.0.judge_name', 'Judge 1')
            ->where('report.cultural.disciplines.0.entries.1.rank', 2)
            ->where('report.cultural.disciplines.0.entries.1.contestant_name', 'John Doe')
        );

    // CSV export includes scored cultural results
    $csvResponse = $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.export.csv', ['event' => $event->id]))
        ->assertSuccessful()
        ->assertHeader('content-type', 'text/csv; charset=UTF-8');

    $csvContent = $csvResponse->streamedContent();
    expect($csvContent)->toContain('CULTURAL COMPETITION & SCORED RESULTS')
        ->and($csvContent)->toContain('Pop Solo')
        ->and($csvContent)->toContain('Maria Santos')
        ->and($csvContent)->toContain('1st Place')
        ->and($csvContent)->toContain('95.00')
        ->and($csvContent)->toContain('John Doe')
        ->and($csvContent)->toContain('2nd Place')
        ->and($csvContent)->toContain('88.50');

    // PDF export renders cleanly
    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.export.pdf', ['event' => $event->id]))
        ->assertSuccessful()
        ->assertHeader('content-type', 'application/pdf');
});

test('cultural reports publish direct placements participation and absence without scorecards', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $event = Event::factory()->cultural()->for($organization)->create();
    $category = CulturalEvent::factory()->for($event)->create([
        'cultural_type' => 'Campus Pageant',
        'placement_points' => ['champion' => 20, 'first_runner_up' => 15, 'second_runner_up' => 10, 'third_runner_up' => 7, 'participation' => 2],
    ]);
    foreach (['CCS', 'CEA', 'CHS', 'CAS', 'CTDE'] as $index => $department) {
        CulturalEntry::query()->create([
            'cultural_event_id' => $category->id,
            'department' => $department,
            'contestant_name' => "Entry {$department}",
            'participation_status' => $index === 4 ? 'did_not_participate' : 'participated',
            'rank' => $index < 3 ? $index + 1 : null,
        ]);
    }
    $category->update(['finalized_at' => now()]);

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.show', $event))->assertSuccessful();
    $discipline = $response->inertiaProps('report.cultural.disciplines.0');
    $entries = collect($discipline['entries'])->keyBy('department');
    expect($response->inertiaProps('report.cultural.scored_results_available'))->toBeTrue()
        ->and($discipline['is_finalized'])->toBeTrue()
        ->and($entries['CCS'])->toMatchArray(['rank' => 1, 'result_label' => '1st Place', 'points' => 20, 'final_score' => null])
        ->and($entries['CAS'])->toMatchArray(['rank' => null, 'result_label' => 'Participation', 'points' => 2])
        ->and($entries['CTDE'])->toMatchArray(['rank' => null, 'result_label' => 'Did not participate', 'points' => 0]);

    $csv = $this->get(route('organization.reports.events.export.csv', $event))->assertSuccessful()->streamedContent();
    expect($csv)->toContain('1st Place')->toContain('Participation')->toContain('Did not participate')->toContain('Points');
    $this->get(route('organization.reports.events.export.pdf', $event))->assertSuccessful()->assertHeader('content-type', 'application/pdf');

    $category->update(['finalized_at' => null]);
    $pending = $this->get(route('organization.reports.events.show', $event))->assertSuccessful()
        ->inertiaProps('report.cultural.disciplines.0.entries.0');
    expect($pending)->toMatchArray(['rank' => null, 'result_label' => 'Awaiting finalization', 'points' => 0]);
});
