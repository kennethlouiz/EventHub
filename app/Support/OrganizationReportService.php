<?php

namespace App\Support;

use App\Models\Attendance;
use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\CulturalScore;
use App\Models\EvaluationAnswer;
use App\Models\EvaluationQuestion;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\Student;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Assemble filtered reports from managed events and their loaded participation data.
 *
 * Use filteredEvents()/report entry points to satisfy relation/filter contracts.
 * Counts generally represent registrations or event/student pairs, not globally
 * distinct people. Dashboard and evaluation-section averages differ by design
 * in this implementation; see their method contracts and docs/business-rules.md.
 */
class OrganizationReportService
{
    public const PER_PAGE = 10;

    public function __construct(
        private readonly SportStandingsCalculator $standingsCalculator,
        private readonly DepartmentStandingsCalculator $deptCalculator = new DepartmentStandingsCalculator,
    ) {}

    /**
     * Build managed-event analytics with normalized filters and related sections.
     *
     * Filter keys follow ReportFilterRequest::filters(); entry points load the
     * relations needed by the in-memory aggregation helpers.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function dashboard(Organization $organization, array $filters): array
    {
        $allAccessibleEvents = Event::query()
            ->accessibleForDuty($organization, OfficerDuties::REPORTS)
            ->orderByDesc('start_datetime')
            ->get(['id', 'title', 'category', 'competition_kind']);
        $events = $this->filteredEventQuery($organization, $filters)
            ->with($this->reportRelations())
            ->get();
        $rows = $events
            ->map(fn (Event $event): array => $this->performanceRow($event, $filters));
        $sortedRows = $this->sortPerformanceRows($rows, $filters);
        $lastPage = max(1, (int) ceil($sortedRows->count() / self::PER_PAGE));
        $page = min((int) $filters['page'], $lastPage);
        $pageRows = $sortedRows
            ->forPage($page, self::PER_PAGE)
            ->values()
            ->all();
        $evaluation = $this->evaluationSummary($events, $filters);
        $summary = $this->dashboardSummary($rows);
        $summary['average_rating'] = $evaluation['average_rating'];

        return [
            'eventOptions' => $allAccessibleEvents
                ->map(fn (Event $event): array => ['id' => $event->id, 'title' => $event->title])
                ->values()
                ->all(),
            'filterOptions' => [
                'categories' => $this->categoryOptions($allAccessibleEvents),
                'statuses' => ['draft', 'published', 'ongoing', 'completed', 'cancelled'],
                'registration_statuses' => ['registered', 'waitlisted', 'cancelled'],
                'departments' => $this->departmentOptions($organization),
                'sorts' => [
                    'title',
                    'category',
                    'start_datetime',
                    'status',
                    'registrations',
                    'confirmed',
                    'eligible',
                    'attended',
                    'attendance_rate',
                    'evaluation_response_rate',
                    'average_rating',
                ],
            ],
            'summary' => $summary,
            'registration' => $this->registrationSummary($events, $filters),
            'attendance' => $this->attendanceSummary($events, $filters),
            'evaluation' => $evaluation,
            'eventPerformance' => [
                'data' => $pageRows,
                'current_page' => $page,
                'last_page' => $lastPage,
                'per_page' => self::PER_PAGE,
                'total' => $sortedRows->count(),
                'from' => $pageRows === [] ? null : (($page - 1) * self::PER_PAGE) + 1,
                'to' => $pageRows === [] ? null : (($page - 1) * self::PER_PAGE) + count($pageRows),
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return Collection<int, array<string, mixed>>
     */
    public function dashboardRows(Organization $organization, array $filters): Collection
    {
        return $this->filteredEventQuery($organization, $filters)
            ->with($this->reportRelations())
            ->get()
            ->map(fn (Event $event): array => $this->performanceRow($event, $filters))
            ->pipe(fn (Collection $rows): Collection => $this->sortPerformanceRows($rows, $filters));
    }

    /**
     * Filtered events with all report relations eager loaded.
     *
     * @param  array<string, mixed>  $filters
     * @return Collection<int, Event>
     */
    public function filteredEvents(Organization $organization, array $filters): Collection
    {
        return $this->filteredEventQuery($organization, $filters)
            ->with($this->reportRelations())
            ->orderByDesc('start_datetime')
            ->get();
    }

    /**
     * @return array<string, mixed>
     */
    public function eventReport(Event $event, array $filters = []): array
    {
        $event->load($this->reportRelations());
        $filters = [...$this->emptyParticipantFilters(), ...$filters];
        $performance = $this->performanceRow($event, $filters);

        return [
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
                'description' => $event->description,
                'category' => $event->category,
                'competition_kind' => $event->competition_kind,
                'status' => $event->status,
                'venue' => $event->venue,
                'organization' => $event->organization?->name,
                'start_datetime' => $event->start_datetime?->toIso8601String(),
                'end_datetime' => $event->end_datetime?->toIso8601String(),
                'schedule_mode' => $event->schedule_mode,
                'schedule_days' => $event->scheduleDaysPayload(),
                'schedule_description' => $event->scheduleDescription(),
            ],
            'summary' => [
                'confirmed' => $performance['confirmed'],
                'eligible' => $performance['eligible'],
                'attended' => $performance['attended'],
                'attendance_rate' => $performance['attendance_rate'],
                'evaluation_responses' => $performance['evaluation_responses'],
                'evaluation_response_rate' => $performance['evaluation_response_rate'],
                'average_rating' => $performance['average_rating'],
            ],
            'registration' => $this->registrationSummary(collect([$event]), $filters),
            'attendance' => $this->attendanceSummary(collect([$event]), $filters),
            'demographics' => $this->demographics($event, $filters),
            'evaluation' => $this->evaluationSummary(collect([$event]), $filters),
            'sports' => $event->sportEvents
                ->map(fn (SportEvent $sportEvent): array => $this->sportReport($sportEvent, $filters))
                ->values()
                ->all(),
            'overall_department_standings' => ($event->sportEvents->isNotEmpty() || $event->culturalEvents->isNotEmpty())
                ? $this->deptCalculator->calculateForEvent($event)
                : null,
            'cultural' => $this->culturalReport($event, $filters),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function filteredEventQuery(Organization $organization, array $filters): Builder
    {
        Event::syncLifecycleStatuses();

        return Event::query()
            ->accessibleForDuty($organization, OfficerDuties::REPORTS)
            ->when($filters['event_id'], fn (Builder $query, int $eventId): Builder => $query->whereKey($eventId))
            ->when($filters['category'], function (Builder $query, string $category): void {
                $query->where(function (Builder $query) use ($category): void {
                    $query->where('category', $category)
                        ->orWhere('competition_kind', $category);
                });
            })
            ->when($filters['status'], fn (Builder $query, string $status): Builder => $query->where('status', $status))
            ->when($filters['date_from'], fn (Builder $query, string $date): Builder => $query->whereDate('start_datetime', '>=', $date))
            ->when($filters['date_to'], fn (Builder $query, string $date): Builder => $query->whereDate('start_datetime', '<=', $date))
            ->when($filters['search'], function (Builder $query, string $search): void {
                $query->where(function (Builder $query) use ($search): void {
                    $query->where('title', 'like', "%{$search}%")
                        ->orWhere('venue', 'like', "%{$search}%");
                });
            })
            ->when(
                $filters['registration_status'],
                fn (Builder $query): Builder => $query->whereHas(
                    'registrations',
                    fn (Builder $registrationQuery): Builder => $this->applyRegistrationFilters($registrationQuery, $filters),
                ),
            );
    }

    /**
     * @return array<int|string, mixed>
     */
    private function reportRelations(): array
    {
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
     * Count one event's filtered registrations, unique attendees and responses.
     *
     * Registered/waitlisted students form the eligible denominator. Ratings use
     * the selected students' rating answers, not a mean of participant means.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function performanceRow(Event $event, array $filters): array
    {
        $registrations = $this->registrationsFor($event, $filters);
        $confirmed = $registrations->where('status', 'registered')->pluck('student_id')->unique()->count();
        $eligibleStudentIds = $registrations
            ->whereIn('status', ['registered', 'waitlisted'])
            ->pluck('student_id')
            ->unique();
        $attendedStudentIds = $this->attendancesFor($event, $filters)
            ->pluck('student_id')
            ->unique();
        $responses = $event->evaluationForm?->responses
            ->whereIn('student_id', $eligibleStudentIds)
            ->pluck('student_id')
            ->unique()
            ->count() ?? 0;
        $ratingAnswers = $this->ratingAnswers($event, $eligibleStudentIds);

        return [
            'id' => $event->id,
            'title' => $event->title,
            'category' => $event->category,
            'competition_kind' => $event->competition_kind,
            'start_datetime' => $event->start_datetime?->toIso8601String(),
            'end_datetime' => $event->end_datetime?->toIso8601String(),
            'schedule_mode' => $event->schedule_mode,
            'schedule_days' => $event->scheduleDaysPayload(),
            'schedule_description' => $event->scheduleDescription(),
            'status' => $event->status,
            'registrations' => $registrations->count(),
            'confirmed' => $confirmed,
            'eligible' => $eligibleStudentIds->count(),
            'attended' => $attendedStudentIds->count(),
            'attendance_rate' => $this->percentage($attendedStudentIds->count(), $eligibleStudentIds->count()),
            'evaluation_responses' => $responses,
            'evaluation_response_rate' => $this->percentage($responses, $eligibleStudentIds->count()),
            'average_rating' => $ratingAnswers->isEmpty() ? null : round((float) $ratingAnswers->avg('answer_rating'), 2),
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $rows
     * @param  array<string, mixed>  $filters
     * @return Collection<int, array<string, mixed>>
     */
    private function sortPerformanceRows(Collection $rows, array $filters): Collection
    {
        $sort = (string) $filters['sort'];
        $descending = $filters['direction'] === 'desc';

        return $rows
            ->sortBy(
                fn (array $row): int|float|string => $row[$sort] ?? '',
                SORT_NATURAL | SORT_FLAG_CASE,
                $descending,
            )
            ->values();
    }

    /**
     * Sum event metrics and average the non-null per-event rating averages.
     *
     * The attendee total counts an attendee once per event, not once globally.
     * This dashboard mean is unweighted across events; evaluationSummary() uses
     * answer-count weighting and can therefore show a different average.
     *
     * @param  Collection<int, array<string, mixed>>  $rows
     * @return array<string, int|float|null>
     */
    private function dashboardSummary(Collection $rows): array
    {
        $eligible = (int) $rows->sum('eligible');
        $attended = (int) $rows->sum('attended');
        $responses = (int) $rows->sum('evaluation_responses');
        $ratingRows = $rows->whereNotNull('average_rating');

        return [
            'managed_events' => $rows->count(),
            'total_registrations' => (int) $rows->sum('registrations'),
            'confirmed_registrations' => (int) $rows->sum('confirmed'),
            'eligible_registrations' => $eligible,
            'distinct_attendees' => $attended,
            'attendance_rate' => $this->percentage($attended, $eligible),
            'evaluation_responses' => $responses,
            'evaluation_response_rate' => $this->percentage($responses, $eligible),
            'average_rating' => $ratingRows->isEmpty() ? null : round((float) $ratingRows->avg('average_rating'), 2),
        ];
    }

    /**
     * Summarize registration rows; attended deduplicates students across events.
     *
     * This cross-event attended figure differs from attendanceSummary(), whose
     * total sums unique students within each event.
     *
     * @param  Collection<int, Event>  $events
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function registrationSummary(Collection $events, array $filters): array
    {
        $registrations = $events->flatMap(
            fn (Event $event): Collection => $this->registrationsFor($event, $filters),
        );

        return [
            'total' => $registrations->count(),
            'confirmed' => $registrations->where('status', 'registered')->count(),
            'waitlisted' => $registrations->where('status', 'waitlisted')->count(),
            'cancelled' => $registrations->where('status', 'cancelled')->count(),
            'fee_paid' => $registrations->whereNotNull('fee_paid_at')->count(),
            'attended' => $events
                ->flatMap(fn (Event $event): Collection => $this->attendancesFor($event, $filters)->pluck('student_id'))
                ->map(fn ($studentId): int => (int) $studentId)
                ->unique()
                ->filter()
                ->count(),
            'status_distribution' => collect(['registered', 'waitlisted', 'cancelled'])
                ->map(fn (string $status): array => [
                    'label' => match ($status) {
                        'registered' => 'Confirmed',
                        'waitlisted' => 'Waitlisted',
                        default => 'Cancelled',
                    },
                    'status' => $status,
                    'total' => $registrations->where('status', $status)->count(),
                ])
                ->all(),
            'departments' => $this->breakdown(
                $registrations,
                fn (EventRegistration $registration): ?string => $registration->student?->department,
            ),
        ];
    }

    /**
     * Aggregate event/student participation, retaining daily attendance trends.
     *
     * No-shows are clamped at zero. Multiple session check-ins do not multiply
     * an event's attendee count; daily trends deduplicate date/event/student.
     *
     * @param  Collection<int, Event>  $events
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function attendanceSummary(Collection $events, array $filters): array
    {
        $byEvent = $events->map(function (Event $event) use ($filters): array {
            $eligible = $this->registrationsFor($event, $filters)
                ->whereIn('status', ['registered', 'waitlisted'])
                ->pluck('student_id')
                ->unique()
                ->count();
            $attended = $this->attendancesFor($event, $filters)
                ->pluck('student_id')
                ->unique()
                ->count();

            return [
                'event_id' => $event->id,
                'event' => $event->title,
                'eligible' => $eligible,
                'attended' => $attended,
                'no_shows' => max(0, $eligible - $attended),
                'attendance_rate' => $this->percentage($attended, $eligible),
            ];
        })->values();
        $attendanceRecords = $events->flatMap(
            fn (Event $event): Collection => $this->attendancesFor($event, $filters)
                ->map(fn (Attendance $attendance): array => [
                    'key' => "{$attendance->event_id}:{$attendance->student_id}",
                    'date' => $attendance->checked_in_at?->toDateString(),
                ]),
        );

        return [
            'distinct_attendees' => (int) $byEvent->sum('attended'),
            'no_shows' => (int) $byEvent->sum('no_shows'),
            'by_event' => $byEvent->all(),
            'trend' => $attendanceRecords
                ->filter(fn (array $attendance): bool => $attendance['date'] !== null)
                ->unique(fn (array $attendance): string => $attendance['date'].':'.$attendance['key'])
                ->groupBy('date')
                ->map(fn (Collection $records, string $date): array => [
                    'date' => $date,
                    'attended' => $records->count(),
                ])
                ->sortKeys()
                ->values()
                ->all(),
        ];
    }

    /**
     * Summarize eligible responses and answered rating/text questions.
     *
     * Question means are rounded to two decimals, then weighted by answer count
     * for this section's overall mean. No ratings yields null, not zero.
     *
     * @param  Collection<int, Event>  $events
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function evaluationSummary(Collection $events, array $filters): array
    {
        $eligible = 0;
        $responseCount = 0;
        $questionRows = collect();
        $comments = collect();

        foreach ($events as $event) {
            $eligibleStudentIds = $this->registrationsFor($event, $filters)
                ->whereIn('status', ['registered', 'waitlisted'])
                ->pluck('student_id')
                ->unique();
            $eligible += $eligibleStudentIds->count();
            $responseCount += $event->evaluationForm?->responses
                ->whereIn('student_id', $eligibleStudentIds)
                ->pluck('student_id')
                ->unique()
                ->count() ?? 0;

            foreach ($event->evaluationForm?->questions ?? collect() as $question) {
                $answers = $question->answers
                    ->whereIn('response.student_id', $eligibleStudentIds);

                if ($question->type === EvaluationQuestion::TYPE_RATING) {
                    $ratings = $answers
                        ->filter(fn (EvaluationAnswer $answer): bool => $answer->answer_rating >= 1 && $answer->answer_rating <= 5);

                    if ($ratings->isNotEmpty()) {
                        $questionRows->push([
                            'question_id' => $question->id,
                            'event_id' => $event->id,
                            'event' => $event->title,
                            'question' => $question->question_text,
                            'average' => round((float) $ratings->avg('answer_rating'), 2),
                            'responses' => $ratings->count(),
                            'distribution' => collect(range(1, 5))
                                ->mapWithKeys(fn (int $rating): array => [
                                    (string) $rating => $ratings->where('answer_rating', $rating)->count(),
                                ])
                                ->all(),
                        ]);
                    }
                }

                if ($question->type === EvaluationQuestion::TYPE_TEXT) {
                    foreach ($answers as $answer) {
                        $text = trim((string) $answer->answer_text);

                        if ($text !== '') {
                            $comments->push([
                                'event_id' => $event->id,
                                'event' => $event->title,
                                'question' => $question->question_text,
                                'comment' => $text,
                                'submitted_at' => $answer->response?->submitted_at?->toIso8601String(),
                            ]);
                        }
                    }
                }
            }
        }

        $ratingResponseCount = (int) $questionRows->sum('responses');
        $overallAverage = $ratingResponseCount === 0
            ? null
            : round(
                (float) $questionRows->sum(
                    fn (array $question): float => $question['average'] * $question['responses'],
                ) / $ratingResponseCount,
                2,
            );

        return [
            'eligible' => $eligible,
            'responses' => $responseCount,
            'response_rate' => $this->percentage($responseCount, $eligible),
            'average_rating' => $overallAverage,
            'rating_questions' => $questionRows->values()->all(),
            'highest_rated' => $questionRows->sortByDesc('average')->first(),
            'lowest_rated' => $questionRows->sortBy('average')->first(),
            'comments' => $comments->sortByDesc('submitted_at')->values()->all(),
        ];
    }

    /**
     * @return array<string, list<array{label: string, total: int}>>
     */
    public function demographics(Event $event, array $filters = []): array
    {
        $registrations = $this->registrationsFor($event, $filters)
            ->whereIn('status', ['registered', 'waitlisted']);

        return [
            'departments' => $this->breakdown(
                $registrations,
                fn (EventRegistration $registration): ?string => $registration->student?->department,
            ),
            'courses' => $this->breakdown(
                $registrations,
                fn (EventRegistration $registration): ?string => $registration->student?->course,
            ),
            'year_levels' => $this->breakdown(
                $registrations,
                fn (EventRegistration $registration): ?string => $registration->student?->year_level,
            ),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function sportReport(SportEvent $sportEvent, array $filters = []): array
    {
        $teams = $sportEvent->teams
            ->when(
                $filters['department'] ?? null,
                fn (Collection $teams, string $department): Collection => $teams->filter(
                    fn ($team): bool => Departments::resolveCode($team->department) === Departments::resolveCode($department)
                        || $team->students->contains(
                            fn ($student): bool => Departments::resolveCode($student->department) === Departments::resolveCode($department),
                        ),
                ),
            )
            ->values();
        $teamIds = $teams->pluck('id');
        $matches = $sportEvent->matches
            ->when(
                $filters['department'] ?? null,
                fn (Collection $matches): Collection => $matches->filter(
                    fn (SportMatch $match): bool => $teamIds->contains($match->home_team_id)
                        || $teamIds->contains($match->away_team_id),
                ),
            )
            ->sortBy([
                ['scheduled_at', 'asc'],
                ['round', 'asc'],
                ['id', 'asc'],
            ])->values();
        $standings = $this->standingsCalculator->calculate(
            $teams,
            $matches,
            $sportEvent->win_points ?? 3,
            $sportEvent->draw_points ?? 1,
            $sportEvent->loss_points ?? 0,
            $sportEvent->tie_breakers,
        );

        return [
            'id' => $sportEvent->id,
            'sport_type' => $sportEvent->sport_type,
            'format' => $sportEvent->format,
            'bracket_format' => $sportEvent->bracket_format,
            'teams_count' => $teams->count(),
            'participants_count' => $teams
                ->flatMap(fn ($team): Collection => $team->students)
                ->pluck('id')
                ->unique()
                ->count(),
            'matches_count' => $matches->count(),
            'completed_matches_count' => $matches->where('status', SportMatch::STATUS_COMPLETED)->count(),
            'remaining_matches_count' => $matches
                ->whereNotIn('status', [SportMatch::STATUS_COMPLETED, SportMatch::STATUS_CANCELLED])
                ->count(),
            'champion' => $sportEvent->champion === null || ($teamIds->isNotEmpty() && ! $teamIds->contains($sportEvent->champion->id)) ? null : [
                'id' => $sportEvent->champion->id,
                'name' => $sportEvent->champion->name,
                'department' => $sportEvent->champion->department,
            ],
            'teams' => $teams
                ->map(fn ($team): array => [
                    'id' => $team->id,
                    'name' => $team->name,
                    'department' => $team->department,
                    'seed' => $team->seed,
                    'qualification_status' => $team->qualification_status,
                    'roster' => $team->students
                        ->map(fn ($student): array => [
                            'id' => $student->id,
                            'name' => $student->name,
                            'department' => $student->department,
                            'course' => $student->course,
                            'year_level' => $student->year_level,
                        ])
                        ->values()
                        ->all(),
                ])
                ->values()
                ->all(),
            'standings' => $standings,
            'matches' => $matches
                ->map(fn (SportMatch $match): array => [
                    'id' => $match->id,
                    'round' => $match->round,
                    'phase' => $match->phase,
                    'scheduled_at' => $match->scheduled_at?->toIso8601String(),
                    'venue' => $match->venue,
                    'status' => $match->status,
                    'home_team' => $match->homeTeam === null ? null : [
                        'id' => $match->homeTeam->id,
                        'name' => $match->homeTeam->name,
                    ],
                    'away_team' => $match->awayTeam === null ? null : [
                        'id' => $match->awayTeam->id,
                        'name' => $match->awayTeam->name,
                    ],
                    'home_score' => $match->home_score,
                    'away_score' => $match->away_score,
                    'score_details' => $match->score_details,
                    'result_type' => $match->result_type,
                    'winner_team_id' => $match->winnerTeamId(),
                ])
                ->all(),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{
     *     scored_results_available: bool,
     *     message: string,
     *     disciplines: list<array<string, mixed>>
     * }
     */
    public function culturalReport(Event $event, array $filters = []): array
    {
        $departmentFilter = $filters['department'] ?? null;

        $disciplines = $event->culturalEvents
            ->map(function (CulturalEvent $culturalEvent) use ($departmentFilter): array {
                $entries = $culturalEvent->entries
                    ->when($departmentFilter !== null, function (Collection $entries) use ($departmentFilter) {
                        return $entries->filter(fn (CulturalEntry $entry): bool => Departments::resolveCode($entry->department) === Departments::resolveCode($departmentFilter)
                        );
                    })
                    ->sortBy(function (CulturalEntry $entry): mixed {
                        return $entry->rank ?? ($entry->final_score !== null ? 1000 - (float) $entry->final_score : 9999);
                    })
                    ->values();

                $entriesData = $entries->map(function (CulturalEntry $entry) use ($culturalEvent): array {
                    return [
                        'id' => $entry->id,
                        'department' => $entry->department,
                        'department_label' => Departments::label($entry->department),
                        'contestant_name' => $entry->contestant_name,
                        'entry_number' => $entry->entry_number,
                        'materials_submitted' => (bool) $entry->materials_submitted,
                        'deductions' => (float) ($entry->deductions ?? 0),
                        'deduction_details' => $entry->deduction_details,
                        'final_score' => $entry->final_score !== null ? (float) $entry->final_score : null,
                        'rank' => $culturalEvent->isFinalized() ? $entry->rank : null,
                        'participation_status' => $entry->participation_status,
                        'result_label' => $entry->resultLabel($culturalEvent),
                        'points' => $entry->resultPoints($culturalEvent),
                        'notes' => $entry->notes,
                        'students' => $entry->students->map(fn (Student $student): array => [
                            'id' => $student->id,
                            'name' => $student->name,
                            'student_number' => $student->student_number,
                            'department' => $student->department,
                        ])->values()->all(),
                        'scores' => $entry->scores->map(fn (CulturalScore $score): array => [
                            'id' => $score->id,
                            'judge_name' => $score->judge_name,
                            'criteria_scores' => $score->criteria_scores,
                            'subtotal' => (float) $score->subtotal,
                            'deductions' => (float) $score->deductions,
                            'total_score' => (float) $score->total_score,
                            'remarks' => $score->remarks,
                        ])->values()->all(),
                    ];
                })->all();

                $hasScored = $culturalEvent->isFinalized() || collect($entriesData)->contains(
                    fn (array $entry): bool => $entry['final_score'] !== null || $entry['rank'] !== null || ! empty($entry['scores'])
                );

                return [
                    'id' => $culturalEvent->id,
                    'cultural_type' => $culturalEvent->cultural_type,
                    'cultural_type_label' => str($culturalEvent->cultural_type)->replace('_', ' ')->title()->toString(),
                    'venue' => $culturalEvent->venue,
                    'schedule' => $culturalEvent->schedule,
                    'entries_count' => count($entriesData),
                    'is_finalized' => $culturalEvent->isFinalized(),
                    'has_scored_results' => $hasScored,
                    'entries' => $entriesData,
                ];
            })
            ->values()
            ->all();

        $hasAnyScoredResults = collect($disciplines)->contains(fn (array $d): bool => $d['has_scored_results']);

        $message = match (true) {
            $hasAnyScoredResults => 'Cultural placements, participation outcomes, points, and supporting scores.',
            $disciplines !== [] => 'Cultural disciplines are registered for this event. Confirm participation and finalize the top three to publish results.',
            default => 'No cultural disciplines recorded for this event.',
        };

        return [
            'scored_results_available' => $hasAnyScoredResults,
            'message' => $message,
            'disciplines' => $disciplines,
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return Collection<int, EventRegistration>
     */
    public function registrationsFor(Event $event, array $filters): Collection
    {
        return $event->registrations
            ->when(
                $filters['registration_status'] ?? null,
                fn (Collection $registrations, string $status): Collection => $registrations->where('status', $status),
            )
            ->when(
                $filters['department'] ?? null,
                fn (Collection $registrations, string $department): Collection => $registrations
                    ->filter(fn (EventRegistration $registration): bool => Departments::resolveCode($registration->student?->department) === Departments::resolveCode($department)),
            )
            ->values();
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return Collection<int, Attendance>
     */
    public function attendancesFor(Event $event, array $filters): Collection
    {
        $hasParticipantFilter = ($filters['registration_status'] ?? null) !== null
            || ($filters['department'] ?? null) !== null;
        $studentIds = $hasParticipantFilter
            ? $this->registrationsFor($event, $filters)->pluck('student_id')->unique()
            : collect();

        return $event->attendances
            ->when(
                $hasParticipantFilter,
                fn (Collection $attendances): Collection => $attendances->whereIn('student_id', $studentIds),
            )
            ->values();
    }

    /**
     * @param  Collection<int, int>  $eligibleStudentIds
     * @return Collection<int, EvaluationAnswer>
     */
    private function ratingAnswers(Event $event, Collection $eligibleStudentIds): Collection
    {
        return ($event->evaluationForm?->questions ?? collect())
            ->where('type', EvaluationQuestion::TYPE_RATING)
            ->flatMap(fn (EvaluationQuestion $question): Collection => $question->answers)
            ->whereIn('response.student_id', $eligibleStudentIds)
            ->filter(fn (EvaluationAnswer $answer): bool => $answer->answer_rating >= 1 && $answer->answer_rating <= 5)
            ->values();
    }

    /**
     * @param  Builder<EventRegistration>  $query
     * @param  array<string, mixed>  $filters
     * @return Builder<EventRegistration>
     */
    private function applyRegistrationFilters(Builder $query, array $filters): Builder
    {
        return $query
            ->when(
                $filters['registration_status'],
                fn (Builder $query, string $status): Builder => $query->where('status', $status),
            )
            ->when(
                $filters['department'],
                fn (Builder $query, string $department): Builder => $query->whereHas(
                    'student',
                    fn (Builder $studentQuery): Builder => $studentQuery->whereIn('department', Departments::storedValues($department)),
                ),
            );
    }

    /**
     * @param  Collection<int, EventRegistration>  $registrations
     * @param  callable(EventRegistration): ?string  $value
     * @return list<array{label: string, total: int}>
     */
    private function breakdown(Collection $registrations, callable $value): array
    {
        return $registrations
            ->groupBy(fn (EventRegistration $registration): string => $value($registration) ?: 'Unspecified')
            ->map(fn (Collection $group, string $label): array => [
                'label' => $label,
                'total' => $group->count(),
            ])
            ->sortByDesc('total')
            ->values()
            ->all();
    }

    /**
     * @param  Collection<int, Event>  $events
     * @return list<array{value: string, label: string}>
     */
    private function categoryOptions(Collection $events): array
    {
        return $events
            ->flatMap(fn (Event $event): array => array_filter([
                $event->category => ucfirst((string) $event->category),
                $event->competition_kind => $event->competition_kind === null
                    ? null
                    : str($event->competition_kind)->replace('_', ' ')->title()->toString(),
            ]))
            ->map(fn (string $label, string $value): array => [
                'value' => $value,
                'label' => $label,
            ])
            ->values()
            ->all();
    }

    /**
     * @return list<string>
     */
    private function departmentOptions(Organization $organization): array
    {
        return Departments::codes();
    }

    /**
     * @return array{registration_status: null, department: null}
     */
    private function emptyParticipantFilters(): array
    {
        return [
            'registration_status' => null,
            'department' => null,
        ];
    }

    /**
     * Return a one-decimal percentage, or zero for a zero denominator.
     */
    private function percentage(int $numerator, int $denominator): float
    {
        return $denominator === 0
            ? 0.0
            : round(($numerator / $denominator) * 100, 1);
    }
}
