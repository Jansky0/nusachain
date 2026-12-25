<?php

use App\Http\Controllers\Api\AuthApiController;
use App\Http\Controllers\Api\CommandCenterApiController;
use App\Http\Controllers\Api\NusaChainApiController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

// Health check untuk monitoring deployment
Route::get('/health', function () {
    $dbOk = true;
    try {
        DB::connection()->getPdo();
    } catch (Throwable) {
        $dbOk = false;
    }

    return response()->json([
        'status' => $dbOk ? 'ok' : 'degraded',
        'database' => $dbOk ? 'connected' : 'disconnected',
        'timestamp' => now()->toIso8601String(),
    ], $dbOk ? 200 : 503);
});

// Autentikasi Internal Petugas (tanpa Register publik, dengan rate limiting)
Route::post('/auth/login', [AuthApiController::class, 'login'])->middleware('throttle:login');

// Streaming Lampiran Dokumen dengan Signed URL sementara (berlaku 30 menit)
Route::get('/ews/{id}/dokumen', [CommandCenterApiController::class, 'ewsDokumen'])
    ->middleware('signed')
    ->name('api.ews.dokumen');

// Wajib Login Petugas Aktif (Admin / Logistik / Disperindag)
Route::middleware(['auth:sanctum', 'active'])->group(function () {
    Route::get('/auth/me', [AuthApiController::class, 'me']);
    Route::post('/auth/logout', [AuthApiController::class, 'logout']);

    Route::get('/command-center', [CommandCenterApiController::class, 'overview']);
    Route::get('/summary', [NusaChainApiController::class, 'summary']);
    Route::get('/ews', [CommandCenterApiController::class, 'ewsIndex']);

    Route::get('/berita', [NusaChainApiController::class, 'berita']);
    Route::get('/berita/{id}', [NusaChainApiController::class, 'beritaShow']);

    // Khusus Admin: Audit log keamanan & aktivitas sistem
    Route::middleware('role:admin')->group(function () {
        Route::get('/audit-logs', [CommandCenterApiController::class, 'auditLogs']);
    });

    // Khusus Disperindag & Admin
    Route::middleware('role:admin,disperindag')->group(function () {
        Route::post('/ews', [CommandCenterApiController::class, 'ewsStore']);
    });

    // Rilis Berita: Admin & Disperindag (semua kategori); Logistik (khusus Info Pelayaran)
    Route::middleware('role:admin,disperindag,logistik')->group(function () {
        Route::post('/berita', [CommandCenterApiController::class, 'beritaStore']);
        Route::patch('/berita/{id}', [CommandCenterApiController::class, 'beritaUpdate']);
        Route::delete('/berita/{id}', [CommandCenterApiController::class, 'beritaDestroy']);
    });
});

// Endpoint Publik Aplikasi Mobile Warga Flutter (mobile-dppb, tanpa login & data sensitif disaring)
Route::prefix('v1')->group(function () {
    Route::get('summary', [NusaChainApiController::class, 'summary']);
    Route::get('logistik', [NusaChainApiController::class, 'logistik']);
    Route::get('komoditas', [NusaChainApiController::class, 'komoditas']);
    Route::get('aduan', [NusaChainApiController::class, 'aduanIndex']);
    Route::get('aduan/track/{token?}', [NusaChainApiController::class, 'aduanTrack'])->middleware('throttle:public-aduan');
    Route::post('aduan', [NusaChainApiController::class, 'aduanStore'])->middleware('throttle:public-aduan');
    Route::get('berita', [NusaChainApiController::class, 'berita']);
});
