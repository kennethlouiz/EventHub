<?php

return [
    /*
    |--------------------------------------------------------------------------
    | VoltTest Configuration
    |--------------------------------------------------------------------------
    */
    'name' => env('VOLTTEST_NAME', 'EventHub Load Test'),
    'description' => env('VOLTTEST_DESCRIPTION', 'Performance and stress testing for EventHub'),

    /*
    |--------------------------------------------------------------------------
    | Load Configuration
    |--------------------------------------------------------------------------
    */
    'virtual_users' => env('VOLTTEST_VIRTUAL_USERS', 10),
    'duration' => env('VOLTTEST_DURATION'),
    'ramp_up' => env('VOLTTEST_RAMP_UP', null),

    'stages' => [],
    'regions' => [],

    'http_debug' => env('VOLTTEST_HTTP_DEBUG', false),

    /*
    |--------------------------------------------------------------------------
    | Test Paths
    |--------------------------------------------------------------------------
    */
    'test_paths' => app_path('VoltTests'),
    'reports_path' => storage_path('volttest/reports'),
    'save_reports' => env('VOLTTEST_SAVE_REPORTS', true),

    /*
    |--------------------------------------------------------------------------
    | Base URL for the application under test
    |--------------------------------------------------------------------------
    */
    'use_base_url' => env('VOLTTEST_USE_BASE_URL', true),
    'base_url' => env('VOLTTEST_BASE_URL', 'http://127.0.0.1:18080'),
    'event_id' => env('VOLTTEST_EVENT_ID'),
    'isolated' => [
        'enabled' => env('VOLTTEST_ISOLATED', false),
        'run_id' => env('STRESS_RUN_ID'),
    ],
    'bypass_csrf' => env('VOLTTEST_BYPASS_CSRF', true),

    /*
    |--------------------------------------------------------------------------
    | CSV Data Source Configuration
    |--------------------------------------------------------------------------
    */
    'csv_data' => [
        'path' => base_path('tests/Fixtures'),
        'validate_files' => true,
        'default_distribution' => 'unique',
        'default_headers' => true,
    ],

    'cloud' => [
        'enabled' => env('VOLTTEST_CLOUD_ENABLED', false),
        'api_key' => env('VOLTTEST_API_KEY'),
    ],
];
