<?php

namespace App\Http\Controllers\Organization;

use App\Events\CompetitionUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\FinalizeSportQualificationRequest;
use App\Http\Requests\Organization\GenerateSportFixturesRequest;
use App\Http\Requests\Organization\UpdateSportScheduleSettingsRequest;
use App\Http\Resources\CompetitionTeamResource;
use App\Http\Resources\EventResource;
use App\Http\Resources\SportEventResource;
use App\Http\Resources\SportMatchResource;
use App\Http\Resources\SportTeamResource;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Support\CspcIntramuralsRules;
use App\Support\DeclaredTeamRosterService;
use App\Support\Departments;
use App\Support\DepartmentStandingsCalculator;
use App\Support\OrganizationContext;
use App\Support\SportFixtureDraw;
use App\Support\SportFixtureGenerator;
use App\Support\SportQualificationService;
use App\Support\SportRankingsCalculator;
use App\Support\SportScheduleAllocator;
use App\Support\SportStandingsCalculator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

class TournamentController extends Controller
{
    /**
     * List sports for an event, or jump straight into the only sport.
     */
    public function index(Request $request, Event $event): Response|RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);

        $event->load(['sportEvents' => fn ($query) => $query->withCount(['teams', 'matches'])])
            ->loadCount(['registrations', 'attendances']);

        if ($event->sportEvents->isEmpty()) {
            abort(404, 'This event does not have a sports tournament.');
        }

        if ($event->sportEvents->count() === 1) {
            return redirect()->route('organization.events.tournament.show', [
                $event,
                $event->sportEvents->first(),
            ]);
        }

        return Inertia::render('organization/events/tournament-sports', [
            'event' => new EventResource($event),
            'sports' => SportEventResource::collection($event->sportEvents),
        ]);
    }

    /**
     * Show the tournament workspace for one sport under an event.
     */
    public function show(
        Request $request,
        Event $event,
        SportEvent $sportEvent,
        SportStandingsCalculator $standingsCalculator,
        SportQualificationService $qualificationService,
        DepartmentStandingsCalculator $deptCalculator,
        SportFixtureDraw $fixtureDraw,
        SportRankingsCalculator $rankingsCalculator,
    ): Response|RedirectResponse {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);
        $this->ensureSportBelongsToEvent($event, $sportEvent);
        if ($sportEvent->isSwiss()) {
            return to_route('organization.events.tournament.swiss.show', [$event, $sportEvent]);
        }

        $event->load(['sportEvents', 'culturalEvents'])
            ->loadCount(['registrations', 'attendances']);
        $sportEvent->setRelation('event', $event);

        if ($event->competitionTeams()->exists()) {
            app(DeclaredTeamRosterService::class)->provisionTeamsForSport($sportEvent);
        }

        $teams = $sportEvent->teams()
            ->withCount('memberships')
            ->with(['memberships.student', 'students', 'competitionTeam'])
            ->orderBy('id')
            ->get();

        $matches = $sportEvent->matches()
            ->with(['homeTeam.competitionTeam', 'awayTeam.competitionTeam'])
            ->orderBy('round')
            ->orderByRaw("
                CASE phase
                    WHEN 'round_robin' THEN 1
                    WHEN 'main' THEN 1
                    WHEN 'winners_bracket' THEN 2
                    WHEN 'losers_bracket' THEN 3
                    WHEN 'third_place' THEN 4
                    WHEN 'grand_final' THEN 5
                    WHEN 'grand_final_reset' THEN 6
                    ELSE 99
                END ASC
            ")
            ->orderBy('id')
            ->get();

        $teamsById = $teams->keyBy('id');
        foreach ($matches as $matchItem) {
            $matchItem->setRelation('sportEvent', $sportEvent);
            if ($matchItem->home_team_id !== null && $teamsById->has($matchItem->home_team_id)) {
                $matchItem->setRelation('homeTeam', $teamsById->get($matchItem->home_team_id));
            }
            if ($matchItem->away_team_id !== null && $teamsById->has($matchItem->away_team_id)) {
                $matchItem->setRelation('awayTeam', $teamsById->get($matchItem->away_team_id));
            }
        }
        $sportEvent->load(['champion.competitionTeam']);
        $sportEvent->setRelation('teams', $teams)->setRelation('matches', $matches);

        $eligibleDepartmentCodes = $event->allowed_departments ?: Departments::CODES;
        $assignedStudentIds = $teams->flatMap->memberships->pluck('student_id')->filter()->all();
        $registeredStudents = $event->registrations()
            ->active()
            ->whereHas('student')
            ->with('student')
            ->get()
            ->filter(fn ($registration) => $registration->student !== null)
            ->map(function ($registration) use ($assignedStudentIds) {
                $student = $registration->student;

                return [
                    'id' => $student->id,
                    'name' => $student->name,
                    'avatar' => $student->avatar,
                    'student_number' => $student->student_number,
                    'department' => Departments::resolveCode($student->department),
                    'is_assigned' => in_array($student->id, $assignedStudentIds, true),
                ];
            })
            ->sortBy('name')
            ->values();
        $roundRobinMatches = $matches->where('phase', SportMatch::PHASE_ROUND_ROBIN);
        $playoffPhases = [
            SportMatch::PHASE_WINNERS_BRACKET,
            SportMatch::PHASE_LOSERS_BRACKET,
            SportMatch::PHASE_GRAND_FINAL,
            SportMatch::PHASE_GRAND_FINAL_RESET,
        ];
        $playoffsGenerated = $matches->whereIn('phase', $playoffPhases)->isNotEmpty();
        $roundRobinComplete = $roundRobinMatches->isNotEmpty()
            && $roundRobinMatches->every(
                fn (SportMatch $match) => $match->status === SportMatch::STATUS_COMPLETED,
            );
        $qualification = $sportEvent->hasPlayoffs()
            ? $qualificationService->preview($sportEvent)
            : null;
        $standings = $sportEvent->bracket_format === 'round_robin'
            ? ($qualification['standings'] ?? $standingsCalculator->calculate(
                $teams,
                $matches,
                $sportEvent->win_points,
                $sportEvent->draw_points,
                $sportEvent->loss_points,
                $sportEvent->tie_breakers,
            ))
            : [];
        $isSubpointSport = $event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025
            && CspcIntramuralsRules::isSubpointSport($sportEvent->sport_type);
        $subpointStandings = $isSubpointSport ? $deptCalculator->calculateSubpointStandings($sportEvent) : null;
        $usesAthleticsResults = $event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025
            && CspcIntramuralsRules::isAthletics($sportEvent->sport_type);
        $usesRosterLock = $event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025
            && CspcIntramuralsRules::usesRosterLock($sportEvent->sport_type);
        $usesCombatRosterLock = $usesRosterLock && ! $usesAthleticsResults;
        $generatableDivisions = $usesCombatRosterLock
            ? collect(array_keys($sportEvent->lockedDisciplineTimes()))
                ->filter(fn (string $weightClass): bool => $matches
                    ->filter(fn (SportMatch $match): bool => ($match->score_details['division'] ?? null) === $weightClass)
                    ->every(fn (SportMatch $match): bool => $match->home_score === null
                        && $match->away_score === null
                        && ($match->status === SportMatch::STATUS_SCHEDULED
                            || ($match->status === SportMatch::STATUS_COMPLETED && $match->result_type === SportMatch::RESULT_BYE))))
                ->values()
                ->all()
            : [];
        $fixturesReplaceable = $matches->isEmpty() || (
            $sportEvent->qualification_finalized_at === null
            && $sportEvent->champion_team_id === null
            && $matches->every(
                fn (SportMatch $match): bool => $match->status === SportMatch::STATUS_SCHEDULED
                    && $match->home_score === null
                    && $match->away_score === null
                    && $match->result_type === SportMatch::RESULT_NORMAL
                    && ! ($match->isPlayoff() && $sportEvent->bracket_format === 'round_robin'),
            )
        );

        return Inertia::render('organization/events/tournament', [
            'event' => new EventResource($event),
            'sportEvent' => new SportEventResource($sportEvent),
            'sports' => SportEventResource::collection($event->sportEvents),
            'teams' => SportTeamResource::collection($teams),
            'matches' => SportMatchResource::collection($matches),
            'standings' => $standings,
            'sportRankings' => fn () => $rankingsCalculator->calculate($sportEvent, $teams, $matches, $standings, $subpointStandings),
            'qualification' => $qualification,
            'overallDepartmentStandings' => $deptCalculator->calculateForEvent($event),
            'matchStatuses' => SportMatch::STATUSES,
            'participantLabel' => $sportEvent->format === 'individual' ? 'Individual' : 'Team',
            'registeredStudents' => $registeredStudents,
            'declaredTeams' => CompetitionTeamResource::collection($event->competitionTeams()->get())->resolve(),
            'templateLimits' => CspcIntramuralsRules::getSportParticipantLimits($sportEvent->sport_type),
            'sportRules' => CspcIntramuralsRules::getSportMechanics($sportEvent->sport_type),
            'showDepartmentField' => true,
            'departmentOptions' => collect(Departments::options())
                ->whereIn('code', $eligibleDepartmentCodes)
                ->values()
                ->all(),
            'isSubpointSport' => $isSubpointSport,
            'divisions' => $event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025
                ? CspcIntramuralsRules::divisionsForSport($sportEvent->sport_type)
                : [],
            'subpointStandings' => $subpointStandings,
            'usesAthleticsResults' => $usesAthleticsResults,
            'usesRosterLock' => $usesRosterLock,
            'generatableDivisions' => $generatableDivisions,
            'lockedDisciplines' => (object) $sportEvent->lockedDisciplineTimes(),
            'athleticsPlayoffDiscipline' => CspcIntramuralsRules::ATHLETICS_PLAYOFF,
            'athleticsDisciplines' => $usesAthleticsResults
                ? collect(CspcIntramuralsRules::ATHLETICS_DISCIPLINES)
                    ->map(fn (string $mode, string $name): array => [
                        'name' => $name,
                        'mode' => $mode,
                        'is_relay' => CspcIntramuralsRules::isRelayDiscipline($name),
                        'is_optional' => in_array($name, CspcIntramuralsRules::ATHLETICS_OPTIONAL_DISCIPLINES, true),
                    ])
                    ->values()
                    ->all()
                : [],
            'athleticsResults' => $usesAthleticsResults
                ? $sportEvent->athleticsResults()
                    ->orderBy('id')
                    ->get(['id', 'discipline', 'sport_team_id', 'sport_team_member_id', 'status', 'place', 'mark'])
                : [],
            'canGenerateFixtures' => ! $event->hasConcluded()
                && ! $usesAthleticsResults
                && in_array($sportEvent->bracket_format, ['round_robin', 'single_elimination', 'double_elimination'], true)
                && $teams->count() >= 2
                && ($usesCombatRosterLock ? $generatableDivisions !== [] : $fixturesReplaceable),
            'manualFixtureSetups' => $fixtureDraw->manualSetups($sportEvent, $teams, $matches),
            'canGeneratePlayoffs' => ! $event->hasConcluded()
                && $sportEvent->hasPlayoffs()
                && $roundRobinComplete
                && $sportEvent->qualification_finalized_at !== null
                && ! $playoffsGenerated
                && (int) $sportEvent->playoff_qualifiers <= $teams->count(),
            'playoffsGenerated' => $playoffsGenerated,
        ]);
    }

    public function finalizeQualification(
        FinalizeSportQualificationRequest $request,
        Event $event,
        SportEvent $sportEvent,
        SportQualificationService $qualificationService,
    ): RedirectResponse {
        $this->authorizeTournamentMutation($event, $sportEvent);

        try {
            $qualificationService->finalize(
                $sportEvent,
                $request->validated('qualified_team_ids'),
            );
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages([
                'qualification' => $exception->getMessage(),
            ]);
        }

        app(OrganizationContext::class)->stamp($event);
        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', 'Qualification finalized and playoff seeds saved.');
    }

    public function resetQualification(
        Request $request,
        Event $event,
        SportEvent $sportEvent,
        SportQualificationService $qualificationService,
    ): RedirectResponse {
        $this->authorizeTournamentMutation($event, $sportEvent);

        try {
            $qualificationService->reset($sportEvent);
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages([
                'qualification' => $exception->getMessage(),
            ]);
        }

        app(OrganizationContext::class)->stamp($event);
        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', 'Qualification review reset.');
    }

    /**
     * Generate fixtures from the sport event bracket format.
     */
    public function generateFixtures(
        GenerateSportFixturesRequest $request,
        Event $event,
        SportEvent $sportEvent,
        SportFixtureGenerator $generator,
        SportScheduleAllocator $allocator,
    ): RedirectResponse {
        $this->authorizeTournamentMutation($event, $sportEvent);
        $validated = $request->validated();
        $manual = isset($validated['matchups']);
        $success = $manual ? 'Manual matchups saved' : 'Matchup pairings generated';

        try {
            $scheduleError = DB::transaction(function () use ($sportEvent, $validated, $generator, $allocator): ?string {
                $matches = $generator->generate(
                    $sportEvent,
                    (bool) ($validated['replace'] ?? false),
                    $validated['division'] ?? null,
                    $validated['matchups'] ?? null,
                    $validated['fixture_revision'] ?? null,
                );

                try {
                    $allocator->allocate($sportEvent, $matches);
                } catch (InvalidArgumentException $exception) {
                    return $exception->getMessage();
                }

                return null;
            });
        } catch (InvalidArgumentException|\LogicException $exception) {
            throw ValidationException::withMessages([
                'fixtures' => $exception->getMessage(),
            ]);
        }

        app(OrganizationContext::class)->stamp($event);
        CompetitionUpdated::dispatch($event->id);

        if ($scheduleError !== null) {
            return back()->with('toast_warning', "{$success}, but scheduling failed: {$scheduleError} Adjust the schedule settings and use Auto-schedule.");
        }

        return back()->with('toast_success', "{$success} and schedules auto-assigned.");
    }

    public function generatePlayoffs(
        Request $request,
        Event $event,
        SportEvent $sportEvent,
        SportFixtureGenerator $generator,
        SportScheduleAllocator $allocator,
    ): RedirectResponse {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);
        $this->ensureSportBelongsToEvent($event, $sportEvent);
        abort_if($sportEvent->isSwiss(), 403, 'Use the Campus Swiss workspace for this activity.');
        $event->abortIfConcluded();

        try {
            $matches = $generator->generatePlayoffs($sportEvent);
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages([
                'playoffs' => $exception->getMessage(),
            ]);
        }

        try {
            $allocator->allocate($sportEvent, $matches);
        } catch (InvalidArgumentException $exception) {
            app(OrganizationContext::class)->stamp($event);
            CompetitionUpdated::dispatch($event->id);

            return back()->with(
                'toast_warning',
                "Playoff bracket generated, but scheduling failed: {$exception->getMessage()} Adjust the schedule settings and use Auto-schedule.",
            );
        }

        app(OrganizationContext::class)->stamp($event);
        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', 'Playoff bracket generated and schedules auto-assigned.');
    }

    /**
     * Save the daily window, match length, rest time and venues used by auto-scheduling.
     */
    public function updateScheduleSettings(
        UpdateSportScheduleSettingsRequest $request,
        Event $event,
        SportEvent $sportEvent,
    ): RedirectResponse {
        $this->authorizeTournamentMutation($event, $sportEvent);

        $sportEvent->update($request->validated());

        app(OrganizationContext::class)->stamp($event);
        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', 'Schedule settings saved.');
    }

    /**
     * Assign dates, times and venues to pending matches using the saved schedule settings.
     */
    public function autoSchedule(
        Request $request,
        Event $event,
        SportEvent $sportEvent,
        SportScheduleAllocator $allocator,
    ): RedirectResponse {
        $this->authorizeTournamentMutation($event, $sportEvent);

        $validated = $request->validate([
            'mode' => ['required', 'in:'.SportScheduleAllocator::MODE_FILL.','.SportScheduleAllocator::MODE_RESET],
        ]);

        try {
            $count = $allocator->allocate($sportEvent, $sportEvent->matches()->get(), $validated['mode']);
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages([
                'schedule' => $exception->getMessage(),
            ]);
        }

        app(OrganizationContext::class)->stamp($event);
        CompetitionUpdated::dispatch($event->id);

        if ($count === 0) {
            return back()->with('toast_info', 'No pending matches needed scheduling.');
        }

        return back()->with('toast_success', $count === 1
            ? '1 match was scheduled.'
            : "{$count} matches were scheduled.");
    }

    private function ensureSportBelongsToEvent(Event $event, SportEvent $sportEvent): void
    {
        if ($sportEvent->event_id !== $event->id) {
            abort(404);
        }
    }

    private function authorizeTournamentMutation(Event $event, SportEvent $sportEvent): void
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);
        $this->ensureSportBelongsToEvent($event, $sportEvent);
        abort_if($sportEvent->isSwiss(), 403, 'Use the Campus Swiss workspace for this activity.');
        $event->abortIfConcluded();
    }
}
