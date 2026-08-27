<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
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

        return Inertia::render('student/dashboard', [
            'stats' => [
                'registered' => $registeredEventIds->count(),
                'attended' => $student->attendances()->whereHas('event')->count(),
                'certificates' => $student->certificates()->count(),
            ],
            'upcomingEvents' => EventResource::collection($upcomingEvents),
            'recommendedEvents' => EventResource::collection($recommendedEvents),
        ]);
    }
}
