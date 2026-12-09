<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Contracts\Broadcasting\ShouldRescue;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/** Invalidate private admin views after commit without exposing records or trusting count deltas. */
class AdminOverviewUpdated implements ShouldBroadcastNow, ShouldDispatchAfterCommit, ShouldRescue
{
    use Dispatchable, InteractsWithSockets;

    /** @return list<PrivateChannel> */
    public function broadcastOn(): array
    {
        return [new PrivateChannel('admin.overview')];
    }

    public function broadcastAs(): string
    {
        return 'AdminOverviewUpdated';
    }

    /** @return array{refresh: true} */
    public function broadcastWith(): array
    {
        return ['refresh' => true];
    }
}
