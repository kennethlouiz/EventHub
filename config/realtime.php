<?php

// Public settings go to browsers; internal publishing uses broadcasting.php.
// A shared live-score cache is required if app processes span multiple replicas.
return [
    'enabled' => env('BROADCAST_CONNECTION', 'null') === 'reverb' && (bool) env('REVERB_APP_KEY'),
    'key' => env('REVERB_APP_KEY'),
    'host' => env('REVERB_PUBLIC_HOST', parse_url((string) env('APP_URL', 'http://localhost'), PHP_URL_HOST)),
    'port' => (int) env('REVERB_PUBLIC_PORT', 8081),
    'scheme' => env('REVERB_PUBLIC_SCHEME', 'http'),
    'live_score_cache_store' => env('LIVE_SCORE_CACHE_STORE', 'file'),
];
