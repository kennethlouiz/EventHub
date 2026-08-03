<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Http\Resources\ParticipantResource;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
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
            $participants = $this->participantsForEvent($selectedEvent);
        }

        return Inertia::render('organization/participants', [
            'events' => EventResource::collection($events),
            'selectedEventId' => $selectedEvent?->id,
            'participants' => ParticipantResource::collection($participants),
        ]);
    }

    /**
     * Show participants for a specific event inside the event workspace.
     */
    public function showForEvent(Request $request, Event $event): Response
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');

        Gate::forUser($organization)->authorize('view', $event);

        $event->load(['sportEvents', 'culturalEvents'])
            ->loadCount(['registrations', 'attendances']);

        return Inertia::render('organization/events/participants', [
            'event' => new EventResource($event),
            'participants' => ParticipantResource::collection($this->participantsForEvent($event)),
        ]);
    }

    /**
     * Mark or undo fee payment for a participant registration.
     */
    public function updatePayment(Request $request, Event $event, EventRegistration $registration): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');

        if ($event->organization_id !== $organization->id) {
            abort(403);
        }

        if ($registration->event_id !== $event->id) {
            abort(404);
        }

        if ($event->fee === null || (float) $event->fee <= 0) {
            return back()->with('toast_error', 'This event does not have a registration fee.');
        }

        if (! in_array($registration->status, ['registered', 'waitlisted'], true)) {
            return back()->with('toast_error', 'Payment can only be updated for active registrations.');
        }

        if ($registration->fee_paid_at !== null) {
            $registration->update(['fee_paid_at' => null]);

            return back()->with('toast_success', 'Payment status cleared for '.$registration->student()->value('name').'.');
        }

        $registration->update(['fee_paid_at' => now()]);

        return back()->with('toast_success', 'Payment confirmed for '.$registration->student()->value('name').'.');
    }

    /**
     * @return Collection<int, EventRegistration>
     */
    private function participantsForEvent(Event $event): Collection
    {
        $attendedStudentIds = $event->attendances()->pluck('student_id');

        return $event->registrations()
            ->with(['student', 'answers.question'])
            ->orderByDesc('registered_at')
            ->get()
            ->each(function (EventRegistration $registration) use ($attendedStudentIds): void {
                $registration->has_attended = $attendedStudentIds->contains($registration->student_id);
            });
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
