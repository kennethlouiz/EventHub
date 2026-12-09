<?php

use App\Broadcasting\CompetitionChannel;
use App\Models\Admin;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('admin.overview', fn (mixed $user): bool => $user instanceof Admin, [
    'guards' => ['admin'],
]);

Broadcast::channel('competition.{event}', CompetitionChannel::class, [
    'guards' => ['admin', 'organization', 'student'],
]);
