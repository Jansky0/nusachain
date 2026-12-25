<?php

use Illuminate\Support\Facades\Route;
use Modules\Komoditas\Http\Controllers\KomoditasController;

Route::middleware(['auth:sanctum', 'active'])->group(function () {
    Route::get('/komoditas', [KomoditasController::class, 'index']);
    Route::get('/komoditas/{id}', [KomoditasController::class, 'show']);

    // Pembaruan stok fisik gudang penyangga: Petugas Logistik & Admin
    Route::middleware('role:admin,logistik')->group(function () {
        Route::patch('/stok-gudang/{id}', [KomoditasController::class, 'updateStok']);
    });

    // Master CRUD Komoditas & Regulasi Harga Acuan: Petugas Disperindag & Admin
    Route::middleware('role:admin,disperindag')->group(function () {
        Route::post('/komoditas', [KomoditasController::class, 'store']);
        Route::patch('/komoditas/{id}', [KomoditasController::class, 'update']);
        Route::delete('/komoditas/{id}', [KomoditasController::class, 'destroy']);
    });
});
