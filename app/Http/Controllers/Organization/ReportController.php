<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\ReportFilterRequest;
use App\Models\Attendance;
use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\SportEvent;
use App\Support\OrganizationContext;
use App\Support\OrganizationReportService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function __construct(
        private readonly OrganizationContext $context,
        private readonly OrganizationReportService $reports,
    ) {}

    /**
     * Reports & Analytics dashboard.
     *
     * Filtered dashboard props are assembled by OrganizationReportService.
     */
    public function index(ReportFilterRequest $request): InertiaResponse
    {
        return Inertia::render('organization/reports', [
            ...$this->reports->dashboard(
                $this->context->organization(),
                $request->filters(),
            ),
            'filters' => $request->filters(),
        ]);
    }

    /**
     * Complete report page for a single event.
     */
    public function show(Request $request, Event $event): InertiaResponse
    {
        $this->authorizeEvent($event);

        return Inertia::render('organization/reports/event', [
            'report' => $this->reports->eventReport($event, $this->defaultParticipantFilters($request)),
        ]);
    }

    /**
     * Comprehensive dashboard CSV export covering all sections.
     */
    public function exportCsv(ReportFilterRequest $request): StreamedResponse
    {
        $organization = $this->context->organization();
        $filters = $request->filters();
        $events = $this->reports->filteredEvents($organization, $filters);
        $rows = $this->reports->dashboardRows($organization, $filters);

        return response()->streamDownload(function () use ($events, $rows, $filters): void {
            $handle = fopen('php://output', 'w');

            if ($handle === false) {
                return;
            }

            $this->writePerformanceSection($handle, $rows);
            $this->writeRegistrationsSection($handle, $events, $filters);
            $this->writeAttendanceSection($handle, $events, $filters);
            $this->writeEvaluationSection($handle, $events, $filters);
            $this->writeSportsSection($handle, $events, $filters);
            $this->writeCulturalSection($handle, $events);

            fclose($handle);
        }, 'organization-reports-'.now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv']);
    }

    /**
     * Download formatted executive organization PDF report.
     */
    public function exportPdf(ReportFilterRequest $request): SymfonyResponse
    {
        $organization = $this->context->organization();
        $filters = $request->filters();
        $events = $this->reports->filteredEvents($organization, $filters);
        $rows = $this->reports->dashboardRows($organization, $filters);
        $evaluation = $this->reports->evaluationSummary($events, $filters);
        $summary = $this->reports->dashboard($organization, $filters)['summary'];

        return Pdf::loadView('reports.organization', [
            'organization' => $organization,
            'summary' => $summary,
            'rows' => $rows,
            'registration' => $this->reports->registrationSummary($events, $filters),
            'evaluation' => $evaluation,
            'generatedAt' => now(),
        ])->download(Str::kebab($organization->name).'-dashboard-report-'.now()->format('Y-m-d').'.pdf');
    }

    /**
     * Structured CSV export for a single event.
     */
    public function exportEventCsv(Request $request, Event $event): StreamedResponse
    {
        $this->authorizeEvent($event);

        $filters = $this->defaultParticipantFilters($request);
        $filename = Str::kebab($event->title).'-report.csv';
        $events = collect([$event->load($this->relations())]);

        return response()->streamDownload(function () use ($events, $filters): void {
            $handle = fopen('php://output', 'w');

            if ($handle === false) {
                return;
            }

            $rows = $events->map(fn (Event $event): array => $this->reports->performanceRow($event, $filters));
            $this->writePerformanceSection($handle, $rows);
            $this->writeRegistrationsSection($handle, $events, $filters);
            $this->writeAttendanceSection($handle, $events, $filters);
            $this->writeEvaluationSection($handle, $events, $filters);
            $this->writeSportsSection($handle, $events, $filters);
            $this->writeCulturalSection($handle, $events);

            fclose($handle);
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    /**
     * Print-ready PDF report for a single event.
     */
    public function exportEventPdf(Request $request, Event $event): SymfonyResponse
    {
        $this->authorizeEvent($event);

        $report = $this->reports->eventReport($event, $this->defaultParticipantFilters($request));

        return Pdf::loadView('reports.event', [
            'event' => $report['event'],
            'organization' => $this->context->organization(),
            'summary' => $report['summary'],
            'registration' => $report['registration'],
            'attendance' => $report['attendance'],
            'demographics' => $report['demographics'],
            'evaluation' => $report['evaluation'],
            'sports' => $report['sports'],
            'cultural' => $report['cultural'],
            'generatedAt' => now(),
        ])->download(Str::kebab($event->title).'-report.pdf');
    }

    private function authorizeEvent(Event $event): void
    {
        abort_unless($event->isManagedBy($this->context->organization()), 403, 'You do not have access to this event.');
    }

    /**
     * @return array{registration_status: ?string, department: ?string}
     */
    private function defaultParticipantFilters(?Request $request = null): array
    {
        return [
            'registration_status' => $request?->query('registration_status'),
            'department' => $request?->query('department'),
        ];
    }

    /**
     * @return array<int|string, mixed>
     */
    private function relations(): array
    {
        // Mirrors OrganizationReportService::reportRelations(); kept local to avoid widening that API.
        return [
            'registrations.student',
            'attendances.student',
            'evaluationForm.questions.answers.response',
            'evaluationForm.responses',
            'sportEvents.teams.students',
            'sportEvents.matches.homeTeam',
            'sportEvents.matches.awayTeam',
            'sportEvents.matches.awardedWinnerTeam',
            'sportEvents.champion',
            'culturalEvents.entries.scores',
            'culturalEvents.entries.students',
        ];
    }

    /**
     * @param  resource  $handle
     * @param  Collection<int, array<string, mixed>>  $rows
     */
    private function writePerformanceSection($handle, Collection $rows): void
    {
        $this->putCsvRow($handle, ['========================================================================================']);
        $this->putCsvRow($handle, ['EVENT PERFORMANCE & ANALYTICS OVERVIEW']);
        $this->putCsvRow($handle, ['========================================================================================']);
        $this->putCsvRow($handle, [
            'Event Title',
            'Category',
            'Competition Format',
            'Lifecycle Status',
            'Start Schedule',
            'End Schedule',
            'Full Schedule',
            'Sign-ups Total',
            'Confirmed',
            'Eligible',
            'Distinct Attended',
            'Attendance Rate (%)',
            'Evaluation Responses',
            'Evaluation Response Rate (%)',
            'Average Rating (out of 5)',
        ]);

        foreach ($rows as $row) {
            $this->putCsvRow($handle, [
                $row['title'],
                $row['category'],
                $row['competition_kind'] !== null ? str_replace('_', ' ', (string) $row['competition_kind']) : 'Standard',
                ucfirst((string) $row['status']),
                $row['start_datetime'] ?? 'TBA',
                $row['end_datetime'] ?? 'TBA',
                $row['schedule_description'] ?? 'TBA',
                $row['registrations'],
                $row['confirmed'],
                $row['eligible'],
                $row['attended'],
                $row['attendance_rate'].'%',
                $row['evaluation_responses'],
                $row['evaluation_response_rate'].'%',
                $row['average_rating'] !== null ? $row['average_rating'].' / 5.0' : 'No ratings',
            ]);
        }

        $this->putCsvRow($handle, []);
    }

    /**
     * @param  resource  $handle
     * @param  Collection<int, Event>  $events
     * @param  array<string, mixed>  $filters
     */
    private function writeRegistrationsSection($handle, Collection $events, array $filters): void
    {
        $this->putCsvRow($handle, ['========================================================================================']);
        $this->putCsvRow($handle, ['PARTICIPANT REGISTRATIONS ROSTER']);
        $this->putCsvRow($handle, ['========================================================================================']);
        $this->putCsvRow($handle, ['Event Title', 'Student Full Name', 'Department', 'Course', 'Year Level', 'Status', 'Registered At', 'Fee Paid At']);

        foreach ($events as $event) {
            $this->reports->registrationsFor($event, $filters)->each(
                fn (EventRegistration $registration) => $this->putCsvRow($handle, [
                    $event->title,
                    $registration->student?->name,
                    $registration->student?->department,
                    $registration->student?->course,
                    $registration->student?->year_level,
                    ucfirst((string) $registration->status),
                    $registration->registered_at?->toDateTimeString(),
                    $registration->fee_paid_at?->toDateTimeString() ?? 'N/A',
                ]),
            );
        }

        $this->putCsvRow($handle, []);
    }

    /**
     * @param  resource  $handle
     * @param  Collection<int, Event>  $events
     * @param  array<string, mixed>  $filters
     */
    private function writeAttendanceSection($handle, Collection $events, array $filters): void
    {
        $this->putCsvRow($handle, ['========================================================================================']);
        $this->putCsvRow($handle, ['VERIFIED ATTENDANCE CHECK-IN LOGS']);
        $this->putCsvRow($handle, ['========================================================================================']);
        $this->putCsvRow($handle, ['Event Title', 'Student Full Name', 'Department', 'Checked-In Timestamp', 'Check-In Method']);

        foreach ($events as $event) {
            $this->reports->attendancesFor($event, $filters)->each(
                fn (Attendance $attendance) => $this->putCsvRow($handle, [
                    $event->title,
                    $attendance->student?->name,
                    $attendance->student?->department,
                    $attendance->checked_in_at?->toDateTimeString(),
                    $attendance->method,
                ]),
            );
        }

        $this->putCsvRow($handle, []);
    }

    /**
     * @param  resource  $handle
     * @param  Collection<int, Event>  $events
     * @param  array<string, mixed>  $filters
     */
    private function writeEvaluationSection($handle, Collection $events, array $filters): void
    {
        $this->putCsvRow($handle, ['========================================================================================']);
        $this->putCsvRow($handle, ['STUDENT EVALUATIONS & FEEDBACK SUMMARY']);
        $this->putCsvRow($handle, ['========================================================================================']);
        $evaluation = $this->reports->evaluationSummary($events, $filters);
        $this->putCsvRow($handle, ['Eligible Participants', 'Total Responses', 'Response Rate (%)', 'Average Rating (out of 5)']);
        $this->putCsvRow($handle, [
            $evaluation['eligible'],
            $evaluation['responses'],
            $evaluation['response_rate'].'%',
            $evaluation['average_rating'] !== null ? $evaluation['average_rating'].' / 5.0' : 'No ratings',
        ]);

        $this->putCsvRow($handle, []);
        $this->putCsvRow($handle, ['--- CRITERION AVERAGES ---']);
        $this->putCsvRow($handle, ['Event Title', 'Rating Criterion', 'Average Score (of 5)', 'Total Responses']);
        foreach ($evaluation['rating_questions'] as $question) {
            $this->putCsvRow($handle, [
                $question['event'],
                $question['question'],
                $question['average'].' / 5.0',
                $question['responses'],
            ]);
        }

        if ($evaluation['comments'] !== []) {
            $this->putCsvRow($handle, []);
            $this->putCsvRow($handle, ['--- STUDENT WRITTEN FEEDBACK ---']);
            $this->putCsvRow($handle, ['Event Title', 'Question Prompt', 'Student Feedback Comment', 'Submitted At']);
            foreach ($evaluation['comments'] as $comment) {
                $this->putCsvRow($handle, [
                    $comment['event'],
                    $comment['question'],
                    $comment['comment'],
                    $comment['submitted_at'] ?? 'N/A',
                ]);
            }
        }

        $this->putCsvRow($handle, []);
    }

    /**
     * @param  resource  $handle
     * @param  Collection<int, Event>  $events
     * @param  array<string, mixed>  $filters
     */
    private function writeSportsSection($handle, Collection $events, array $filters): void
    {
        /** @var Collection<int, SportEvent> $tournaments */
        $tournaments = $events->flatMap(fn (Event $event): Collection => $event->sportEvents)->values();

        if ($tournaments->isEmpty()) {
            return;
        }

        $this->putCsvRow($handle, ['SPORTS TOURNAMENTS']);
        $this->putCsvRow($handle, ['Event', 'Sport', 'Format', 'Bracket', 'Teams', 'Participants', 'Matches', 'Completed', 'Remaining', 'Champion']);

        foreach ($tournaments as $tournament) {
            $sport = $this->reports->sportReport($tournament, $filters);
            $this->putCsvRow($handle, [
                $tournament->event?->title,
                $sport['sport_type'],
                $sport['format'],
                $sport['bracket_format'] ?? '',
                $sport['teams_count'],
                $sport['participants_count'],
                $sport['matches_count'],
                $sport['completed_matches_count'],
                $sport['remaining_matches_count'],
                $sport['champion']['name'] ?? 'Not determined',
            ]);
        }

        $this->putCsvRow($handle, []);
    }

    /**
     * @param  resource  $handle
     * @param  Collection<int, Event>  $events
     */
    private function writeCulturalSection($handle, Collection $events): void
    {
        $disciplines = $events->flatMap(fn (Event $event): Collection => $event->culturalEvents)->values();

        if ($disciplines->isEmpty()) {
            return;
        }

        $this->putCsvRow($handle, ['========================================================================================']);
        $this->putCsvRow($handle, ['CULTURAL COMPETITION & SCORED RESULTS']);
        $this->putCsvRow($handle, ['========================================================================================']);
        $this->putCsvRow($handle, [
            'Event Title',
            'Discipline',
            'Venue',
            'Schedule',
            'Result',
            'Department',
            'Contestant / Performer',
            'Final Score',
            'Deductions',
            'Materials Submitted',
            'Points',
        ]);

        foreach ($disciplines as $discipline) {
            /** @var CulturalEvent $discipline */
            $discipline->loadMissing(['entries.scores']);
            if ($discipline->entries->isEmpty()) {
                $this->putCsvRow($handle, [
                    $discipline->event?->title,
                    $discipline->cultural_type,
                    $discipline->venue ?? 'Not set',
                    $discipline->schedule ?? 'Not set',
                    '—',
                    '—',
                    'No entries registered',
                    '—',
                    '—',
                    '—',
                    0,
                ]);
            } else {
                $sortedEntries = $discipline->entries->sortBy(
                    fn (CulturalEntry $e): mixed => $e->rank ?? ($e->final_score !== null ? 1000 - (float) $e->final_score : 9999)
                );
                foreach ($sortedEntries as $entry) {
                    $this->putCsvRow($handle, [
                        $discipline->event?->title,
                        $discipline->cultural_type,
                        $discipline->venue ?? 'Not set',
                        $discipline->schedule ?? 'Not set',
                        $entry->resultLabel($discipline),
                        $entry->department,
                        $entry->contestant_name,
                        $entry->final_score !== null ? number_format((float) $entry->final_score, 2) : 'No score recorded',
                        number_format((float) ($entry->deductions ?? 0), 2),
                        $entry->materials_submitted ? 'Yes' : 'No',
                        $entry->resultPoints($discipline),
                    ]);
                }
            }
        }

        $this->putCsvRow($handle, []);
    }

    /**
     * @param  resource  $handle
     */
    private function putCsvRow($handle, array $row): void
    {
        fputcsv($handle, array_map(
            fn ($value): mixed => is_string($value) && preg_match('/^[=+\-@\t\r]/', $value) === 1 ? "'".$value : $value,
            array_map(fn ($value): mixed => $value ?? '', $row),
        ));
    }
}
