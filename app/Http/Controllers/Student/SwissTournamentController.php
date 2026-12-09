<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\SportEvent;
use App\Support\SwissTournamentService;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Present student-visible Swiss results using the service's public view.
 *
 * Unpublished pairings, mutation revisions and organizer audit details are not
 * part of the public workspace contract.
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

    private function workspace(Event $event, CulturalEvent|SportEvent $owner, SwissTournamentService $service): Response
    {
        $event->applyScheduleLifecycleStatus();
        $validMode = $owner instanceof SportEvent
            ? in_array($event->competition_kind, ['sports', 'sports_and_cultural'], true) && $event->competition_ruleset === null
            : $event->competition_kind === 'custom';
        abort_unless(in_array($event->status, ['published', 'ongoing', 'completed'], true) && $event->category === 'competition'
            && $owner->event_id === $event->id && $owner->isSwiss() && $validMode, 404);

        return Inertia::render('student/swiss', [
            'event' => [
                'id' => $event->id, 'title' => $event->title,
                'competition_kind' => $event->competition_kind,
                'games_start_date' => $event->games_start_date?->format('Y-m-d'),
                'effective_games_start_date' => $event->effectiveGamesStartDate()?->format('Y-m-d'),
            ],
            'ownerType' => $owner instanceof SportEvent ? 'sport' : 'legacy_cultural',
            'category' => ['id' => $owner->id, 'name' => $owner instanceof SportEvent ? $owner->sport_type : $owner->cultural_type, 'rules' => $owner->rules_guidelines ?? ''],
            'tournament' => $service->view($owner->swissTournament()->firstOrFail(), false),
        ]);
    }
}
