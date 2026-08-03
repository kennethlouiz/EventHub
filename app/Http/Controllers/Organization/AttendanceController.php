<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\AttendanceSessionResource;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Organization;
use Illuminate\Http\Request;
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
        $organization = $request->user('organization');

        Event::syncLifecycleStatuses();

        $events = $organization->events()
            ->where('attendance_required', true)
            ->whereIn('status', ['published', 'ongoing', 'completed'])
            ->orderByDesc('start_datetime')
            ->get(['id', 'title', 'status', 'start_datetime', 'end_datetime', 'attendance_required', 'category', 'competition_kind']);

        $selectedEventId = $request->integer('event') ?: $events->first()?->id;

        $selectedEvent = null;
        $sessions = [];
        $openSession = null;
        $registeredCount = 0;
        $recentAttendances = [];

        if ($selectedEventId) {
            $event = Event::query()
                ->where('organization_id', $organization->id)
                ->where('attendance_required', true)
                ->with(['attendanceSessions' => fn ($query) => $query->withCount('attendances')])
                ->withCount(['registrations' => fn ($query) => $query->whereIn('status', ['registered', 'waitlisted'])])
                ->findOrFail($selectedEventId);

            Gate::forUser($organization)->authorize('view', $event);

            $selectedEvent = (new EventResource($event))->resolve();
            $sessions = AttendanceSessionResource::collection($event->attendanceSessions)->resolve();
            $openSession = $event->attendanceSessions->firstWhere('status', 'open');
            $registeredCount = (int) $event->registrations_count;

            if ($openSession !== null) {
                $recentAttendances = $openSession->attendances()
                    ->with('student:id,name,student_number,department')
                    ->latest('checked_in_at')
                    ->limit(20)
                    ->get()
                    ->map(fn ($attendance) => [
                        'id' => $attendance->id,
                        'checked_in_at' => optional($attendance->checked_in_at)->toIso8601String(),
                        'student' => [
                            'id' => $attendance->student?->id,
                            'name' => $attendance->student?->name,
                            'student_number' => $attendance->student?->student_number,
                            'department' => $attendance->student?->department,
                        ],
                    ])
                    ->all();
            }
        }

        return Inertia::render('organization/attendance', [
            'events' => $events->map(fn (Event $event) => [
                'id' => $event->id,
                'title' => $event->title,
                'status' => $event->status,
            ])->values()->all(),
            'selectedEventId' => $selectedEventId,
            'selectedEvent' => $selectedEvent,
            'sessions' => $sessions,
            'openSession' => $openSession
                ? (new AttendanceSessionResource($openSession->loadCount('attendances')))->resolve()
                : null,
            'registeredCount' => $registeredCount,
            'recentAttendances' => $recentAttendances,
        ]);
    }
}
