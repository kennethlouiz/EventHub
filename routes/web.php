<?php

use App\Http\Controllers\Auth\GoogleController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\RegisterController;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Features;

/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/

Route::inertia('/', 'welcome', [
    'canRegister' => Features::enabled(Features::registration()),
])->name('home');

/*
|--------------------------------------------------------------------------
| Guest Auth Routes (Login, Register, Google OAuth)
|--------------------------------------------------------------------------
*/

Route::middleware('guest')->group(function () {
    // Custom login (multi-guard)
    Route::get('login', [LoginController::class, 'showLoginForm'])->name('login');
    Route::post('login', [LoginController::class, 'login']);

    // Custom registration (multi-guard)
    Route::get('register', [RegisterController::class, 'showRegistrationForm'])->name('register');
    Route::post('register', [RegisterController::class, 'register']);

    // Google OAuth
    Route::get('/auth/google/{role}/redirect', [GoogleController::class, 'redirect'])
        ->middleware('guest')
        ->name('google.redirect')
        ->where('role', 'student|organization');

    Route::get('/auth/google/callback', [GoogleController::class, 'callback'])
        ->middleware('guest')
        ->name('google.callback');
});

// Logout (requires auth)
Route::post('logout', [LoginController::class, 'logout'])
    ->name('logout')
    ->middleware('role:student,organization,admin');

/*
|--------------------------------------------------------------------------
| Authenticated & Verified Routes
|--------------------------------------------------------------------------
*/

Route::middleware(['role:student,organization,admin'])->group(function () {

    // Dashboard redirect — sends user to their role-specific dashboard
    Route::get('dashboard', function () {
        // Detect which guard is active
        if (auth('admin')->check()) {
            return redirect()->route('admin.dashboard');
        }
        if (auth('organization')->check()) {
            return redirect()->route('organization.dashboard');
        }

        return redirect()->route('student.dashboard');
    })->name('dashboard');

    // ─── Admin Routes ──────────────────────────────────────────
    Route::middleware('role:admin')->prefix('admin')->name('admin.')->group(function () {
        Route::inertia('dashboard', 'admin/dashboard')->name('dashboard');
        Route::inertia('organizations', 'admin/organizations')->name('organizations');
        Route::inertia('users', 'admin/users')->name('users');
        Route::inertia('events', 'admin/events')->name('events');
        Route::inertia('reports', 'admin/reports')->name('reports');
        Route::inertia('settings', 'admin/settings')->name('settings');
    });

    // ─── Organization Routes ───────────────────────────────────
    Route::middleware('role:organization')->prefix('organization')->name('organization.')->group(function () {
        Route::inertia('dashboard', 'organization/dashboard')->name('dashboard');
        Route::inertia('profile', 'organization/profile')->name('profile');
        Route::inertia('events', 'organization/events')->name('events');
        Route::inertia('participants', 'organization/participants')->name('participants');
        Route::inertia('attendance', 'organization/attendance')->name('attendance');
        Route::inertia('evaluations', 'organization/evaluations')->name('evaluations');
        Route::inertia('reports', 'organization/reports')->name('reports');
        Route::inertia('sports', 'organization/sports')->name('sports'); // Added
    });

    // ─── Student Routes ────────────────────────────────────────
    Route::middleware('role:student')->prefix('student')->name('student.')->group(function () {
        Route::inertia('dashboard', 'student/dashboard')->name('dashboard');
        Route::inertia('events', 'student/events')->name('events');
        Route::inertia('my-events', 'student/my-events')->name('my-events');
        Route::inertia('attendance', 'student/attendance')->name('attendance');
        Route::inertia('evaluations', 'student/evaluations')->name('evaluations');
        Route::inertia('certificates', 'student/certificates')->name('certificates');
        Route::inertia('sports', 'student/sports')->name('sports');
    });
});

require __DIR__.'/settings.php';
