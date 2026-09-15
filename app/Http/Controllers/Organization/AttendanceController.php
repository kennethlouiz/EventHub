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
use Inertia\Inertia;
use Inertia\Response;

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
            ->orderByDesc('start_datetime')
            ->get(['id', 'title', 'status', 'start_datetime', 'end_datetime', 'attendance_required', 'category', 'competition_kind']);

        $selectedEventId = $request->integer('event') ?: $events->first()?->id;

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
