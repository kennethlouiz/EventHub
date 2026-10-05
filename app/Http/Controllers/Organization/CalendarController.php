<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Organization;
use App\Support\OrganizationContext;
use Inertia\Inertia;
use Inertia\Response;

class CalendarController extends Controller
{
    /**
     * Display the organization's interactive event calendar.
     */
    public function index(): Response
    {
        $organization = $this->organization();

        Event::syncLifecycleStatuses();

        $events = Event::query()
            ->with(['organization', 'collaborators'])
            ->withCount(['registrations', 'attendances'])
            ->where(function ($query) use ($organization) {
                // Own or collaborated events (all statuses)
                $query->accessibleTo($organization)
                    // Or published/ongoing campus events to check schedules
                    ->orWhereIn('status', ['published', 'ongoing', 'completed']);
            })
            ->notArchived()
            ->orderBy('start_datetime')
            ->get()
            ->each(function (Event $event) use ($organization) {
                $isOwn = $event->organization_id === $organization->id;
                $isCollab = $event->collaborators->contains('id', $organization->id);
                $event->is_organizer_event = $isOwn || $isCollab;
            });

        return Inertia::render('organization/calendar', [
            'events' => EventResource::collection($events),
            'organizationId' => $organization->id,
            'organizationName' => $organization->name,
        ]);
    }

    /**
     * Resolve the current organization from context.
     */
    private function organization(): Organization
    {
        return app(OrganizationContext::class)->organization();
    }
}
