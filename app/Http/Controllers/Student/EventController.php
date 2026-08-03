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

class EventController extends Controller
{
    /**
     * Browse published events available to students.
     */
    public function index(Request $request): Response
    {
        $student = $request->user('student');

        Event::syncLifecycleStatuses();

        $registrations = $this->registrationStatuses($student);

        $events = Event::query()
            ->whereIn('status', ['published', 'ongoing', 'completed'])
            ->with(['organization', 'registrationQuestions'])
            ->withCount('registrations')
            ->orderBy('start_datetime')
            ->get()
            ->each(function (Event $event) use ($registrations, $student) {
                $event->is_registered = $registrations->has($event->id);
                $event->registration_status = $registrations->get($event->id);
                $event->applyStudentRegistrationContext($student);
            });

        return Inertia::render('student/events', [
            'events' => EventResource::collection($events),
        ]);
    }

    /**
     * Show the student's registered events split into upcoming and history.
     */
    public function myEvents(Request $request): Response
    {
        $student = $request->user('student');

        $attendedEventIds = $student->attendances()->pluck('event_id')->unique();
        $evaluatedEventIds = $this->evaluatedEventIds($student);

        $events = Event::query()
            ->whereHas('registrations', function ($query) use ($student) {
                $query->where('student_id', $student->id)
                    ->whereIn('status', ['registered', 'waitlisted']);
            })
            ->with([
                'organization',
                'openAttendanceSession',
                'attendanceSessions' => fn ($query) => $query
                    ->withExists(['attendances as has_checked_in' => fn ($attendanceQuery) => $attendanceQuery->where('student_id', $student->id)]),
            ])
            ->orderBy('start_datetime', 'desc')
            ->get()
            ->each(function (Event $event) use ($attendedEventIds, $evaluatedEventIds) {
                $hasEnded = $event->end_datetime !== null && $event->end_datetime->isPast();
                $attended = $attendedEventIds->contains($event->id);

                $event->attendanceSessions->each(function ($session) {
                    $session->has_checked_in = (bool) $session->has_checked_in;
                });

                $event->is_registered = true;
                $event->has_attended = $attended;
                $event->is_evaluated = $evaluatedEventIds->contains($event->id);
                $event->my_status = match (true) {
                    ! $hasEnded => 'upcoming',
                    $attended => 'attended',
                    default => 'missed',
                };
            });

        return Inertia::render('student/my-events', [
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

    /**
     * Event ids the student has already submitted an evaluation for.
     *
     * @return Collection<int, int>
     */
    private function evaluatedEventIds(Student $student): Collection
    {
        return $student->evaluationResponses()
            ->with('form:id,event_id')
            ->get()
            ->pluck('form.event_id')
            ->filter()
            ->values();
    }
}
