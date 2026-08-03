<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreEventRequest;
use App\Http\Requests\Organization\UpdateEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Organization;
use App\Support\Departments;
use App\Support\EventPersistence;
use App\Support\Venues;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class EventController extends Controller
{
    /**
     * Display the organization's events.
     */
    public function index(Request $request): Response
    {
        $organization = $this->organization($request);

        Event::syncLifecycleStatuses();

        $events = $organization->events()
            ->withCount(['registrations', 'attendances'])
            ->latest('start_datetime')
            ->paginate(9)
            ->withQueryString();

        return Inertia::render('organization/events', [
            'events' => EventResource::collection($events),
            'categories' => StoreEventRequest::CATEGORIES,
            'statuses' => StoreEventRequest::STATUSES,
        ]);
    }

    /**
     * Show the form for creating a new event.
     */
    public function create(): Response
    {
        return Inertia::render('organization/events/create', $this->formProps());
    }

    /**
     * Store a newly created event.
     */
    public function store(StoreEventRequest $request): RedirectResponse
    {
        $organization = $this->organization($request);

        $validated = $request->validated();
        $data = EventPersistence::eventAttributes($validated);
        $data['banner_image'] = EventPersistence::storeBannerImage($request);

        $organization->events()->create($data);

        return to_route('organization.events.index')
            ->with('toast_success', 'Event created successfully.');
    }

    /**
     * Display the event detail dashboard.
     */
    public function show(Request $request, Event $event): Response
    {
        Gate::forUser($this->organization($request))->authorize('view', $event);

        Event::syncLifecycleStatuses();

        $event->load(['sportEvents', 'culturalEvents'])
            ->loadCount(['registrations', 'attendances']);

        return Inertia::render('organization/events/show', [
            'event' => new EventResource($event),
        ]);
    }

    /**
     * Show the form for editing an event.
     */
    public function edit(Request $request, Event $event): Response|RedirectResponse
    {
        Gate::forUser($this->organization($request))->authorize('update', $event);

        if ($event->category === 'competition') {
            return to_route('organization.sports.edit', $event);
        }

        return Inertia::render('organization/events/edit', [
            'event' => new EventResource($event->load(['sportEvents', 'culturalEvents'])),
            ...$this->formProps(),
        ]);
    }

    /**
     * Update the given event.
     */
    public function update(UpdateEventRequest $request, Event $event): RedirectResponse
    {
        Gate::forUser($this->organization($request))->authorize('update', $event);

        if ($event->category === 'competition') {
            return to_route('organization.sports.edit', $event)
                ->with('toast_error', 'Competition events must be edited from Competitions & Sports.');
        }

        $validated = $request->validated();
        $data = EventPersistence::eventAttributes($validated);

        if ($request->hasFile('banner_image')) {
            $data['banner_image'] = EventPersistence::storeBannerImage($request);
        } else {
            unset($data['banner_image']);
        }

        $event->update($data);

        return to_route('organization.events.show', $event)
            ->with('toast_success', 'Event updated successfully.');
    }

    /**
     * Remove the given event.
     */
    public function destroy(Request $request, Event $event): RedirectResponse
    {
        Gate::forUser($this->organization($request))->authorize('delete', $event);

        $event->delete();

        return to_route('organization.events.index')
            ->with('toast_success', 'Event deleted successfully.');
    }

    /**
     * @return array<string, mixed>
     */
    private function formProps(): array
    {
        return [
            'categories' => StoreEventRequest::CATEGORIES,
            'statuses' => StoreEventRequest::STATUSES,
            'departments' => Departments::options(),
            'venues' => Venues::options(),
        ];
    }

    /**
     * Resolve the authenticated organization.
     */
    private function organization(Request $request): Organization
    {
        return $request->user('organization');
    }
}
