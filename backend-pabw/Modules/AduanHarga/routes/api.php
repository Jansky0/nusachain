<?php

use Illuminate\Support\Facades\Route;
use Modules\AduanHarga\Http\Controllers\AduanHargaController;

// Streaming foto bukti (publik agar <img src="..."> dan tab unduh bekerja langsung)
Route::get('/aduan/{id}/foto', [AduanHargaController::class, 'foto']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/aduan', [AduanHargaController::class, 'index']);
    Route::get('/aduan/{id}', [AduanHargaController::class, 'show']);

    // Validasi, disposisi, dan kelola aduan warga: Petugas Disperindag & Admin
    Route::middleware('role:admin,disperindag')->group(function () {
        Route::post('/aduan', [AduanHargaController::class, 'store']);
        Route::patch('/aduan/{id}', [AduanHargaController::class, 'update']);
        Route::delete('/aduan/{id}', [AduanHargaController::class, 'destroy']);
    });
});
