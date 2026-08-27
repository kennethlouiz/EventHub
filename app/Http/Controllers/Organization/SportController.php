<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreCompetitionRequest;
use App\Http\Requests\Organization\StoreEventRequest;
use App\Http\Requests\Organization\UpdateCompetitionRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Support\AppDateTime;
use App\Support\Departments;
use App\Support\EventPersistence;
use App\Support\OrganizationContext;
use App\Support\Venues;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class SportController extends Controller
{
    /**
     * List each sport tournament and cultural competition the organization manages.
     */
    public function index(Request $request): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Event::syncLifecycleStatuses();

        $sportEvents = SportEvent::query()
            ->whereHas('event', fn ($query) => $query->accessibleTo($organization))
            ->with(['event'])
            ->withCount([
                'teams',
                'matches',
                'matches as completed_matches_count' => fn ($query) => $query->where('status', SportMatch::STATUS_COMPLETED),
            ])
            ->latest('id')
            ->get();

        $tournaments = $sportEvents->map(function (SportEvent $sportEvent) {
            $event = $sportEvent->event;

            return [
                'id' => $sportEvent->id,
                'sport_type' => $sportEvent->sport_type,
                'format' => $sportEvent->format,
                'bracket_format' => $sportEvent->bracket_format,
                'teams_count' => (int) $sportEvent->teams_count,
                'matches_count' => (int) $sportEvent->matches_count,
                'completed_matches_count' => (int) $sportEvent->completed_matches_count,
                'event' => [
                    'id' => $event->id,
                    'title' => $event->title,
                    'description' => $event->description,
                    'status' => $event->status,
                    'start_datetime' => AppDateTime::toAppString($event->start_datetime),
                    'end_datetime' => AppDateTime::toAppString($event->end_datetime),
                ],
            ];
        });

        $culturalCompetitions = Event::query()
            ->accessibleTo($organization)
            ->where('category', 'competition')
            ->where('competition_kind', 'cultural')
            ->with('culturalEvents')
            ->latest('start_datetime')
            ->get()
            ->map(fn (Event $event) => [
                'id' => $event->id,
                'title' => $event->title,
                'description' => $event->description,
                'status' => $event->status,
                'competition_kind' => $event->competition_kind,
                'cultural_types' => $event->culturalEvents->pluck('cultural_type')->values()->all(),
                'start_datetime' => AppDateTime::toAppString($event->start_datetime),
                'end_datetime' => AppDateTime::toAppString($event->end_datetime),
            ]);

        return Inertia::render('organization/sports', [
            'tournaments' => $tournaments,
            'culturalCompetitions' => $culturalCompetitions,
            'stats' => [
                'tournaments' => $tournaments->count(),
                'active' => $sportEvents->filter(
                    fn (SportEvent $sportEvent) => in_array($sportEvent->event?->status, ['published', 'ongoing'], true),
                )->count() + $culturalCompetitions->filter(
                    fn (array $competition) => in_array($competition['status'], ['published', 'ongoing'], true),
                )->count(),
                'teams' => $tournaments->sum('teams_count'),
                'matches' => $tournaments->sum('matches_count'),
                'cultural' => $culturalCompetitions->count(),
            ],
        ]);
    }

    /**
     * Show the form for creating a competition.
     */
    public function create(Request $request): Response
    {
        Gate::forUser($this->organization($request))->authorize('create', Event::class);

        return Inertia::render('organization/sports/create', $this->formProps());
    }

    /**
     * Store a newly created competition.
     */
    public function store(StoreCompetitionRequest $request): RedirectResponse
    {
        Gate::forUser($this->organization($request))->authorize('create', Event::class);

        $organization = $this->organization($request);
        $validated = $request->validated();
        $data = EventPersistence::withOrganizationPublicationStatus(
            EventPersistence::eventAttributes($validated),
            $validated,
        );
        $data['banner_image'] = EventPersistence::storeBannerImage($request);

        $event = $organization->events()->create($data);
        $event->applyScheduleLifecycleStatus();
        $event->collaborators()->sync($validated['collaborator_ids'] ?? []);
        EventPersistence::syncCompetitionSections($event, $validated);
        app(OrganizationContext::class)->stamp($event);

        return to_route('organization.sports')
            ->with('toast_success', 'Competition created successfully.');
    }

    /**
     * Show the form for editing a competition.
     */
    public function edit(Request $request, Event $event): Response|RedirectResponse
    {
        Gate::forUser($this->organization($request))->authorize('update', $event);

        if ($event->category !== 'competition') {
            return to_route('organization.events.edit', $event);
        }

        return Inertia::render('organization/sports/edit', [
            'event' => new EventResource($event->load(['organization', 'collaborators', 'sportEvents', 'culturalEvents'])),
            ...$this->formProps($event),
        ]);
    }

    /**
     * Update the given competition.
     */
    public function update(UpdateCompetitionRequest $request, Event $event): RedirectResponse
    {
        Gate::forUser($this->organization($request))->authorize('update', $event);

        if ($event->category !== 'competition') {
            return to_route('organization.events.edit', $event)
                ->with('toast_error', 'Non-competition events must be edited from Events Management.');
        }

        $validated = $request->validated();

        if ($event->hasConcluded()) {
            $event->reschedule($validated);
            app(OrganizationContext::class)->stamp($event);

            return to_route('organization.events.show', $event)
                ->with('toast_success', $event->hasConcluded()
                    ? 'Competition schedule updated.'
                    : 'Competition rescheduled and reopened.');
        }

        $data = EventPersistence::withOrganizationPublicationStatus(
            EventPersistence::eventAttributes($validated),
            $validated,
            $event,
        );

        if ($request->hasFile('banner_image')) {
            $data['banner_image'] = EventPersistence::storeBannerImage($request);
        } else {
            unset($data['banner_image']);
        }

        $event->update($data);
        $event->applyScheduleLifecycleStatus();
        if ($event->organization_id === $this->organization($request)->id
            && array_key_exists('collaborator_ids', $validated)) {
            $event->collaborators()->sync($validated['collaborator_ids']);
        }
        EventPersistence::syncCompetitionSections($event, $validated);
        app(OrganizationContext::class)->stamp($event);

        return to_route('organization.events.show', $event)
            ->with('toast_success', 'Competition updated successfully.');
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
            'categories' => ['competition'],
            'statuses' => StoreEventRequest::STATUSES,
            'sportTypes' => StoreEventRequest::SPORT_TYPES,
            'culturalTypes' => StoreEventRequest::CULTURAL_TYPES,
            'competitionKinds' => StoreEventRequest::COMPETITION_KINDS,
            'competitionKindLabels' => StoreEventRequest::COMPETITION_KIND_LABELS,
            'bracketFormats' => StoreEventRequest::BRACKET_FORMATS,
            'bracketFormatLabels' => StoreEventRequest::BRACKET_FORMAT_LABELS,
            'departments' => Departments::options(),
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
}
