<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Contracts\Broadcasting\ShouldRescue;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Broadcast an event-ID invalidation after DB commit on a private competition channel.
 *
 * Broadcasts immediately after the commit boundary rather than through a queue.
 * ShouldRescue isolates broadcasting exceptions; consumers reload authoritative
 * props and must not infer that every write produced a delivered notification.
 */
class CompetitionUpdated implements ShouldBroadcastNow, ShouldDispatchAfterCommit, ShouldRescue
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public int $eventId) {}

    /**
     * Get the channels the event should broadcast on.
     *
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('competition.'.$this->eventId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'CompetitionUpdated';
    }

    /** @return array{event_id: int} */
    public function broadcastWith(): array
    {
        return ['event_id' => $this->eventId];
    }
}
