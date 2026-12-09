<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Contracts\Broadcasting\ShouldRescue;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Immediately publish a transient score display on the private competition channel.
 *
 * Unlike CompetitionUpdated, this event has no after-commit contract. Its public
 * payload omits score_details and does not establish a committed match result.
 * Broadcast failures are rescued; polling/authoritative reloads remain necessary.
 */
class LiveSportScoreUpdated implements ShouldBroadcastNow, ShouldRescue
{
    use Dispatchable, InteractsWithSockets;

    /**
     * @param  array{home_score: int, away_score: int, score_details: array<string, mixed>|null, score_display: string|null}  $score
     */
    public function __construct(public int $eventId, public int $matchId, public array $score) {}

    /** @return array<int, PrivateChannel> */
    public function broadcastOn(): array
    {
        return [new PrivateChannel('competition.'.$this->eventId)];
    }

    public function broadcastAs(): string
    {
        return 'LiveSportScoreUpdated';
    }

    /** @return array<string, mixed> */
    public function broadcastWith(): array
    {
        return [
            'event_id' => $this->eventId,
            'match_id' => $this->matchId,
            'home_score' => $this->score['home_score'],
            'away_score' => $this->score['away_score'],
            'score_display' => $this->score['score_display'],
        ];
    }
}
