<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreEventRequest;
use App\Http\Requests\Organization\UpdateEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Organization;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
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
        return Inertia::render('organization/events/create', [
            'categories' => StoreEventRequest::CATEGORIES,
            'statuses' => StoreEventRequest::STATUSES,
            'sportTypes' => StoreEventRequest::SPORT_TYPES,
            'competitionKinds' => StoreEventRequest::COMPETITION_KINDS,
            'competitionKindLabels' => StoreEventRequest::COMPETITION_KIND_LABELS,
        ]);
    }

    /**
     * Store a newly created event.
     */
    public function store(StoreEventRequest $request): RedirectResponse
    {
        $organization = $this->organization($request);

        $data = $request->validated();
        $data['banner_image'] = $this->storeBannerImage($request);
        unset($data['is_sport_event'], $data['sport_type'], $data['sport_format']);

        if (($data['category'] ?? null) !== 'competition') {
            $data['competition_kind'] = null;
        }

        $event = $organization->events()->create($data);
        $this->syncSportEvent($event, $request->validated());

        return to_route('organization.events.index')
            ->with('toast_success', 'Event created successfully.');
    }

    /**
     * Show the form for editing an event.
     */
    public function edit(Request $request, Event $event): Response
    {
        Gate::forUser($this->organization($request))->authorize('update', $event);

        return Inertia::render('organization/events/edit', [
            'event' => new EventResource($event->load('sportEvent')),
            'categories' => StoreEventRequest::CATEGORIES,
            'statuses' => StoreEventRequest::STATUSES,
            'sportTypes' => StoreEventRequest::SPORT_TYPES,
            'competitionKinds' => StoreEventRequest::COMPETITION_KINDS,
            'competitionKindLabels' => StoreEventRequest::COMPETITION_KIND_LABELS,
        ]);
    }

    /**
     * Update the given event.
     */
    public function update(UpdateEventRequest $request, Event $event): RedirectResponse
    {
        Gate::forUser($this->organization($request))->authorize('update', $event);

        $data = $request->validated();

        if ($request->hasFile('banner_image')) {
            $data['banner_image'] = $this->storeBannerImage($request);
        } else {
            unset($data['banner_image']);
        }

        unset($data['is_sport_event'], $data['sport_type'], $data['sport_format']);

        if (($data['category'] ?? null) !== 'competition') {
            $data['competition_kind'] = null;
        }

        $event->update($data);
        $this->syncSportEvent($event, $request->validated());

        return to_route('organization.events.index')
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
     * Persist an uploaded banner image and return its public URL.
     */
    private function storeBannerImage(Request $request): ?string
    {
        if (! $request->hasFile('banner_image')) {
            return null;
        }

        $path = $request->file('banner_image')->store('event-banners', 'public');

        return Storage::disk('public')->url($path);
    }

    /**
     * Create, update, or remove the sport event record for an event.
     *
     * @param  array<string, mixed>  $validated
     */
    private function syncSportEvent(Event $event, array $validated): void
    {
        $isSportEvent = filter_var($validated['is_sport_event'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if (! $isSportEvent) {
            $event->sportEvent?->delete();

            return;
        }

        $event->sportEvent()->updateOrCreate(
            ['event_id' => $event->id],
            [
                'sport_type' => $validated['sport_type'],
                'format' => $validated['sport_format'],
            ],
        );
    }

    /**
     * Resolve the authenticated organization.
     */
    private function organization(Request $request): Organization
    {
        return $request->user('organization');
    }
}
