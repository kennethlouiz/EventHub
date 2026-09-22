<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\AttendanceSessionResource;
use App\Http\Resources\EventResource;
use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\Organization;
use App\Support\OrganizationContext;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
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
            ->accessibleTo($organization)
            ->where('attendance_required', true)
            ->whereIn('status', ['published', 'ongoing', 'completed'])
            ->withCount([
                'attendanceSessions',
                'registrations' => fn ($query) => $query->whereIn('status', ['registered', 'waitlisted']),
                'attendances',
            ])
            ->with([
                'openAttendanceSession:id,event_id,name,status',
            ])
            ->orderByDesc('start_datetime')
            ->get(['id', 'organization_id', 'title', 'status', 'start_datetime', 'end_datetime', 'attendance_required', 'category', 'competition_kind', 'venue']);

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
                'start_datetime' => optional($event->start_datetime)->toIso8601String(),
                'end_datetime' => optional($event->end_datetime)->toIso8601String(),
                'category' => $event->category,
                'competition_kind' => $event->competition_kind,
                'venue' => $event->venue,
                'sessions_count' => (int) $event->attendance_sessions_count,
                'registered_count' => (int) $event->registrations_count,
                'attendances_count' => (int) $event->attendances_count,
                'has_open_session' => $event->openAttendanceSession !== null,
                'open_session_name' => $event->openAttendanceSession?->name,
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
     * Download attendance records as CSV.
     */
    public function export(Request $request, ?Event $event = null): StreamedResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        if ($event === null) {
            $eventId = $request->integer('event');
            abort_unless($eventId > 0, 404, 'Event not found.');
            $event = Event::query()->accessibleTo($organization)->findOrFail($eventId);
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
            ->with(['student:id,name,student_number,department,year_level,section', 'session:id,name'])
            ->orderBy('attendance_sessions.name')
            ->orderBy('students.department')
            ->orderBy('students.year_level')
            ->orderBy('students.section')
            ->orderBy('students.name')
            ->select('attendances.*');

        if ($session !== null) {
            $query->where('attendances.attendance_session_id', $session->id);
        }

        $attendances = $query->get();

        $filename = Str::slug($event->title)
            .($session ? '-'.Str::slug($session->name) : '')
            .'-attendance-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () use ($event, $attendances): void {
            $handle = fopen('php://output', 'w');

            if ($handle === false) {
                return;
            }

            fputcsv($handle, [
                'Event',
                'Session',
                'Student Name',
                'Student Number',
                'Department',
                'Year Level',
                'Section',
                'Checked-in At',
            ]);

            foreach ($attendances as $attendance) {
                fputcsv($handle, [
                    $event->title,
                    $attendance->session?->name ?? 'Session',
                    $attendance->student?->name ?? '',
                    $attendance->student?->student_number ?? '',
                    $attendance->student?->department ?? '',
                    $attendance->student?->year_level ?? '',
                    $attendance->student?->section ?? '',
                    optional($attendance->checked_in_at)->toDateTimeString() ?? '',
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv',
        ]);
    }

    private function loadAttendanceEvent(Organization $organization, int $eventId): Event
    {
        return Event::query()
            ->accessibleTo($organization)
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
     *     student: array{
     *         id: int|null,
     *         name: string|null,
     *         student_number: string|null,
     *         department: string|null,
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
            ->with('student:id,name,student_number,department,year_level,section')
            ->orderBy('students.department')
            ->orderBy('students.year_level')
            ->orderBy('students.section')
            ->orderBy('students.name')
            ->select('attendances.*')
            ->get()
            ->map(fn (Attendance $attendance) => [
                'id' => $attendance->id,
                'checked_in_at' => optional($attendance->checked_in_at)->toIso8601String(),
                'student' => [
                    'id' => $attendance->student?->id,
                    'name' => $attendance->student?->name,
                    'student_number' => $attendance->student?->student_number,
                    'department' => $attendance->student?->department,
                    'year_level' => $attendance->student?->year_level,
                    'section' => $attendance->student?->section,
                ],
            ])
            ->all();
    }
}
