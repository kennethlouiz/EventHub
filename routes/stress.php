<?php

use App\Http\Controllers\StressTestController;
use App\Http\Middleware\EnsureStressTestIsolation;
use Illuminate\Support\Facades\Route;

Route::middleware(EnsureStressTestIsolation::class)->prefix('_stress')->name('stress.')->group(function (): void {
    Route::get('status', [StressTestController::class, 'status'])->name('status');
    Route::middleware('role:student,organization,admin')->group(function (): void {
        Route::post('events/{event}/{workflow}/prepare', [StressTestController::class, 'prepare'])->name('prepare');
        Route::post('events/{event}/{workflow}/verify', [StressTestController::class, 'verify'])->name('verify');
    });
});
