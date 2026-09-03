<?php

use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;

return [

    /*
    |--------------------------------------------------------------------------
    | Authentication Defaults
    |--------------------------------------------------------------------------
    |
    | This option defines the default authentication "guard" and password
    | reset "broker" for your application. You may change these values
    | as required, but they're a perfect start for most applications.
    |
    */

    'defaults' => [
        'guard' => env('AUTH_GUARD', 'student'),
        'passwords' => env('AUTH_PASSWORD_BROKER', 'students'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Authentication Guards
    |--------------------------------------------------------------------------
    |
    | Three separate guards — one for each user type. Each uses session-based
    | authentication backed by its own Eloquent provider.
    |
    | Supported: "session"
    |
    */

    'guards' => [
        'student' => [
            'driver' => 'session',
            'provider' => 'students',
        ],

        'organization' => [
            'driver' => 'session',
            'provider' => 'organizations',
        ],

        'admin' => [
            'driver' => 'session',
            'provider' => 'admins',
        ],

        // Keep 'web' as a fallback alias for Fortify/framework internals
        'web' => [
            'driver' => 'session',
            'provider' => 'students',
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | User Providers
    |--------------------------------------------------------------------------
    |
    | Each guard has its own Eloquent provider, pointing to a separate model
    | and table. This enables fully separate auth for students, organizations,
    | and admins.
    |
    | Supported: "database", "eloquent"
    |
    */

    'providers' => [
        'students' => [
            'driver' => 'eloquent',
            'model' => Student::class,
        ],

        'organizations' => [
            'driver' => 'eloquent',
            'model' => Organization::class,
        ],

        'admins' => [
            'driver' => 'eloquent',
            'model' => Admin::class,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Resetting Passwords
    |--------------------------------------------------------------------------
    |
    | Each user type has its own password reset token table and provider,
    | so that password reset links work correctly across all three types.
    |
    */

    'passwords' => [
        'students' => [
            'provider' => 'students',
            'table' => 'student_password_reset_tokens',
            'expire' => 60,
            'throttle' => 60,
        ],

        'organizations' => [
            'provider' => 'organizations',
            'table' => 'organization_password_reset_tokens',
            'expire' => 60,
            'throttle' => 60,
        ],

        'admins' => [
            'provider' => 'admins',
            'table' => 'admin_password_reset_tokens',
            'expire' => 60,
            'throttle' => 60,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Password Confirmation Timeout
    |--------------------------------------------------------------------------
    */

    'password_timeout' => env('AUTH_PASSWORD_TIMEOUT', 10800),

];
