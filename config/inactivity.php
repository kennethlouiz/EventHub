<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Inactivity Timeout
    |--------------------------------------------------------------------------
    |
    | The number of minutes after which an inactive user will be logged out.
    | This is enforced on the client-side with a warning modal.
    |
    */
    'timeout_minutes' => (int) env('INACTIVITY_TIMEOUT_MINUTES', 30),

    /*
    |--------------------------------------------------------------------------
    | Warning Threshold
    |--------------------------------------------------------------------------
    |
    | The number of minutes before the inactivity timeout when the warning
    | modal should be displayed to the user.
    |
    */
    'warning_minutes_before' => 1,
];
