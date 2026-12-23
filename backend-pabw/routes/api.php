<?php

use App\Http\Controllers\Api\AuthApiController;
use App\Http\Controllers\Api\CommandCenterApiController;
use App\Http\Controllers\Api\NusaChainApiController;
use Illuminate\Support\Facades\Route;
use Modules\AduanHarga\Http\Controllers\AduanHargaController;

// Autentikasi Internal Petugas (tanpa Register publik)
Route::post('/auth/login', [AuthApiController::class, 'login']);

// Streaming Lampiran Dokumen Publik (agar dapat dibuka di tab baru)
Route::get('/ews/{id}/dokumen', [CommandCenterApiController::class, 'ewsDokumen']);

// Wajib Login Petugas Aktif (Admin / Logistik / Disperindag)
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthApiController::class, 'me']);
    Route::post('/auth/logout', [AuthApiController::class, 'logout']);

    Route::get('/command-center', [CommandCenterApiController::class, 'overview']);
    Route::get('/summary', [NusaChainApiController::class, 'summary']);
    Route::get('/ews', [CommandCenterApiController::class, 'ewsIndex']);

    Route::get('/berita', [NusaChainApiController::class, 'berita']);
    Route::get('/berita/{id}', [NusaChainApiController::class, 'beritaShow']);

    // Khusus Disperindag & Admin
    Route::middleware('role:admin,disperindag')->group(function () {
        Route::post('/ews', [CommandCenterApiController::class, 'ewsStore']);
    });

    // Rilis Berita: Admin & Disperindag (semua kategori); Logistik (khusus Info Pelayaran, dicek di controller)
    Route::middleware('role:admin,disperindag,logistik')->group(function () {
        Route::post('/berita', [CommandCenterApiController::class, 'beritaStore']);
        Route::patch('/berita/{id}', [CommandCenterApiController::class, 'beritaUpdate']);
        Route::delete('/berita/{id}', [CommandCenterApiController::class, 'beritaDestroy']);
    });
});

// Kompatibilitas Penuh Aplikasi Mobile Warga Flutter (mobile-dppb, tanpa login)
Route::prefix('v1')->group(function () {
    Route::get('summary', [NusaChainApiController::class, 'summary']);
    Route::get('logistik', [NusaChainApiController::class, 'logistik']);
    Route::get('komoditas', [NusaChainApiController::class, 'komoditas']);
    Route::get('aduan', [NusaChainApiController::class, 'aduanIndex']);
    Route::post('aduan', [NusaChainApiController::class, 'aduanStore']);
    Route::get('aduan/{id}/foto', [AduanHargaController::class, 'foto']);
    Route::get('berita', [NusaChainApiController::class, 'berita']);
});
