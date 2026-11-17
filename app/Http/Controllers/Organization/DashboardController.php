<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Support\OfficerDuties;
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

        Event::syncLifecycleStatuses();

        $activeEvents = Event::query()
            ->accessibleTo($organization)
            ->notArchived()
            ->whereIn('status', ['published', 'ongoing'])
            ->count();

        $concludedEvents = Event::query()
            ->accessibleTo($organization)
            ->notArchived()
            ->where('status', 'completed')
            ->count();

        $allEventCount = Event::query()->accessibleTo($organization)->count();
        $eventIds = Event::query()->accessibleForDuty($organization, OfficerDuties::PARTICIPANTS)->pluck('id');

        $totalParticipants = Event::query()
            ->accessibleForDuty($organization, OfficerDuties::PARTICIPANTS)
            ->withCount(['registrations' => fn ($query) => $query->whereIn('status', ['registered', 'waitlisted'])])
            ->get()
            ->sum('registrations_count');

        $upcomingEvents = Event::query()
            ->accessibleTo($organization)
            ->notArchived()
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

        $departmentStudents = $organization->departmentStudentsQuery()?->count();

        $uniqueParticipants = EventRegistration::query()
            ->whereIn('event_id', $eventIds)
            ->whereIn('status', ['registered', 'waitlisted'])
            ->distinct()
            ->count('student_id');

        return Inertia::render('organization/dashboard', [
            'stats' => [
                'active_events' => $activeEvents,
                'total_events' => $allEventCount,
                'participants' => $totalParticipants,
                'department_students' => $departmentStudents,
                'unique_participants' => $uniqueParticipants,
                'is_institutional' => $organization->isInstitutional(),
                'concluded_events' => $concludedEvents,
            ],
            'upcomingEvents' => EventResource::collection($upcomingEvents),
            'recentParticipants' => $recentParticipants,
        ]);
    }
}
