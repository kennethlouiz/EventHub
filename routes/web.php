<?php

use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Features;
use Inertia\Inertia;

Route::inertia('/', 'welcome', [
    'canRegister' => Features::enabled(Features::registration()),
])->name('home');

Route::middleware(['auth', 'verified'])->group(function () {

    // Dashboard redirect — sends user to their role-specific dashboard
    Route::get('dashboard', function () {
        $role = auth()->user()->role;

        return match ($role) {
            'admin' => redirect()->route('admin.dashboard'),
            'organizer' => redirect()->route('organizer.dashboard'),
            default => redirect()->route('student.dashboard'),
        };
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

    // ─── Organizer Routes ──────────────────────────────────────
    Route::middleware('role:organizer')->prefix('organizer')->name('organizer.')->group(function () {
        Route::inertia('dashboard', 'organizer/dashboard')->name('dashboard');
        Route::inertia('organization', 'organizer/organization')->name('organization');
        Route::inertia('events', 'organizer/events')->name('events');
        Route::inertia('participants', 'organizer/participants')->name('participants');
        Route::inertia('attendance', 'organizer/attendance')->name('attendance');
        Route::inertia('evaluations', 'organizer/evaluations')->name('evaluations');
        Route::inertia('reports', 'organizer/reports')->name('reports');
    });

    // ─── Student Routes ────────────────────────────────────────
    Route::middleware('role:student')->prefix('student')->name('student.')->group(function () {
        Route::inertia('dashboard', 'student/dashboard')->name('dashboard');
        Route::inertia('events', 'student/events')->name('events');
        Route::inertia('my-events', 'student/my-events')->name('my-events');
        Route::inertia('attendance', 'student/attendance')->name('attendance');
        Route::inertia('evaluations', 'student/evaluations')->name('evaluations');
        Route::inertia('certificates', 'student/certificates')->name('certificates');
    });

    // Admin routes
    Route::middleware(['auth', 'verified', 'role:admin'])->prefix('admin')->group(function () {
        Route::get('/dashboard', fn() => Inertia::render('admin/dashboard'))->name('admin.dashboard');
        Route::get('/organizations', fn() => Inertia::render('admin/organizations'))->name('admin.organizations');
        Route::get('/users', fn() => Inertia::render('admin/users'))->name('admin.users');
        Route::get('/events', fn() => Inertia::render('admin/events'))->name('admin.events');
        Route::get('/reports', fn() => Inertia::render('admin/reports'))->name('admin.reports');
        Route::get('/settings', fn() => Inertia::render('admin/settings'))->name('admin.settings');
    });

    // Organizer routes
    Route::middleware(['auth', 'verified', 'role:organizer'])->prefix('organizer')->group(function () {
        Route::get('/dashboard', fn() => Inertia::render('organizer/dashboard'))->name('organizer.dashboard');
        Route::get('/organization', fn() => Inertia::render('organizer/organization'))->name('organizer.organization');
        Route::get('/events', fn() => Inertia::render('organizer/events'))->name('organizer.events');
        Route::get('/participants', fn() => Inertia::render('organizer/participants'))->name('organizer.participants');
        Route::get('/attendance', fn() => Inertia::render('organizer/attendance'))->name('organizer.attendance');
        Route::get('/evaluations', fn() => Inertia::render('organizer/evaluations'))->name('organizer.evaluations');
        Route::get('/reports', fn() => Inertia::render('organizer/reports'))->name('organizer.reports');
    });

    // Student routes
    Route::middleware(['auth', 'verified', 'role:student'])->prefix('student')->group(function () {
        Route::get('/dashboard', fn() => Inertia::render('student/dashboard'))->name('student.dashboard');
        Route::get('/events', fn() => Inertia::render('student/events'))->name('student.events');
        Route::get('/my-events', fn() => Inertia::render('student/my-events'))->name('student.my-events');
        Route::get('/attendance', fn() => Inertia::render('student/attendance'))->name('student.attendance');
        Route::get('/evaluations', fn() => Inertia::render('student/evaluations'))->name('student.evaluations');
        Route::get('/certificates', fn() => Inertia::render('student/certificates'))->name('student.certificates');
    });
});

require __DIR__.'/settings.php';
