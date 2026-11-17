<?php

use App\Broadcasting\CompetitionChannel;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('competition.{event}', CompetitionChannel::class, [
    'guards' => ['admin', 'organization', 'student'],
]);
