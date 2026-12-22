<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'app' => 'NusaChain REST API',
        'version' => '1.0',
        'status' => 'online',
        'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),
        'docs' => [
            'auth' => ['/api/auth/register', '/api/auth/login', '/api/auth/me', '/api/auth/logout'],
            'public' => ['/api/summary', '/api/berita', '/api/logistik', '/api/komoditas', '/api/aduan'],
            'mobile_v1' => ['/api/v1/summary', '/api/v1/logistik', '/api/v1/komoditas', '/api/v1/aduan', '/api/v1/berita'],
        ],
    ]);
});
