<?php

use App\Models\Event;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Moves events through published -> ongoing -> completed and emails registrants
// the moment an event starts, even when nobody is browsing the site.
Schedule::call(fn () => Event::syncLifecycleStatuses())
    ->name('sync-event-lifecycle')
    ->everyMinute()
    ->withoutOverlapping();
