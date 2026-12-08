<?php

namespace App\Http\Controllers\Organization;

use App\Events\CompetitionUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreCompetitionRequest;
use App\Http\Requests\Organization\StoreEventRequest;
use App\Http\Requests\Organization\UpdateCompetitionRequest;
use App\Http\Resources\CompetitionTeamResource;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Support\AppDateTime;
use App\Support\CompetitionConfigurationRules;
use App\Support\CompetitionTeamAvatar;
use App\Support\CspcIntramuralsRules;
use App\Support\Departments;
use App\Support\DepartmentStandingsCalculator;
use App\Support\EventCollaboration;
use App\Support\EventPersistence;
use App\Support\EventVerification;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use App\Support\SwissTournamentService;
use App\Support\Venues;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class SportController extends Controller
{
    public function rulesDocument(Request $request): BinaryFileResponse
    {
        $this->organization($request);

        return response()->file(base_path('Approved-2025-Intramurals-Proposal.pdf'), [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="SIKLAB-Official-Rules.pdf"',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    /**
     * List each sport tournament and cultural competition the organization manages.
     */
    public function index(Request $request): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Event::syncLifecycleStatuses();

        $sportEvents = SportEvent::query()
            ->whereHas('event', fn ($query) => $query->accessibleForDuty($organization, OfficerDuties::SPORTS))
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
                'is_swiss' => $sportEvent->isSwiss(),
                'swiss' => $sportEvent->isSwiss() && $sportEvent->swissTournament ? app(SwissTournamentService::class)->summary($sportEvent->swissTournament) : null,
                'workspace_url' => $sportEvent->isSwiss() ? route('organization.events.tournament.swiss.show', [$event->id, $sportEvent->id]) : null,
                'teams_count' => (int) $sportEvent->teams_count,
                'matches_count' => (int) $sportEvent->matches_count,
                'completed_matches_count' => (int) $sportEvent->completed_matches_count,
                'event' => [
                    'id' => $event->id,
                    'title' => $event->title,
                    'description' => $event->description,
                    'status' => $event->status,
                    'schedule_mode' => $event->schedule_mode,
                    'schedule_days' => $event->scheduleDaysPayload(),
                    'start_datetime' => AppDateTime::toAppString($event->start_datetime),
                    'end_datetime' => AppDateTime::toAppString($event->end_datetime),
                    'games_start_date' => $event->games_start_date?->format('Y-m-d'),
                    'effective_games_start_date' => $event->effectiveGamesStartDate()?->format('Y-m-d'),
                ],
            ];
        });

        $culturalCompetitions = Event::query()
            ->accessibleForDuty($organization, OfficerDuties::SPORTS)
            ->where('category', 'competition')
            ->whereIn('competition_kind', ['cultural', 'custom'])
            ->with('culturalEvents')
            ->latest('start_datetime')
            ->get()
            ->map(fn (Event $event) => [
                'id' => $event->id,
                'title' => $event->title,
                'description' => $event->description,
                'status' => $event->status,
                'competition_kind' => $event->competition_kind,
                'competition_ruleset' => $event->competition_ruleset,
                'cultural_types' => $event->culturalEvents->pluck('cultural_type')->values()->all(),
                'cultural_events' => $event->culturalEvents->map(fn ($ce) => [
                    'id' => $ce->id,
                    'cultural_type' => $ce->cultural_type,
                    'competition_format' => $ce->competition_format ?? 'judged',
                    'workspace_url' => $ce->isSwiss() ? route('organization.events.swiss.show', [$ce->event_id, $ce->id]) : route('organization.events.cultural.show', [$ce->event_id, $ce->id]),
                    'swiss' => $ce->isSwiss() ? $ce->swissTournament?->configuration : null,
                    'max_slots' => $ce->max_slots,
                    'rules_guidelines' => $ce->rules_guidelines,
                    'rubrics' => $ce->rubrics ?? [],
                ])->values()->all(),
                'schedule_mode' => $event->schedule_mode,
                'schedule_days' => $event->scheduleDaysPayload(),
                'start_datetime' => AppDateTime::toAppString($event->start_datetime),
                'end_datetime' => AppDateTime::toAppString($event->end_datetime),
                'games_start_date' => $event->games_start_date?->format('Y-m-d'),
                'effective_games_start_date' => $event->effectiveGamesStartDate()?->format('Y-m-d'),
            ]);

        $events = Event::query()
            ->accessibleForDuty($organization, OfficerDuties::SPORTS)
            ->where('category', 'competition')
            ->with([
                'sportEvents' => fn ($query) => $query->withCount([
                    'teams',
                    'matches',
                    'matches as completed_matches_count' => fn ($q) => $q->where('status', SportMatch::STATUS_COMPLETED),
                ])->orderBy('sport_type'),
                'culturalEvents' => fn ($query) => $query->withCount('entries')->orderBy('cultural_type'),
                'competitionTeams',
            ])
            ->latest('start_datetime')
            ->get();

        $workspaceCanEditTeams = app(OrganizationContext::class)->hasDuty(OfficerDuties::SPORTS);
        $competitions = $events->map(function (Event $event) use ($workspaceCanEditTeams) {
            $totalMatches = $event->sportEvents->sum('matches_count');
            $completedMatches = $event->sportEvents->sum('completed_matches_count');
            $sportsCount = $event->sportEvents->count();
            $culturalCount = $event->culturalEvents->count();

            return [
                'id' => $event->id,
                'title' => $event->title,
                'description' => $event->description,
                'status' => $event->status,
                'venue' => $event->venue,
                'competition_kind' => $event->competition_kind,
                'competition_ruleset' => $event->competition_ruleset,
                'schedule_mode' => $event->schedule_mode,
                'schedule_days' => $event->scheduleDaysPayload(),
                'start_datetime' => AppDateTime::toAppString($event->start_datetime),
                'end_datetime' => AppDateTime::toAppString($event->end_datetime),
                'games_start_date' => $event->games_start_date?->format('Y-m-d'),
                'effective_games_start_date' => $event->effectiveGamesStartDate()?->format('Y-m-d'),
                'can_edit_declared_team_avatars' => $workspaceCanEditTeams && ! $event->hasConcluded(),
                'declared_teams' => CompetitionTeamResource::collection($event->competitionTeams)->resolve(),
                'sports' => $event->sportEvents->map(fn ($se) => [
                    'id' => $se->id,
                    'sport_type' => $se->sport_type,
                    'format' => $se->format,
                    'bracket_format' => $se->bracket_format,
                    'is_swiss' => $se->isSwiss(),
                    'swiss' => $se->isSwiss() && $se->swissTournament ? app(SwissTournamentService::class)->summary($se->swissTournament) : null,
                    'workspace_url' => $se->isSwiss() ? route('organization.events.tournament.swiss.show', [$se->event_id, $se->id]) : null,
                    'sport_venue' => $se->sport_venue,
                    'match_duration_minutes' => $se->match_duration_minutes,
                    'teams_count' => (int) $se->teams_count,
                    'matches_count' => (int) $se->matches_count,
                    'completed_matches_count' => (int) $se->completed_matches_count,
                ])->values()->all(),
                'cultural_events' => $event->culturalEvents->map(fn ($ce) => [
                    'id' => $ce->id,
                    'cultural_type' => $ce->cultural_type,
                    'competition_format' => $ce->competition_format ?? 'judged',
                    'workspace_url' => $ce->isSwiss() ? route('organization.events.swiss.show', [$ce->event_id, $ce->id]) : route('organization.events.cultural.show', [$ce->event_id, $ce->id]),
                    'swiss' => $ce->isSwiss() ? $ce->swissTournament?->configuration : null,
                    'venue' => $ce->venue,
                    'schedule' => $ce->schedule,
                    'max_slots' => $ce->max_slots,
                    'rules_guidelines' => $ce->rules_guidelines,
                    'rubrics' => $ce->rubrics ?? [],
                    'entries_count' => (int) ($ce->entries_count ?? 0),
                ])->values()->all(),
                'stats' => [
                    'sports_count' => $sportsCount,
                    'cultural_count' => $culturalCount,
                    'teams_count' => $event->competitionTeams->count(),
                    'matches_count' => $totalMatches,
                    'completed_matches_count' => $completedMatches,
                    'progress_percent' => $totalMatches > 0
                        ? (int) round(($completedMatches / $totalMatches) * 100)
                        : 0,
                ],
            ];
        });

        $selectedEventId = filter_var($request->query('event'), FILTER_VALIDATE_INT);

        return Inertia::render('organization/sports', [
            'competitions' => $competitions,
            'initialEventId' => $selectedEventId !== false && $events->contains($selectedEventId) ? $selectedEventId : null,
            'tournaments' => $tournaments,
            'culturalCompetitions' => $culturalCompetitions,
            'stats' => [
                'competitions' => $competitions->count(),
                'active_competitions' => $competitions->filter(
                    fn ($c) => in_array($c['status'], ['published', 'ongoing'], true),
                )->count(),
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
    public function store(StoreCompetitionRequest $request, CompetitionTeamAvatar $avatars): RedirectResponse
    {
        Gate::forUser($this->organization($request))->authorize('create', Event::class);

        $organization = $this->organization($request);
        $validated = $request->validated();
        $submitting = $request->boolean('submit_for_verification');
        $data = EventVerification::applyOrganizationSave(
            EventPersistence::eventAttributes($validated),
            $validated,
            null,
            $submitting,
        );
        if ($request->hasFile('proposal')) {
            $data['proposal_path'] = EventVerification::storeProposal($request);
        }
        if ($submitting && blank($data['proposal_path'] ?? null)) {
            throw ValidationException::withMessages([
                'proposal' => 'Attach the SASO-approved event proposal PDF before submitting for verification.',
            ]);
        }
        $data['banner_image'] = EventPersistence::storeBannerImage($request);

        $uploads = collect($validated['declared_teams'] ?? [])
            ->filter(fn ($team): bool => is_array($team) && ($team['avatar'] ?? null) instanceof UploadedFile)
            ->map(fn (array $team, int|string $index): array => [...$team, 'index' => $index])
            ->keyBy(fn (array $team): string => trim($team['name']));
        $storedAvatars = [];
        try {
            $event = DB::transaction(function () use ($organization, $data, $validated, $uploads, $avatars, $submitting, &$storedAvatars): Event {
                $event = $organization->events()->create($data);
                $event->applyScheduleLifecycleStatus();
                if ($submitting) {
                    EventVerification::record($event, 'submitted', null, (string) $event->proposal_path, $organization);
                    EventVerification::notifyAdminsOfSubmission($event);
                }
                EventCollaboration::sync($event, $validated);
                EventPersistence::syncCompetitionSections($event, $validated);
                if ($uploads->isNotEmpty()) {
                    foreach ($event->competitionTeams()->whereIn('name', $uploads->keys())->get() as $team) {
                        $upload = $uploads[$team->name];
                        $path = $avatars->store($team, $upload['avatar'], "declared_teams.{$upload['index']}.avatar");
                        $storedAvatars[] = [$team, $path];
                        $team->update(['logo_path' => $path]);
                    }
                }
                app(OrganizationContext::class)->stamp($event);

                return $event;
            });
        } catch (Throwable $exception) {
            foreach ($storedAvatars as [$team, $path]) {
                $avatars->deleteManaged($team, $path);
            }

            throw $exception;
        }
        CompetitionUpdated::dispatch($event->id);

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
            'event' => new EventResource($event->load(['organization', 'collaborators', 'sportEvents', 'culturalEvents', 'latestVerificationReview'])),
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
        EventCollaboration::authorizeCompetitionChanges($event, $validated, $request);

        $previousSchedule = $event->scheduleSnapshot();

        if ($event->hasConcluded()) {
            $event->reschedule($validated);
            $event->notifyRegistrantsIfRescheduled($previousSchedule);
            app(OrganizationContext::class)->stamp($event);
            CompetitionUpdated::dispatch($event->id);

            return to_route('organization.events.show', $event)
                ->with('toast_success', $event->hasConcluded()
                    ? 'Competition schedule updated.'
                    : 'Competition rescheduled and reopened.');
        }

        $submitting = $request->boolean('submit_for_verification');
        $data = EventVerification::applyOrganizationSave(
            EventPersistence::eventAttributes($validated),
            $validated,
            $event,
            $submitting,
        );
        if ($request->hasFile('proposal')) {
            $data['proposal_path'] = EventVerification::storeProposal($request, $event);
            if (! $submitting && $event->verification_status === EventVerification::PENDING) {
                $data['verification_status'] = EventVerification::NOT_SUBMITTED;
                $data['status'] = 'draft';
            }
        }
        if ($submitting && blank($data['proposal_path'] ?? $event->proposal_path)) {
            throw ValidationException::withMessages([
                'proposal' => 'Attach the SASO-approved event proposal PDF before submitting for verification.',
            ]);
        }

        if ($request->hasFile('banner_image')) {
            $data['banner_image'] = EventPersistence::storeBannerImage($request);
        } else {
            unset($data['banner_image']);
        }

        DB::transaction(function () use ($event, $data, $validated, $request, $previousSchedule, $submitting): void {
            $event->update($data);
            $event->applyScheduleLifecycleStatus();
            if ($submitting) {
                EventVerification::record($event, 'submitted', null, (string) $event->proposal_path, $this->organization($request));
                EventVerification::notifyAdminsOfSubmission($event);
            }
            EventPersistence::syncRegistrationFeeWaivers($event);
            if ($event->organization_id === $this->organization($request)->id
                && array_key_exists('collaborator_ids', $validated)) {
                EventCollaboration::sync($event, $validated);
            }
            if (EventCollaboration::allows($event, OfficerDuties::SPORTS)) {
                EventPersistence::syncCompetitionSections($event, $validated);
            }
            $event->notifyRegistrantsIfCancelled();
            $event->notifyRegistrantsIfRescheduled($previousSchedule);
            app(OrganizationContext::class)->stamp($event);
            CompetitionUpdated::dispatch($event->id);
        });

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
            'culturalDefaults' => CompetitionConfigurationRules::culturalDefaults(),
            'placementPointDefaults' => collect([...StoreEventRequest::allSportTypes(), ...StoreEventRequest::allCulturalTypes()])->mapWithKeys(fn (string $type): array => [$type => CspcIntramuralsRules::placementPointsData($type, null)['default_placement_points']])->all(),
            'competitionKinds' => StoreEventRequest::COMPETITION_KINDS,
            'competitionKindLabels' => StoreEventRequest::COMPETITION_KIND_LABELS,
            'bracketFormats' => StoreEventRequest::BRACKET_FORMATS,
            'bracketFormatLabels' => StoreEventRequest::BRACKET_FORMAT_LABELS,
            'officialSportsTemplates' => CspcIntramuralsRules::getOfficialSportsTemplates(),
            'officialCulturalTemplates' => CspcIntramuralsRules::getOfficialCulturalTemplates(),
            'siklabRulesCatalog' => CspcIntramuralsRules::rulesCatalog(route('organization.sports.rules.document')),
            'declaredTeams' => $event ? $event->competitionTeams()->get(['id', 'name', 'code', 'color', 'department']) : [],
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
     * Provide JSON details for the competition modal.
     */
    public function competitionDetails(Request $request, Event $event, DepartmentStandingsCalculator $standingsCalculator): JsonResponse
    {
        /** @var Organization $organization */
        $organization = $this->organization($request);
        Gate::forUser($organization)->authorize('view', $event);

        $event->load([
            'sportEvents' => fn ($query) => $query->withCount([
                'teams',
                'matches',
                'matches as completed_matches_count' => fn ($q) => $q->where('status', SportMatch::STATUS_COMPLETED),
            ])->orderBy('sport_type'),
            'culturalEvents' => fn ($query) => $query->withCount('entries')->orderBy('cultural_type'),
            'competitionTeams',
        ]);

        $totalMatches = (int) $event->sportEvents->sum('matches_count');
        $completedMatches = (int) $event->sportEvents->sum('completed_matches_count');
        $sportsCount = $event->sportEvents->count();
        $culturalCount = $event->culturalEvents->count();

        return response()->json([
            'id' => $event->id,
            'title' => $event->title,
            'description' => $event->description,
            'status' => $event->status,
            'venue' => $event->venue,
            'competition_kind' => $event->competition_kind ?? 'sports_and_cultural',
            'competition_ruleset' => $event->competition_ruleset,
            'schedule_mode' => $event->schedule_mode,
            'schedule_days' => $event->scheduleDaysPayload(),
            'start_datetime' => AppDateTime::toAppString($event->start_datetime),
            'end_datetime' => AppDateTime::toAppString($event->end_datetime),
            'games_start_date' => $event->games_start_date?->format('Y-m-d'),
            'effective_games_start_date' => $event->effectiveGamesStartDate()?->format('Y-m-d'),
            'overall_department_standings' => $standingsCalculator->calculateForEvent($event),
            'can_edit_declared_team_avatars' => $event->category === 'competition'
                && ! $event->hasConcluded()
                && app(OrganizationContext::class)->hasDuty(OfficerDuties::SPORTS),
            'declared_teams' => CompetitionTeamResource::collection($event->competitionTeams)->resolve($request),
            'sports' => $event->sportEvents->map(fn ($se) => [
                'id' => $se->id,
                'sport_type' => $se->sport_type,
                'format' => $se->format,
                'bracket_format' => $se->bracket_format,
                'is_swiss' => $se->isSwiss(),
                'swiss' => $se->isSwiss() && $se->swissTournament ? app(SwissTournamentService::class)->summary($se->swissTournament) : null,
                'workspace_url' => $se->isSwiss() ? route('organization.events.tournament.swiss.show', [$se->event_id, $se->id]) : null,
                'sport_venue' => $se->sport_venue,
                'match_duration_minutes' => $se->match_duration_minutes,
                'teams_count' => (int) $se->teams_count,
                'matches_count' => (int) $se->matches_count,
                'completed_matches_count' => (int) $se->completed_matches_count,
            ])->values()->all(),
            'cultural_events' => $event->culturalEvents->map(fn ($ce) => [
                'id' => $ce->id,
                'cultural_type' => $ce->cultural_type,
                'competition_format' => $ce->competition_format ?? 'judged',
                'workspace_url' => $ce->isSwiss() ? route('organization.events.swiss.show', [$ce->event_id, $ce->id]) : route('organization.events.cultural.show', [$ce->event_id, $ce->id]),
                'swiss' => $ce->isSwiss() ? $ce->swissTournament?->configuration : null,
                'venue' => $ce->venue,
                'schedule' => $ce->schedule,
                'max_slots' => $ce->max_slots,
                'rules_guidelines' => $ce->rules_guidelines,
                'rubrics' => $ce->rubrics ?? [],
                'entries_count' => (int) ($ce->entries_count ?? 0),
            ])->values()->all(),
            'stats' => [
                'sports_count' => $sportsCount,
                'cultural_count' => $culturalCount,
                'teams_count' => $event->competitionTeams->count(),
                'matches_count' => $totalMatches,
                'completed_matches_count' => $completedMatches,
                'progress_percent' => $totalMatches > 0
                    ? (int) round(($completedMatches / $totalMatches) * 100)
                    : 0,
            ],
        ]);
    }

    /**
     * Resolve the authenticated organization.
     */
    private function organization(Request $request): Organization
    {
        return app(OrganizationContext::class)->organization();
    }
}
