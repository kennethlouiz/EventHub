<?php

use App\Models\Event;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Moves events through published -> ongoing -> completed and emails registrants
// on the next scheduler tick after it starts, even without page requests.
Schedule::call(fn () => Event::syncLifecycleStatuses())
    ->name('sync-event-lifecycle')
    ->everyMinute()
    ->withoutOverlapping();
