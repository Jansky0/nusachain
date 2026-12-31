<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

$serveSpaOrJson = function (Request $request) {
    $spaPath = public_path('spa.html');
    if (is_file($spaPath)) {
        return response((string) file_get_contents($spaPath), 200, [
            'Content-Type' => 'text/html; charset=UTF-8',
            'X-Content-Type-Options' => 'nosniff',
            'X-Frame-Options' => 'DENY',
            'Referrer-Policy' => 'strict-origin-when-cross-origin',
            'Permissions-Policy' => 'camera=(), microphone=(), geolocation=()',
            'Cache-Control' => 'no-cache, must-revalidate',
        ]);
    }

    if ($request->path() !== '/') {
        abort(404);
    }

    return response()->json([
        'app' => 'NusaChain REST API',
        'version' => '1.0',
        'status' => 'online',
        'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),
        'docs' => [
            'auth' => ['/api/auth/login', '/api/auth/me', '/api/auth/logout'],
            'public' => ['/api/health'],
            'mobile_v1' => ['/api/v1/summary', '/api/v1/logistik', '/api/v1/komoditas', '/api/v1/aduan', '/api/v1/berita'],
        ],
    ]);
};

Route::get('/', $serveSpaOrJson);

Route::get('/{any}', $serveSpaOrJson)
    ->where('any', '^(?!api(?:/|$)|up$|storage(?:/|$)|vendor(?:/|$)|\.).+$');
