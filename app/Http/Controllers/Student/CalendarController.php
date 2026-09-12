<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class CalendarController extends Controller
{
    /**
     * Display the student's interactive event calendar.
     */
    public function index(Request $request): Response
    {
        $student = $request->user('student');

        Event::syncLifecycleStatuses();

        $registrations = $this->registrationStatuses($student);

        $events = Event::query()
            ->whereIn('status', ['published', 'ongoing', 'completed'])
            ->with([
                'organization',
                'collaborators',
                'registrationQuestions',
                'sportEvents',
                'culturalEvents',
            ])
            ->withCount('registrations')
            ->orderBy('start_datetime')
            ->get()
            ->each(function (Event $event) use ($registrations, $student) {
                $event->is_registered = $registrations->has($event->id);
                $event->registration_status = $registrations->get($event->id);
                $event->applyStudentRegistrationContext($student);
            });

        return Inertia::render('student/calendar', [
            'events' => EventResource::collection($events),
        ]);
    }

    /**
     * Map of the student's active registrations keyed by event id.
     *
     * @return Collection<int, string>
     */
    private function registrationStatuses(Student $student): Collection
    {
        return $student->registrations()
            ->whereIn('status', ['registered', 'waitlisted'])
            ->pluck('status', 'event_id');
    }
}
