<?php

$defaultOrigins = env('APP_ENV', 'production') === 'production'
    ? 'https://allocat-ph.vercel.app'
    : 'http://localhost:5173,http://127.0.0.1:5173,https://allocat-ph.vercel.app';

$origins = array_values(array_filter(array_map(
    static fn (string $origin): string => rtrim(trim($origin), '/'),
    explode(',', (string) env('FRONTEND_URLS', $defaultOrigins))
)));

return [
    'paths' => ['api/*', 'up'],

    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],

    'allowed_origins' => $origins,

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['Accept', 'Authorization', 'Content-Type', 'X-Requested-With'],

    'exposed_headers' => ['Retry-After'],

    // Cache CORS preflight responses for 24h to avoid redundant OPTIONS round-trips on writes
    'max_age' => 86400,

    'supports_credentials' => false,
];
