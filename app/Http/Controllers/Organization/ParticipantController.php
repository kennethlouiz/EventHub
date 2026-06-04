<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Http\Resources\ParticipantResource;
use App\Models\Event;
use App\Models\Organization;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ParticipantController extends Controller
{
    /**
     * Show participants for one of the organization's events.
     */
    public function index(Request $request): Response
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');

        $events = $organization->events()
            ->withCount(['registrations' => fn ($query) => $query->whereIn('status', ['registered', 'waitlisted'])])
            ->orderBy('start_datetime', 'desc')
            ->get();

        $selectedEvent = $this->resolveSelectedEvent($events, $request->integer('event'));

        $participants = collect();

        if ($selectedEvent !== null) {
            $attendedStudentIds = $selectedEvent->attendances()->pluck('student_id');

            $participants = $selectedEvent->registrations()
                ->with('student')
                ->orderByDesc('registered_at')
                ->get()
                ->each(function ($registration) use ($attendedStudentIds) {
                    $registration->has_attended = $attendedStudentIds->contains($registration->student_id);
                });
        }

        return Inertia::render('organization/participants', [
            'events' => EventResource::collection($events),
            'selectedEventId' => $selectedEvent?->id,
            'participants' => ParticipantResource::collection($participants),
        ]);
    }

    /**
     * Resolve which event to display participants for.
     *
     * @param  Collection<int, Event>  $events
     */
    private function resolveSelectedEvent($events, ?int $requestedId): ?Event
    {
        if ($requestedId !== null) {
            $match = $events->firstWhere('id', $requestedId);

            if ($match !== null) {
                return $match;
            }
        }

        return $events->first();
    }
}
