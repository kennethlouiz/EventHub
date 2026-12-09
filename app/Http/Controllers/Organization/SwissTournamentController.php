<?php

namespace App\Http\Controllers\Organization;

use App\Events\CompetitionUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\SwissMutationRequest;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SwissTournament;
use App\Support\OrganizationContext;
use App\Support\SwissTournamentService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Expose managed cultural/sport Swiss workspaces and operation dispatch.
 *
 * Resolves the category under its event, checks competition access, then passes
 * validated mutation payloads/revisions to the shared Swiss domain service.
 */
class SwissTournamentController extends Controller
{
    public function show(Event $event, CulturalEvent $culturalEvent, SwissTournamentService $service): Response
    {
        return $this->workspace($event, $culturalEvent, $service);
    }

    public function showSport(Event $event, SportEvent $sportEvent, SwissTournamentService $service): Response
    {
        return $this->workspace($event, $sportEvent, $service);
    }

    public function update(SwissMutationRequest $request, Event $event, CulturalEvent $culturalEvent, SwissTournamentService $service): RedirectResponse
    {
        return $this->mutate($request, $event, $culturalEvent, $service);
    }

    public function updateSport(SwissMutationRequest $request, Event $event, SportEvent $sportEvent, SwissTournamentService $service): RedirectResponse
    {
        return $this->mutate($request, $event, $sportEvent, $service);
    }

    private function workspace(Event $event, CulturalEvent|SportEvent $owner, SwissTournamentService $service): Response
    {
        $tournament = $this->resolve($event, $owner, 'view');

        return Inertia::render('organization/events/swiss', [
            'event' => [
                'id' => $event->id, 'title' => $event->title,
                'competition_kind' => $event->competition_kind,
                'public_results_url' => $event->publicCompetitionResultsUrl(),
                'games_start_date' => $event->games_start_date?->format('Y-m-d'),
                'effective_games_start_date' => $event->effectiveGamesStartDate()?->format('Y-m-d'),
            ],
            'ownerType' => $owner instanceof SportEvent ? 'sport' : 'legacy_cultural',
            'category' => ['id' => $owner->id, 'name' => $owner instanceof SportEvent ? $owner->sport_type : $owner->cultural_type, 'rules' => $owner->rules_guidelines ?? ''],
            'tournament' => $service->view($tournament, true),
            'canManage' => Gate::forUser(app(OrganizationContext::class)->organization())->allows('update', $event),
            'registrants' => $event->registrations()->where('status', 'registered')->with('student')->get()
                ->filter(fn ($registration) => $registration->student !== null)
                ->map(fn ($registration) => ['id' => $registration->student_id, 'name' => $registration->student->name, 'department' => $registration->student->department])->values(),
        ]);
    }

    private function mutate(SwissMutationRequest $request, Event $event, CulturalEvent|SportEvent $owner, SwissTournamentService $service): RedirectResponse
    {
        $tournament = $this->resolve($event, $owner, 'update');
        $data = $request->validated();
        $revision = $data['revision'];
        DB::transaction(function () use ($request, $event, $owner, $service, $tournament, $data, $revision): void {
            match ($request->route('operation')) {
                'configuration' => $service->configure($owner, [...$data['swiss'], 'rules_guidelines' => $data['rules_guidelines']], $revision),
                'players' => $service->addPlayer($tournament, $revision, $data['student_id']),
                'seeds' => $service->reorder($tournament, $revision, $data['player_ids']),
                'withdraw' => $service->withdraw($tournament, $revision, (int) $request->route('player'), $data['withdrawn']),
                'remove' => $service->removePlayer($tournament, $revision, (int) $request->route('player')),
                'draft' => $service->draft($tournament, $revision, $data['pairings'] ?? null),
                'publish' => $service->publish($tournament, $revision, (int) $request->route('round')),
                'result' => $service->result($tournament, $revision, (int) $request->route('pairing'), $data['result'], $data['reason'] ?? null),
                'ties' => $service->ties($tournament, $revision, $data['decisions']),
                'finalize' => $service->finalize($tournament, $revision, $data['reason'] ?? null),
                'reopen' => $service->reopen($tournament, $revision, $data['reason']),
            };
            app(OrganizationContext::class)->stamp($event);
        });

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', 'Competition updated.');
    }

    private function resolve(Event $event, CulturalEvent|SportEvent $owner, string $ability): SwissTournament
    {
        Gate::forUser(app(OrganizationContext::class)->organization())->authorize($ability, $event);
        $validMode = $owner instanceof SportEvent
            ? in_array($event->competition_kind, ['sports', 'sports_and_cultural'], true) && $event->competition_ruleset === null
            : $event->competition_kind === 'custom';
        abort_unless($owner->event_id === $event->id && $owner->isSwiss() && $validMode, 404);

        return $owner->swissTournament()->firstOrFail();
    }
}
