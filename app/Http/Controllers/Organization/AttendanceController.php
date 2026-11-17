<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\AttendanceSessionResource;
use App\Http\Resources\EventResource;
use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\Organization;
use App\Support\CourseCatalog;
use App\Support\Departments;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AttendanceController extends Controller
{
    /**
     * QR attendance hub: pick an event, manage sessions, and scan.
     */
    public function index(Request $request): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Event::syncLifecycleStatuses();

        $events = Event::query()
            ->accessibleForDuty($organization, OfficerDuties::ATTENDANCE)
            ->where('attendance_required', true)
            ->whereIn('status', ['published', 'ongoing', 'completed'])
            ->withCount([
                'attendanceSessions',
                'registrations' => fn ($query) => $query->whereIn('status', ['registered', 'waitlisted']),
                'attendances',
            ])
            ->with([
                'openAttendanceSession',
            ])
            ->orderByDesc('start_datetime')
            ->get(['id', 'organization_id', 'title', 'status', 'schedule_mode', 'start_datetime', 'end_datetime', 'attendance_required', 'category', 'competition_kind', 'venue']);

        $selectedEventId = $request->has('event') && $request->integer('event')
            ? $request->integer('event')
            : null;

        $selectedEvent = null;
        $sessionState = $this->emptySessionState();

        if ($selectedEventId) {
            $event = $this->loadAttendanceEvent($organization, $selectedEventId);

            Gate::forUser($organization)->authorize('view', $event);

            $selectedEvent = (new EventResource($event))->resolve();
            $sessionState = $this->sessionState($event, $request->integer('session') ?: null);
        }

        return Inertia::render('organization/attendance', [
            'events' => $events->map(fn (Event $event) => [
                'id' => $event->id,
                'title' => $event->title,
                'status' => $event->status,
                'schedule_mode' => $event->schedule_mode,
                'schedule_days' => $event->scheduleDaysPayload(),
                'start_datetime' => optional($event->start_datetime)->toIso8601String(),
                'end_datetime' => optional($event->end_datetime)->toIso8601String(),
                'category' => $event->category,
                'competition_kind' => $event->competition_kind,
                'venue' => $event->venue,
                'sessions_count' => (int) $event->attendance_sessions_count,
                'registered_count' => (int) $event->registrations_count,
                'attendances_count' => (int) $event->attendances_count,
                'has_open_session' => $event->openAttendanceSession !== null,
                'open_session_name' => $event->openAttendanceSession?->displayName(),
                'has_concluded' => $event->hasConcluded(),
            ])->values()->all(),
            'selectedEventId' => $selectedEventId,
            'selectedEvent' => $selectedEvent,
            ...$sessionState,
        ]);
    }

    /**
     * QR attendance inside the event workspace.
     */
    public function showForEvent(Request $request, Event $event): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Event::syncLifecycleStatuses();

        Gate::forUser($organization)->authorize('view', $event);
        abort_unless($event->attendance_required, 403, 'Attendance is not required for this event.');

        $event->load([
            'organization',
            'collaborators',
            'sportEvents',
            'culturalEvents',
            'attendanceSessions' => fn ($query) => $query->withCount('attendances'),
        ])->loadCount([
            'registrations' => fn ($query) => $query->whereIn('status', ['registered', 'waitlisted']),
            'attendances',
        ]);

        return Inertia::render('organization/events/attendance', [
            'event' => new EventResource($event),
            ...$this->sessionState($event, $request->integer('session') ?: null),
        ]);
    }

    /**
     * Download attendance records as CSV or PDF with customizable filters.
     */
    public function export(Request $request, ?Event $event = null): StreamedResponse|SymfonyResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        if ($event === null) {
            $eventId = $request->integer('event');
            abort_unless($eventId > 0, 404, 'Event not found.');
            $event = Event::query()->accessibleForDuty($organization, OfficerDuties::ATTENDANCE)->findOrFail($eventId);
        } else {
            Gate::forUser($organization)->authorize('view', $event);
        }

        abort_unless($event->attendance_required, 403, 'Attendance is not required for this event.');

        $sessionId = $request->integer('session') ?: null;
        $session = null;
        if ($sessionId) {
            $session = $event->attendanceSessions()->findOrFail($sessionId);
        }

        $query = Attendance::query()
            ->where('attendances.event_id', $event->id)
            ->join('students', 'students.id', '=', 'attendances.student_id')
            ->join('attendance_sessions', 'attendance_sessions.id', '=', 'attendances.attendance_session_id')
            ->with(['student:id,name,student_number,department,course,year_level,section', 'session.event'])
            ->orderBy('attendance_sessions.name')
            ->orderBy('students.department')
            ->orderBy('students.year_level')
            ->orderBy('students.section')
            ->orderBy('students.name')
            ->select('attendances.*');

        if ($session !== null) {
            $query->where('attendances.attendance_session_id', $session->id);
        }

        $departmentFilter = trim((string) $request->query('department', ''));
        $courseFilter = trim((string) $request->query('course', ''));
        $yearFilter = trim((string) $request->query('year_level', ''));
        $sectionFilter = trim((string) $request->query('section', ''));
        $attendanceStatusFilter = strtolower(trim((string) $request->query('attendance_status', 'all')));
        $sortBy = strtolower(trim((string) $request->query('sort', 'class')));
        $searchFilter = trim((string) $request->query('search', ''));
        $includeSignature = ! $request->has('include_signature') || $request->boolean('include_signature');
        $format = strtolower((string) $request->query('format', 'csv'));

        $attendances = $query->get()->filter(function (Attendance $attendance) use (
            $departmentFilter,
            $courseFilter,
            $yearFilter,
            $sectionFilter,
            $attendanceStatusFilter,
            $searchFilter,
        ): bool {
            $student = $attendance->student;
            $status = $attendance->status ?? Attendance::STATUS_CHECKED_IN;

            if ($attendanceStatusFilter === Attendance::STATUS_CHECKED_IN && $status !== Attendance::STATUS_CHECKED_IN) {
                return false;
            }
            if ($attendanceStatusFilter === Attendance::STATUS_LATE && $status !== Attendance::STATUS_LATE) {
                return false;
            }

            if ($departmentFilter !== '' && strtolower($departmentFilter) !== 'all') {
                $studentDept = trim((string) ($student?->department ?? ''));
                $targetCode = Departments::resolveCode($departmentFilter);
                $studentCode = Departments::resolveCode($studentDept);

                $matchesDept = strcasecmp($studentDept, $departmentFilter) === 0
                    || ($targetCode !== null && $studentCode === $targetCode);

                if (! $matchesDept) {
                    return false;
                }
            }

            if ($courseFilter !== '' && strtolower($courseFilter) !== 'all') {
                $rawCourse = trim((string) ($student?->course ?? ''));
                if ($courseFilter === '__no_course__') {
                    if ($rawCourse !== '') {
                        return false;
                    }
                } else {
                    $resolvedStudentCourse = CourseCatalog::resolve($rawCourse);
                    $resolvedFilterCourse = CourseCatalog::resolve($courseFilter);
                    $studentCourseCode = $resolvedStudentCourse['code'] ?? $rawCourse;
                    $filterCourseCode = $resolvedFilterCourse['code'] ?? $courseFilter;

                    $matchesCourse = strcasecmp($rawCourse, $courseFilter) === 0
                        || strcasecmp((string) $studentCourseCode, (string) $filterCourseCode) === 0
                        || strcasecmp((string) ($resolvedStudentCourse['name'] ?? ''), $courseFilter) === 0;

                    if (! $matchesCourse) {
                        return false;
                    }
                }
            }

            if ($yearFilter !== '' && strtolower($yearFilter) !== 'all') {
                $studentYear = trim((string) ($student?->year_level ?? ''));
                if (strcasecmp($studentYear, $yearFilter) !== 0) {
                    return false;
                }
            }

            if ($sectionFilter !== '' && strtolower($sectionFilter) !== 'all') {
                $studentSection = trim((string) ($student?->section ?? ''));
                if (strcasecmp($studentSection, $sectionFilter) !== 0) {
                    return false;
                }
            }

            if ($searchFilter !== '') {
                $resolvedCourse = CourseCatalog::resolve($student?->course);
                $haystack = strtolower(implode(' ', [
                    $student?->name ?? '',
                    $student?->student_number ?? '',
                    $student?->department ?? '',
                    $student?->course ?? '',
                    $resolvedCourse['code'] ?? '',
                    $resolvedCourse['name'] ?? '',
                    $student?->year_level ?? '',
                    $student?->section ?? '',
                    $attendance->statusLabel(),
                ]));

                if (! str_contains($haystack, strtolower($searchFilter))) {
                    return false;
                }
            }

            return true;
        })->values();

        $attendances = match ($sortBy) {
            'name_asc' => $attendances->sortBy(fn (Attendance $a) => strtolower((string) ($a->student?->name ?? '')))->values(),
            'name_desc' => $attendances->sortByDesc(fn (Attendance $a) => strtolower((string) ($a->student?->name ?? '')))->values(),
            'time_asc' => $attendances->sortBy(fn (Attendance $a) => $a->checked_in_at?->timestamp ?? 0)->values(),
            'time_desc' => $attendances->sortByDesc(fn (Attendance $a) => $a->checked_in_at?->timestamp ?? 0)->values(),
            'status' => $attendances->sortBy(fn (Attendance $a) => ($a->isLate() ? '1_' : '0_').strtolower((string) ($a->student?->name ?? '')))->values(),
            default => $attendances,
        };

        $baseFilename = Str::slug($event->title)
            .($session ? '-'.Str::slug($session->name) : '')
            .'-attendance-'.now()->format('Y-m-d');

        if ($format === 'pdf') {
            return Pdf::loadView('reports.attendance-list', [
                'organization' => $organization,
                'event' => $event,
                'session' => $session,
                'attendances' => $attendances->map(function (Attendance $attendance): array {
                    $course = CourseCatalog::resolve($attendance->student?->course);

                    return [
                        'session_name' => $attendance->session?->displayName() ?? 'Session',
                        'name' => $attendance->student?->name ?? '—',
                        'student_number' => $attendance->student?->student_number ?? '—',
                        'department' => $attendance->student?->department ?? '—',
                        'course_code' => $course['code'] ?? $attendance->student?->course ?? '—',
                        'course_name' => $course['name'] ?? $attendance->student?->course ?? '—',
                        'year_level' => $attendance->student?->year_level ?? '—',
                        'section' => $attendance->student?->section ?? '—',
                        'status' => $attendance->status ?? Attendance::STATUS_CHECKED_IN,
                        'status_label' => $attendance->statusLabel(),
                        'checked_in_at' => $attendance->checked_in_at,
                    ];
                })->all(),
                'filters' => [
                    'session' => $session?->displayName() ?? 'All Sessions',
                    'department' => $departmentFilter !== '' && strtolower($departmentFilter) !== 'all' ? $departmentFilter : 'All Departments',
                    'course' => $courseFilter !== '' && strtolower($courseFilter) !== 'all'
                        ? ($courseFilter === '__no_course__' ? 'No Course' : $courseFilter)
                        : 'All Courses',
                    'year_level' => $yearFilter !== '' && strtolower($yearFilter) !== 'all' ? $yearFilter : 'All Year Levels',
                    'section' => $sectionFilter !== '' && strtolower($sectionFilter) !== 'all' ? $sectionFilter : 'All Sections',
                    'attendance_status' => $attendanceStatusFilter === 'late'
                        ? 'Check-in, Late'
                        : ($attendanceStatusFilter === 'checked_in' ? 'Check-in' : 'All Statuses'),
                ],
                'includeSignature' => $includeSignature,
                'generatedAt' => now(),
            ])->download($baseFilename.'.pdf');
        }

        return response()->streamDownload(function () use ($event, $attendances, $includeSignature): void {
            $handle = fopen('php://output', 'w');

            if ($handle === false) {
                return;
            }

            $headers = [
                'Event',
                'Session',
                'Student Name',
                'Student Number',
                'Department',
                'Course',
                'Year Level',
                'Section',
                'Status',
                'Checked-in At',
            ];

            if ($includeSignature) {
                $headers[] = 'Signature';
            }

            fputcsv($handle, $headers);

            foreach ($attendances as $attendance) {
                $course = CourseCatalog::resolve($attendance->student?->course);
                $courseLabel = $course['code'] ?? $attendance->student?->course ?? '';

                $row = [
                    $event->title,
                    $attendance->session?->displayName() ?? 'Session',
                    $attendance->student?->name ?? '',
                    $attendance->student?->student_number ?? '',
                    $attendance->student?->department ?? '',
                    $courseLabel,
                    $attendance->student?->year_level ?? '',
                    $attendance->student?->section ?? '',
                    $attendance->statusLabel(),
                    optional($attendance->checked_in_at)->toDateTimeString() ?? '',
                ];

                if ($includeSignature) {
                    $row[] = '';
                }

                fputcsv($handle, $row);
            }

            fclose($handle);
        }, $baseFilename.'.csv', [
            'Content-Type' => 'text/csv',
        ]);
    }

    private function loadAttendanceEvent(Organization $organization, int $eventId): Event
    {
        return Event::query()
            ->accessibleForDuty($organization, OfficerDuties::ATTENDANCE)
            ->where('attendance_required', true)
            ->with(['attendanceSessions' => fn ($query) => $query->withCount('attendances')])
            ->withCount(['registrations' => fn ($query) => $query->whereIn('status', ['registered', 'waitlisted'])])
            ->findOrFail($eventId);
    }

    /**
     * @return array{
     *     sessions: mixed,
     *     openSession: mixed,
     *     selectedSessionId: int|null,
     *     registeredCount: int,
     *     sessionAttendances: list<array<string, mixed>>
     * }
     */
    private function emptySessionState(): array
    {
        return [
            'sessions' => [],
            'openSession' => null,
            'selectedSessionId' => null,
            'registeredCount' => 0,
            'sessionAttendances' => [],
        ];
    }

    /**
     * @return array{
     *     sessions: mixed,
     *     openSession: mixed,
     *     selectedSessionId: int|null,
     *     registeredCount: int,
     *     sessionAttendances: list<array<string, mixed>>
     * }
     */
    private function sessionState(Event $event, ?int $requestedSessionId): array
    {
        $sessions = $event->attendanceSessions;
        $openSession = $sessions->firstWhere('status', 'open');
        $selectedSession = $this->resolveSelectedSession(
            $sessions,
            $requestedSessionId,
            $openSession,
        );

        return [
            'sessions' => AttendanceSessionResource::collection($sessions)->resolve(),
            'openSession' => $openSession
                ? (new AttendanceSessionResource($openSession->loadCount('attendances')))->resolve()
                : null,
            'selectedSessionId' => $selectedSession?->id,
            'registeredCount' => (int) $event->registrations_count,
            'sessionAttendances' => $selectedSession !== null
                ? $this->sessionAttendances($selectedSession)
                : [],
        ];
    }

    /**
     * @param  Collection<int, AttendanceSession>  $sessions
     */
    private function resolveSelectedSession(
        $sessions,
        ?int $requestedSessionId,
        ?AttendanceSession $openSession,
    ): ?AttendanceSession {
        if ($requestedSessionId) {
            $requested = $sessions->firstWhere('id', $requestedSessionId);

            if ($requested !== null) {
                return $requested;
            }
        }

        if ($openSession !== null) {
            return $openSession;
        }

        return $sessions->first();
    }

    /**
     * @return list<array{
     *     id: int,
     *     checked_in_at: string|null,
     *     status: string,
     *     status_label: string,
     *     student: array{
     *         id: int|null,
     *         name: string|null,
     *         student_number: string|null,
     *         department: string|null,
     *         course: string|null,
     *         course_code: string|null,
     *         course_name: string|null,
     *         year_level: string|null,
     *         section: string|null
     *     }
     * }>
     */
    private function sessionAttendances(AttendanceSession $session): array
    {
        return Attendance::query()
            ->where('attendance_session_id', $session->id)
            ->join('students', 'students.id', '=', 'attendances.student_id')
            ->with('student:id,name,student_number,department,course,year_level,section')
            ->orderBy('students.department')
            ->orderBy('students.year_level')
            ->orderBy('students.section')
            ->orderBy('students.name')
            ->select('attendances.*')
            ->get()
            ->map(function (Attendance $attendance): array {
                $course = CourseCatalog::resolve($attendance->student?->course);

                return [
                    'id' => $attendance->id,
                    'checked_in_at' => optional($attendance->checked_in_at)->toIso8601String(),
                    'status' => $attendance->status ?? Attendance::STATUS_CHECKED_IN,
                    'status_label' => $attendance->statusLabel(),
                    'student' => [
                        'id' => $attendance->student?->id,
                        'name' => $attendance->student?->name,
                        'student_number' => $attendance->student?->student_number,
                        'department' => $attendance->student?->department,
                        'course' => $attendance->student?->course,
                        'course_code' => $course['code'] ?? null,
                        'course_name' => $course['name'] ?? null,
                        'year_level' => $attendance->student?->year_level,
                        'section' => $attendance->student?->section,
                    ],
                ];
            })
            ->all();
    }
}
