<?php

use Illuminate\Support\Facades\Route;
use Modules\Logistik\Http\Controllers\LogistikController;

Route::middleware(['auth:sanctum', 'active'])->group(function () {
    Route::get('/logistik', [LogistikController::class, 'index']);
    Route::get('/logistik/{id}', [LogistikController::class, 'show']);
    Route::get('/penerimaan-pasokan', [LogistikController::class, 'penerimaanIndex']);

    Route::middleware('role:admin,logistik')->group(function () {
        Route::post('/logistik', [LogistikController::class, 'store']);
        Route::patch('/logistik/{id}', [LogistikController::class, 'update']);
        Route::delete('/logistik/{id}', [LogistikController::class, 'destroy']);
        Route::post('/logistik/{id}/terima-pasokan', [LogistikController::class, 'terimaPasokan']);
    });
});
