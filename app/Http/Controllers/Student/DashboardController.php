<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Announcement;
use App\Models\Event;
use App\Models\Student;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Show the student dashboard with personalized, real data.
     */
    public function index(Request $request): Response
    {
        /** @var Student $student */
        $student = $request->user('student');

        Event::syncLifecycleStatuses();

        $registeredEventIds = $student->registrations()
            ->whereIn('status', ['registered', 'waitlisted'])
            ->whereHas('event')
            ->pluck('event_id')
            ->unique()
            ->values();

        $upcomingEvents = Event::query()
            ->whereIn('id', $registeredEventIds)
            ->where('start_datetime', '>=', now())
            ->whereNotIn('status', ['completed', 'cancelled'])
            ->with(['organization', 'collaborators'])
            ->orderBy('start_datetime')
            ->take(4)
            ->get();

        $recommendedEvents = Event::query()
            ->whereIn('status', ['published', 'ongoing'])
            ->where('start_datetime', '>=', now())
            ->whereNotIn('id', $registeredEventIds)
            ->with(['organization', 'collaborators', 'registrationQuestions'])
            ->withCount('registrations')
            ->orderBy('start_datetime')
            ->take(4)
            ->get()
            ->each(fn (Event $event) => $event->applyStudentRegistrationContext($student));

        $registeredAnnouncements = Announcement::query()
            ->whereIn('event_id', $registeredEventIds)
            ->whereHas('event', function ($query) {
                $query->whereNotIn('status', ['draft', 'cancelled']);
            })
            ->with(['event.organization'])
            ->latest()
            ->take(10)
            ->get();

        $otherAnnouncements = Announcement::query()
            ->whereNotIn('event_id', $registeredEventIds)
            ->whereHas('event', function ($query) {
                $query->whereNotIn('status', ['draft', 'cancelled']);
            })
            ->with(['event.organization'])
            ->latest()
            ->take(15)
            ->get();

        $announcements = $registeredAnnouncements->concat($otherAnnouncements)
            ->sortByDesc('created_at')
            ->values()
            ->map(function (Announcement $announcement) use ($registeredEventIds) {
                return [
                    'id' => $announcement->id,
                    'title' => $announcement->title,
                    'body' => $announcement->body,
                    'event_id' => $announcement->event_id,
                    'event_title' => $announcement->event->title,
                    'organization_name' => $announcement->event->organization?->name ?? 'Campus Organization',
                    'organization_acronym' => $announcement->event->organization?->acronym,
                    'is_registered' => $registeredEventIds->contains($announcement->event_id),
                    'created_at' => $announcement->created_at?->toIso8601String(),
                ];
            });

        return Inertia::render('student/dashboard', [
            'stats' => [
                'registered' => $registeredEventIds->count(),
                'attended' => $student->attendances()->whereHas('event')->count(),
                'certificates' => $student->certificates()->count(),
            ],
            'upcomingEvents' => EventResource::collection($upcomingEvents),
            'recommendedEvents' => EventResource::collection($recommendedEvents),
            'announcements' => $announcements,
        ]);
    }
}
