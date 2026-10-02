<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Inactivity Timeout
    |--------------------------------------------------------------------------
    |
    | The number of minutes of inactivity after which the warning modal
    | is displayed to the user.
    |
    */
    'timeout_minutes' => (float) env('INACTIVITY_TIMEOUT_MINUTES', 30),
    'timeout_minutes_organization' => (float) env('INACTIVITY_TIMEOUT_MINUTES_ORGANIZATION', 30),
    'timeout_minutes_admin' => (float) env('INACTIVITY_TIMEOUT_MINUTES_ADMIN', 30),

    /*
    |--------------------------------------------------------------------------
    | Warning Threshold
    |--------------------------------------------------------------------------
    |
    | The number of seconds / minutes for the countdown modal before the user is
    | automatically logged out.
    |
    */
    'warning_seconds' => (int) env('INACTIVITY_WARNING_SECONDS', 30),
    'warning_minutes' => (float) env('INACTIVITY_WARNING_MINUTES', 0.5),
    'warning_minutes_before' => (float) env('INACTIVITY_WARNING_MINUTES', 0.5),
];
