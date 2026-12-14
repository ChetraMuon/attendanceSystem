<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Attendance timezone settings
    |--------------------------------------------------------------------------
    |
    | The grace period is the number of minutes after an office's configured
    | start time before a check-in is recorded as late. GPS/IP checks are
    | performed server-side and cannot be influenced by the client.
    |
    */
    'grace_minutes' => (int) env('ATTENDANCE_GRACE_MINUTES', 10),

    'timezone' => env('ATTENDANCE_TIMEZONE', env('APP_TIMEZONE', 'UTC')),
];
