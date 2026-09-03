<?php

namespace App\Support;

use Carbon\CarbonInterface;

class AppDateTime
{
    /**
     * Format a datetime as an app-timezone wall clock string for the frontend.
     *
     * Avoids UTC "Z" ISO strings that browsers shift by the user's offset.
     */
    public static function toAppString(?CarbonInterface $value): ?string
    {
        if ($value === null) {
            return null;
        }

        return $value->timezone(config('app.timezone'))->format('Y-m-d\TH:i:s');
    }
}
