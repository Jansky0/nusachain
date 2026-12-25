<?php

$envOrigins = array_filter(array_map('trim', explode(',', (string) env('CORS_ALLOWED_ORIGINS', ''))));
$frontendUrl = env('FRONTEND_URL', 'http://localhost:5173');
$allowedOrigins = array_values(array_unique(array_filter([$frontendUrl, ...$envOrigins])));
$isProduction = env('APP_ENV', 'local') === 'production';

return [
    'paths' => ['api/*'],

    'allowed_methods' => ['*'],

    'allowed_origins' => $allowedOrigins,

    'allowed_origins_patterns' => $isProduction
        ? []
        : [
            '#^http://localhost(:\d+)?$#',
            '#^http://127\.0\.0\.1(:\d+)?$#',
            '#^http://192\.168\.\d{1,3}\.\d{1,3}(:\d+)?$#',
        ],

    'allowed_headers' => ['Content-Type', 'Authorization', 'Accept', 'X-Requested-With', 'X-Submission-Proof'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,
];
