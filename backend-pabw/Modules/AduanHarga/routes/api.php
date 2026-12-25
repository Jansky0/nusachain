<?php

use Illuminate\Support\Facades\Route;
use Modules\AduanHarga\Http\Controllers\AduanHargaController;

// Streaming foto bukti & tindak lanjut dengan Signed URL sementara (berlaku 30 menit)
Route::get('/aduan/{id}/foto', [AduanHargaController::class, 'foto'])
    ->middleware('signed')
    ->name('aduan.foto');

Route::get('/aduan/{id}/bukti-tindak-lanjut', [AduanHargaController::class, 'buktiTindakLanjut'])
    ->middleware('signed')
    ->name('aduan.bukti_tindak_lanjut');

Route::middleware(['auth:sanctum', 'active'])->group(function () {
    Route::get('/aduan', [AduanHargaController::class, 'index']);
    Route::get('/aduan/{id}', [AduanHargaController::class, 'show']);

    // Validasi, disposisi, dan kelola aduan warga: Petugas Disperindag & Admin
    Route::middleware('role:admin,disperindag')->group(function () {
        Route::post('/aduan', [AduanHargaController::class, 'store']);
        Route::patch('/aduan/{id}', [AduanHargaController::class, 'update']);
        Route::delete('/aduan/{id}', [AduanHargaController::class, 'destroy']);
    });
});
