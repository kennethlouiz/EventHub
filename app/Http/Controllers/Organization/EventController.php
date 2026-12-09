<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\DeleteEventRequest;
use App\Http\Requests\Organization\IndexEventsRequest;
use App\Http\Requests\Organization\StoreEventRequest;
use App\Http\Requests\Organization\UpdateEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Organization;
use App\Support\Departments;
use App\Support\EventCollaboration;
use App\Support\EventPersistence;
use App\Support\EventVenueConflictValidator;
use App\Support\EventVerification;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use App\Support\Venues;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EventController extends Controller
{
    /**
     * Display the organization's events.
     */
    public function index(IndexEventsRequest $request): Response
    {
        $organization = $this->organization($request);

        Event::syncLifecycleStatuses();

        $tab = $request->query('tab') === 'archived' ? 'archived' : 'active';
        $search = trim($request->validated('search') ?? '');

        $baseQuery = Event::query()->accessibleTo($organization);

        $activeCount = (clone $baseQuery)->notArchived()->count();
        $archivedCount = (clone $baseQuery)->archived()->count();

        $filteredQuery = (clone $baseQuery)
            ->when($search !== '', fn ($query) => $query->whereLike('title', '%'.$search.'%'))
            ->with(['organization', 'collaborators'])
            ->withCount(['registrations', 'attendances']);

        $recentEvents = null;
        $cancelledEvents = null;
        $completedEvents = null;
        $archivedEvents = null;

        if ($tab === 'archived') {
            $archivedEvents = EventResource::collection((clone $filteredQuery)->archived()
                ->latest('start_datetime')->latest('id')->paginate(6)->withQueryString());
        } else {
            $recentEvents = EventResource::collection((clone $filteredQuery)->notArchived()
                ->whereIn('status', ['draft', 'published', 'ongoing'])
                ->latest('created_at')->latest('id')->paginate(6, ['*'], 'recent_page')->withQueryString());
            $cancelledEvents = EventResource::collection((clone $filteredQuery)->notArchived()
                ->where('status', 'cancelled')
                ->latest('created_at')->latest('id')->paginate(6, ['*'], 'cancelled_page')->withQueryString());
            $completedEvents = EventResource::collection((clone $filteredQuery)->notArchived()
                ->where('status', 'completed')
                ->latest('end_datetime')->latest('id')->paginate(6, ['*'], 'completed_page')->withQueryString());
        }

        return Inertia::render('organization/events', [
            'recentEvents' => $recentEvents,
            'cancelledEvents' => $cancelledEvents,
            'completedEvents' => $completedEvents,
            'archivedEvents' => $archivedEvents,
            'filters' => ['search' => $search],
            'categories' => StoreEventRequest::CATEGORIES,
            'statuses' => StoreEventRequest::STATUSES,
            'tab' => $tab,
            'activeCount' => $activeCount,
            'archivedCount' => $archivedCount,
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
     * Persist an organization-owned event and optionally submit its proposal.
     *
     * Approval attributes are derived server-side. Uploads, model persistence,
     * review history, mail, collaboration, and actor stamping run in sequence;
     * this action does not wrap those side effects in a single transaction.
     */
    public function store(StoreEventRequest $request): RedirectResponse
    {
        $organization = $this->organization($request);

        $validated = $request->validated();
        $submitting = $request->boolean('submit_for_verification');
        $data = EventVerification::applyOrganizationSave(
            EventPersistence::eventAttributes($validated),
            $validated,
            null,
            $submitting,
        );
        $data = $this->storeProposal($request, $data, null, $submitting);
        $data['banner_image'] = EventPersistence::storeBannerImage($request);

        $event = $organization->events()->create($data);
        $event->applyScheduleLifecycleStatus();
        if ($submitting) {
            EventVerification::record($event, 'submitted', null, (string) $event->proposal_path, $organization);
            EventVerification::notifyAdminsOfSubmission($event);
        }
        if ($event->organization_id === $organization->id && array_key_exists('collaborator_ids', $validated)) {
            EventCollaboration::sync($event, $validated);
        }
        app(OrganizationContext::class)->stamp($event);

        return to_route('organization.events.index')
            ->with('toast_success', 'Event created successfully.');
    }

    /**
     * Check if a venue is conflicted for a given schedule.
     */
    public function checkVenueConflict(Request $request): JsonResponse
    {
        $venue = $request->query('venue');
        $startDatetime = $request->query('start_datetime');
        $endDatetime = $request->query('end_datetime');
        $ignoreEventId = $request->query('ignore_event_id') ? (int) $request->query('ignore_event_id') : null;

        $result = app(EventVenueConflictValidator::class)->check(
            $venue,
            $startDatetime,
            $endDatetime,
            $ignoreEventId,
            $request->query('schedule_mode') === 'specific_days' ? $request->query('schedule_days', []) : null,
        );

        return response()->json([
            'has_conflict' => $result['has_conflict'],
            'message' => $result['message'],
            'conflicting_event' => $result['conflicting_event'] ? [
                'id' => $result['conflicting_event']->id,
                'title' => $result['conflicting_event']->title,
                'venue' => $result['conflicting_event']->venue,
                'start_datetime' => $result['conflicting_event']->start_datetime->toIso8601String(),
                'end_datetime' => $result['conflicting_event']->end_datetime->toIso8601String(),
                'organization' => $result['conflicting_event']->organization?->name,
            ] : null,
        ]);
    }

    /**
     * Display the event detail dashboard.
     */
    public function show(Request $request, Event $event): Response
    {
        Gate::forUser($this->organization($request))->authorize('view', $event);

        Event::syncLifecycleStatuses();

        $event->load(['organization', 'collaborators', 'sportEvents', 'culturalEvents', 'latestVerificationReview'])
            ->loadCount(['registrations', 'attendances']);

        return Inertia::render('organization/events/show', [
            'event' => new EventResource($event),
            'collaboratorOrganizations' => $event->organization_id === $this->organization($request)->id && app(OrganizationContext::class)->hasDuty(OfficerDuties::EVENTS)
                ? Organization::query()->where('status', 'approved')->whereKeyNot($event->organization_id)->orderBy('name')->get(['id', 'name', 'acronym']) : [],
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
            'event' => new EventResource($event->load(['organization', 'collaborators', 'sportEvents', 'culturalEvents', 'latestVerificationReview'])),
            ...$this->formProps($event),
        ]);
    }

    /**
     * Update an authorized non-competition event through verification rules.
     *
     * Captures the old schedule for rescheduling notices and routes competition
     * edits to their dedicated workflow. Ownership controls collaborator changes;
     * policy access alone does not grant permission to replace collaborators.
     */
    public function update(UpdateEventRequest $request, Event $event): RedirectResponse
    {
        $organization = $this->organization($request);

        Gate::forUser($organization)->authorize('update', $event);

        if ($event->category === 'competition') {
            return to_route('organization.sports.edit', $event)
                ->with('toast_error', 'Competition events must be edited from Competitions & Sports.');
        }

        $validated = $request->validated();

        $this->ensureCollaboratorsAreManagedByOwner($event, $organization, $validated);

        $previousSchedule = $event->scheduleSnapshot();

        if ($event->hasConcluded()) {
            $event->reschedule($validated);
            $event->notifyRegistrantsIfRescheduled($previousSchedule);
            app(OrganizationContext::class)->stamp($event);

            return to_route('organization.events.show', $event)
                ->with('toast_success', $event->hasConcluded()
                    ? 'Event schedule updated.'
                    : 'Event rescheduled and reopened.');
        }

        $submitting = $request->boolean('submit_for_verification');
        $data = EventVerification::applyOrganizationSave(
            EventPersistence::eventAttributes($validated),
            $validated,
            $event,
            $submitting,
        );
        $data = $this->storeProposal($request, $data, $event, $submitting);

        if ($request->hasFile('banner_image')) {
            $data['banner_image'] = EventPersistence::storeBannerImage($request);
        } else {
            unset($data['banner_image']);
        }

        $event->update($data);
        $event->applyScheduleLifecycleStatus();
        if ($submitting) {
            EventVerification::record($event, 'submitted', null, (string) $event->proposal_path, $organization);
            EventVerification::notifyAdminsOfSubmission($event);
        }
        EventCollaboration::sync($event, $validated);
        EventPersistence::syncRegistrationFeeWaivers($event);
        $event->notifyRegistrantsIfCancelled();
        $event->notifyRegistrantsIfRescheduled($previousSchedule);
        app(OrganizationContext::class)->stamp($event);

        return to_route('organization.events.show', $event)
            ->with('toast_success', 'Event updated successfully.');
    }

    /**
     * Archive the given event.
     */
    public function archive(Request $request, Event $event): RedirectResponse
    {
        $organization = $this->organization($request);

        Gate::forUser($organization)->authorize('archive', $event);

        $event->archive();
        app(OrganizationContext::class)->stamp($event);

        return back(fallback: route('organization.events.index'))
            ->with('toast_success', 'Event archived successfully. It remains visible to students in their records.');
    }

    /**
     * Restore the given event from the archive.
     */
    public function unarchive(Request $request, Event $event): RedirectResponse
    {
        $organization = $this->organization($request);

        Gate::forUser($organization)->authorize('unarchive', $event);

        $event->unarchive();
        app(OrganizationContext::class)->stamp($event);

        return back(fallback: route('organization.events.index'))
            ->with('toast_success', 'Event restored from archive.');
    }

    /**
     * Toggle whether the event is accepting registrations.
     */
    public function toggleRegistration(Request $request, Event $event): RedirectResponse
    {
        $organization = $this->organization($request);

        Gate::forUser($organization)->authorize('update', $event);

        $event->abortIfConcluded();

        $current = (bool) ($event->accepts_registrations ?? true);
        $next = ! $current;

        $event->update(['accepts_registrations' => $next]);
        app(OrganizationContext::class)->stamp($event);

        $message = $next
            ? 'Registration is now open for this event.'
            : 'Registration has been closed for this event.';

        return back()->with('toast_success', $message);
    }

    /**
     * Permanently delete the event after the actor confirms their password.
     */
    public function destroy(DeleteEventRequest $request, Event $event): RedirectResponse
    {
        $event->delete();

        return to_route('organization.events.index')
            ->with('toast_success', 'Event deleted successfully.');
    }

    /**
     * @return array<string, mixed>
     */
    private function formProps(?Event $event = null): array
    {
        $excludedOrganizationIds = [
            app(OrganizationContext::class)->organization()->id,
            $event?->organization_id,
        ];

        return [
            'categories' => StoreEventRequest::CATEGORIES,
            'statuses' => StoreEventRequest::STATUSES,
            'departments' => Departments::optionsForEvent($event),
            'venues' => Venues::options(),
            'organizations' => Organization::query()
                ->where('status', 'approved')
                ->whereNotIn('id', array_filter($excludedOrganizationIds))
                ->orderBy('name')
                ->get(['id', 'name', 'acronym', 'department', 'logo']),
        ];
    }

    /**
     * Resolve the authenticated organization.
     */
    private function organization(Request $request): Organization
    {
        return app(OrganizationContext::class)->organization();
    }

    /**
     * Prevent collaborator organizations from changing the collaboration roster.
     *
     * @param  array<string, mixed>  $validated
     */
    private function ensureCollaboratorsAreManagedByOwner(
        Event $event,
        Organization $organization,
        array $validated,
    ): void {
        if ($event->organization_id === $organization->id || ! array_key_exists('collaborator_ids', $validated)) {
            return;
        }

        $submittedIds = collect($validated['collaborator_ids'] ?? [])
            ->map(fn (mixed $id): int => (int) $id)
            ->sort()
            ->values()
            ->all();
        $existingIds = $event->collaborators()
            ->pluck('organizations.id')
            ->map(fn (mixed $id): int => (int) $id)
            ->sort()
            ->values()
            ->all();

        abort_if($submittedIds !== $existingIds, 403, 'Only the primary organization can manage collaborators.');
    }

    /**
     * Download the private SASO proposal for an event this organization manages.
     */
    public function proposal(Request $request, Event $event): StreamedResponse
    {
        Gate::forUser($this->organization($request))->authorize('view', $event);
        abort_if($event->proposal_path === null, 404);

        return Storage::disk('private')->download($event->proposal_path, 'saso-proposal.pdf');
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function storeProposal(Request $request, array $data, ?Event $event, bool $submitting): array
    {
        if ($request->hasFile('proposal')) {
            $data['proposal_path'] = EventVerification::storeProposal($request, $event);
            if (! $submitting && $event?->verification_status === EventVerification::PENDING) {
                $data['verification_status'] = EventVerification::NOT_SUBMITTED;
                $data['status'] = 'draft';
            }
        }

        $path = $data['proposal_path'] ?? $event?->proposal_path;
        if ($submitting && blank($path)) {
            throw ValidationException::withMessages([
                'proposal' => 'Attach the SASO-approved event proposal PDF before submitting for verification.',
            ]);
        }

        return $data;
    }
}
