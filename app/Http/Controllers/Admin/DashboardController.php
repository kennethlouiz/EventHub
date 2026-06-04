<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Show the admin dashboard with real platform-wide counts.
     */
    public function index(Request $request): Response
    {
        $totalUsers = Student::count() + Organization::count() + Admin::count();

        $eventStatusCounts = Event::query()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $ongoing = (int) ($eventStatusCounts['ongoing'] ?? 0);
        $completed = (int) ($eventStatusCounts['completed'] ?? 0);
        $cancelled = (int) ($eventStatusCounts['cancelled'] ?? 0);
        $published = (int) ($eventStatusCounts['published'] ?? 0);

        $recentEvents = Event::query()
            ->with('organization:id,organization_name,acronym,name')
            ->latest()
            ->take(5)
            ->get()
            ->map(fn (Event $event) => [
                'id' => $event->id,
                'title' => $event->title,
                'organization' => $event->organization?->acronym
                    ?? $event->organization?->organization_name
                    ?? 'Unknown',
                'created_at' => optional($event->created_at)->toIso8601String(),
            ]);

        $recentRegistrations = EventRegistration::query()
            ->with(['student:id,name', 'event:id,title'])
            ->latest('registered_at')
            ->take(5)
            ->get()
            ->map(fn (EventRegistration $registration) => [
                'id' => $registration->id,
                'student' => $registration->student?->name ?? 'Unknown',
                'event' => $registration->event?->title ?? 'Event',
                'registered_at' => optional($registration->registered_at)->toIso8601String(),
            ]);

        return Inertia::render('admin/dashboard', [
            'stats' => [
                'total_users' => $totalUsers,
                'total_organizations' => Organization::count(),
                'ongoing_events' => $ongoing,
                'completed_events' => $completed,
                'cancelled_events' => $cancelled,
                'active_events' => $published + $ongoing,
            ],
            'recentEvents' => $recentEvents,
            'recentRegistrations' => $recentRegistrations,
        ]);
    }
}
