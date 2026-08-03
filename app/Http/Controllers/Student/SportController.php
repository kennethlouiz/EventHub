<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Http\Resources\SportMatchResource;
use App\Http\Resources\SportTeamResource;
use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Support\AppDateTime;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class SportController extends Controller
{
    /**
     * List sports and cultural competitions with live match data for students.
     */
    public function index(): Response
    {
        Event::syncLifecycleStatuses();

        $events = Event::query()
            ->whereIn('status', ['published', 'ongoing'])
            ->where(function ($query): void {
                $query->whereHas('sportEvents')
                    ->orWhereHas('culturalEvents');
            })
            ->with(['organization', 'sportEvents', 'culturalEvents'])
            ->orderBy('start_datetime')
            ->get();

        $sportEventIds = $events
            ->flatMap(fn (Event $event) => $event->sportEvents->pluck('id'))
            ->unique()
            ->values();

        $matchRelations = [
            'homeTeam',
            'awayTeam',
            'sportEvent.event.organization',
        ];

        $liveMatches = SportMatch::query()
            ->whereIn('sport_event_id', $sportEventIds)
            ->where('status', SportMatch::STATUS_IN_PROGRESS)
            ->with($matchRelations)
            ->orderBy('scheduled_at')
            ->limit(12)
            ->get();

        $upcomingMatches = SportMatch::query()
            ->whereIn('sport_event_id', $sportEventIds)
            ->where('status', SportMatch::STATUS_SCHEDULED)
            ->with($matchRelations)
            ->orderBy('scheduled_at')
            ->limit(12)
            ->get();

        $recentMatches = SportMatch::query()
            ->whereIn('sport_event_id', $sportEventIds)
            ->where('status', SportMatch::STATUS_COMPLETED)
            ->with($matchRelations)
            ->latest('updated_at')
            ->limit(12)
            ->get();

        $tournaments = SportEvent::query()
            ->whereIn('id', $sportEventIds)
            ->with([
                'event.organization',
                'teams' => fn ($query) => $query->orderBy('seed')->orderBy('name'),
                'matches' => fn ($query) => $query
                    ->with(['homeTeam', 'awayTeam'])
                    ->orderBy('round')
                    ->orderBy('scheduled_at')
                    ->orderBy('id'),
            ])
            ->orderBy('sport_type')
            ->get()
            ->map(fn (SportEvent $sportEvent) => $this->tournamentPayload($sportEvent))
            ->values()
            ->all();

        return Inertia::render('student/sports', [
            'events' => EventResource::collection($events),
            'liveMatches' => $this->matchPayloads($liveMatches),
            'upcomingMatches' => $this->matchPayloads($upcomingMatches),
            'recentMatches' => $this->matchPayloads($recentMatches),
            'tournaments' => $tournaments,
        ]);
    }

    /**
     * @param  Collection<int, SportMatch>  $matches
     * @return list<array<string, mixed>>
     */
    private function matchPayloads(Collection $matches): array
    {
        return $matches
            ->map(fn (SportMatch $match) => $this->matchPayload($match))
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function matchPayload(SportMatch $match): array
    {
        $sportEvent = $match->sportEvent;
        $event = $sportEvent?->event;

        return [
            'id' => $match->id,
            'round' => (int) $match->round,
            'scheduled_at' => AppDateTime::toAppString($match->scheduled_at),
            'venue' => $match->venue,
            'status' => $match->status,
            'home_score' => $match->home_score,
            'away_score' => $match->away_score,
            'home_team_id' => $match->home_team_id,
            'away_team_id' => $match->away_team_id,
            'home_team' => $match->homeTeam
                ? (new SportTeamResource($match->homeTeam))->resolve()
                : null,
            'away_team' => $match->awayTeam
                ? (new SportTeamResource($match->awayTeam))->resolve()
                : null,
            'winner_team_id' => $match->winnerTeamId(),
            'sport_type' => $sportEvent?->sport_type,
            'event_title' => $event?->title,
            'organization_name' => $event?->organization?->name,
            'display_venue' => $match->venue ?: ($sportEvent?->sport_venue ?: $event?->venue),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function tournamentPayload(SportEvent $sportEvent): array
    {
        $event = $sportEvent->event;

        return [
            'id' => $sportEvent->id,
            'event_id' => $sportEvent->event_id,
            'sport_type' => $sportEvent->sport_type,
            'format' => $sportEvent->format,
            'bracket_format' => $sportEvent->bracket_format,
            'sport_venue' => $sportEvent->sport_venue,
            'event' => [
                'id' => $event?->id,
                'title' => $event?->title,
                'status' => $event?->status,
                'organization_name' => $event?->organization?->name,
            ],
            'teams' => SportTeamResource::collection($sportEvent->teams)->resolve(),
            'matches' => SportMatchResource::collection($sportEvent->matches)->resolve(),
            'standings' => $this->standingsFor($sportEvent),
        ];
    }

    /**
     * @return list<array{rank: int, team_id: int, team: string, department: string|null, wins: int, losses: int, draws: int, points: int}>
     */
    private function standingsFor(SportEvent $sportEvent): array
    {
        /** @var Collection<int, array{team_id: int, team: string, department: string|null, wins: int, losses: int, draws: int, points: int}> $rows */
        $rows = $sportEvent->teams->mapWithKeys(function (SportTeam $team) {
            return [
                $team->id => [
                    'team_id' => $team->id,
                    'team' => $team->name,
                    'department' => $team->department,
                    'wins' => 0,
                    'losses' => 0,
                    'draws' => 0,
                    'points' => 0,
                ],
            ];
        });

        foreach ($sportEvent->matches as $match) {
            if ($match->status !== SportMatch::STATUS_COMPLETED) {
                continue;
            }

            $homeId = $match->home_team_id;
            $awayId = $match->away_team_id;
            $winnerId = $match->winnerTeamId();

            if ($winnerId === null) {
                if ($homeId !== null && $rows->has($homeId)) {
                    $row = $rows->get($homeId);
                    $row['draws']++;
                    $row['points'] += 1;
                    $rows->put($homeId, $row);
                }

                if ($awayId !== null && $rows->has($awayId)) {
                    $row = $rows->get($awayId);
                    $row['draws']++;
                    $row['points'] += 1;
                    $rows->put($awayId, $row);
                }

                continue;
            }

            $loserId = $winnerId === $homeId ? $awayId : $homeId;

            if ($rows->has($winnerId)) {
                $row = $rows->get($winnerId);
                $row['wins']++;
                $row['points'] += 3;
                $rows->put($winnerId, $row);
            }

            if ($loserId !== null && $rows->has($loserId)) {
                $row = $rows->get($loserId);
                $row['losses']++;
                $rows->put($loserId, $row);
            }
        }

        return $rows
            ->sort(function (array $a, array $b): int {
                return [$b['points'], $b['wins'], $a['team']] <=> [$a['points'], $a['wins'], $b['team']];
            })
            ->values()
            ->map(function (array $row, int $index): array {
                return [
                    'rank' => $index + 1,
                    ...$row,
                ];
            })
            ->all();
    }
}
