<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Attendance;
use App\Models\EventRegistration;
use App\Models\Organization;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Show the organization dashboard with real aggregates.
     */
    public function index(Request $request): Response
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');

        $activeEvents = $organization->events()
            ->whereIn('status', ['published', 'ongoing'])
            ->count();

        $eventIds = $organization->events()->pluck('id');

        $totalParticipants = $organization->events()
            ->withCount(['registrations' => fn ($query) => $query->whereIn('status', ['registered', 'waitlisted'])])
            ->get()
            ->sum('registrations_count');

        $totalRegistrations = EventRegistration::whereIn('event_id', $eventIds)
            ->whereIn('status', ['registered', 'waitlisted'])
            ->count();

        $totalAttendance = Attendance::whereIn('event_id', $eventIds)->count();

        $attendanceRate = $totalRegistrations > 0
            ? round(($totalAttendance / $totalRegistrations) * 100)
            : 0;

        $upcomingEvents = $organization->events()
            ->where('start_datetime', '>=', now())
            ->whereIn('status', ['published', 'ongoing'])
            ->withCount(['registrations' => fn ($query) => $query->whereIn('status', ['registered', 'waitlisted'])])
            ->orderBy('start_datetime')
            ->take(5)
            ->get();

        $recentParticipants = EventRegistration::whereIn('event_id', $eventIds)
            ->whereIn('status', ['registered', 'waitlisted'])
            ->with(['student:id,name,avatar', 'event:id,title'])
            ->latest('registered_at')
            ->take(5)
            ->get()
            ->map(fn ($registration) => [
                'id' => $registration->id,
                'name' => $registration->student?->name ?? 'Unknown',
                'avatar' => $registration->student?->avatar,
                'event' => $registration->event?->title ?? 'Event',
                'registered_at' => optional($registration->registered_at)->toIso8601String(),
            ]);

        return Inertia::render('organization/dashboard', [
            'stats' => [
                'active_events' => $activeEvents,
                'total_events' => $eventIds->count(),
                'participants' => $totalParticipants,
                'attendance_rate' => $attendanceRate,
            ],
            'upcomingEvents' => EventResource::collection($upcomingEvents),
            'recentParticipants' => $recentParticipants,
        ]);
    }
}
