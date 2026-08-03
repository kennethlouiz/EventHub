<?php

use App\Http\Controllers\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Admin\EventController as AdminEventController;
use App\Http\Controllers\Admin\OrganizationController as AdminOrganizationController;
use App\Http\Controllers\Admin\ReportController as AdminReportController;
use App\Http\Controllers\Admin\SettingsController as AdminSettingsController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\Auth\GoogleController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\Organization\AttendanceController as OrganizationAttendanceController;
use App\Http\Controllers\Organization\AttendanceScanController as OrganizationAttendanceScanController;
use App\Http\Controllers\Organization\AttendanceSessionController as OrganizationAttendanceSessionController;
use App\Http\Controllers\Organization\DashboardController as OrganizationDashboardController;
use App\Http\Controllers\Organization\EventController as OrganizationEventController;
use App\Http\Controllers\Organization\OfficerController as OrganizationOfficerController;
use App\Http\Controllers\Organization\ParticipantController as OrganizationParticipantController;
use App\Http\Controllers\Organization\ProfileCompletionController as OrganizationProfileCompletionController;
use App\Http\Controllers\Organization\ProfileController as OrganizationProfileController;
use App\Http\Controllers\Organization\RegistrationFormController as OrganizationRegistrationFormController;
use App\Http\Controllers\Organization\SportController as OrganizationSportController;
use App\Http\Controllers\Organization\SportMatchController as OrganizationSportMatchController;
use App\Http\Controllers\Organization\SportTeamController as OrganizationSportTeamController;
use App\Http\Controllers\Organization\TournamentController as OrganizationTournamentController;
use App\Http\Controllers\Student\AttendanceQrController as StudentAttendanceQrController;
use App\Http\Controllers\Student\DashboardController as StudentDashboardController;
use App\Http\Controllers\Student\EventController as StudentEventController;
use App\Http\Controllers\Student\OrganizationController as StudentOrganizationController;
use App\Http\Controllers\Student\ProfileCompletionController as StudentProfileCompletionController;
use App\Http\Controllers\Student\ReceiptController as StudentReceiptController;
use App\Http\Controllers\Student\RegistrationController as StudentRegistrationController;
use App\Http\Controllers\Student\SportController as StudentSportController;
use Illuminate\Foundation\Auth\EmailVerificationRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/

Route::inertia('/', 'welcome', [
    'canRegister' => true,
])->name('home');

Route::get('/keep-alive', fn () => response()->json(['status' => 'ok']))->name('keep-alive');

/*
|--------------------------------------------------------------------------
| Guest Auth Routes (Login, Register, Google OAuth)
|--------------------------------------------------------------------------
*/

Route::middleware('guest')->group(function () {
    // Custom login (multi-guard)
    Route::get('login', [LoginController::class, 'showLoginForm'])->name('login');
    Route::post('login', [LoginController::class, 'login']);

    // Registration is Google-only; this page just presents the Google sign-up.
    Route::get('register', [RegisterController::class, 'showRegistrationForm'])->name('register');

    // Google OAuth
    Route::get('/auth/google/{role}/redirect', [GoogleController::class, 'redirect'])
        ->middleware('guest')
        ->name('google.redirect')
        ->where('role', 'student|organization');

    Route::get('/auth/google/callback', [GoogleController::class, 'callback'])
        ->middleware('guest')
        ->name('google.callback');
});

/*
|--------------------------------------------------------------------------
| Email Verification Routes
|--------------------------------------------------------------------------
*/

Route::middleware('auth')->group(function () {
    // Show email verification notice
    Route::get('email/verify', function () {
        return Inertia::render('auth/verify-email');
    })->name('verification.notice');

    // Verify email address via link
    Route::get('email/verify/{id}/{hash}', function (EmailVerificationRequest $request) {
        $request->fulfill();

        return redirect('/dashboard')->with('status', 'Email verified successfully!');
    })->middleware('signed')->name('verification.verify');

    // Resend verification email
    Route::post('email/verification-notification', function (Request $request) {
        // Get the currently authenticated user from any guard
        $user = auth('student')->user() ?? auth('organization')->user() ?? auth('admin')->user();

        if ($user) {
            if ($user->hasVerifiedEmail()) {
                return redirect()->back()->with('status', 'Email already verified!');
            }
            $user->sendEmailVerificationNotification();
        }

        return back()->with('status', 'Verification link sent!');
    })->middleware(['throttle:6,1'])->name('verification.send');
});

// Logout (requires auth)
Route::post('logout', [LoginController::class, 'logout'])
    ->name('logout')
    ->middleware('role:student,organization,admin');

/*
|--------------------------------------------------------------------------
| Profile Completion Routes (auth required, NOT profile-gated)
|--------------------------------------------------------------------------
*/

Route::middleware('role:student')->group(function () {
    Route::get('student/complete-profile', [StudentProfileCompletionController::class, 'show'])->name('student.profile.complete');
    Route::post('student/complete-profile', [StudentProfileCompletionController::class, 'store'])->name('student.profile.complete.store');
});

Route::middleware('role:organization')->group(function () {
    Route::get('organization/complete-profile', [OrganizationProfileCompletionController::class, 'show'])->name('organization.profile.complete');
    Route::post('organization/complete-profile', [OrganizationProfileCompletionController::class, 'store'])->name('organization.profile.complete.store');
});

/*
|--------------------------------------------------------------------------
| Authenticated & Verified Routes
|--------------------------------------------------------------------------
*/

Route::middleware(['role:student,organization,admin', 'profile.complete'])->group(function () {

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
        Route::get('dashboard', [AdminDashboardController::class, 'index'])->name('dashboard');

        Route::get('organizations', [AdminOrganizationController::class, 'index'])->name('organizations');
        Route::patch('organizations/{organization}', [AdminOrganizationController::class, 'update'])->name('organizations.update');
        Route::delete('organizations/{organization}', [AdminOrganizationController::class, 'destroy'])->name('organizations.destroy');

        Route::get('users', [AdminUserController::class, 'index'])->name('users');
        Route::delete('users/{type}/{id}', [AdminUserController::class, 'destroy'])->name('users.destroy');

        Route::get('events', [AdminEventController::class, 'index'])->name('events');
        Route::patch('events/{event}', [AdminEventController::class, 'update'])->name('events.update');
        Route::delete('events/{event}', [AdminEventController::class, 'destroy'])->name('events.destroy');

        Route::get('reports', [AdminReportController::class, 'index'])->name('reports');
        Route::get('settings', [AdminSettingsController::class, 'edit'])->name('settings');
        Route::patch('settings', [AdminSettingsController::class, 'update'])->name('settings.update');
    });

    // ─── Organization Routes ───────────────────────────────────
    Route::middleware('role:organization')->prefix('organization')->name('organization.')->group(function () {
        Route::get('dashboard', [OrganizationDashboardController::class, 'index'])->name('dashboard');
        Route::get('profile', [OrganizationProfileController::class, 'edit'])->name('profile');
        Route::patch('profile', [OrganizationProfileController::class, 'update'])->name('profile.update');
        Route::get('officers/students', [OrganizationOfficerController::class, 'searchStudents'])->name('officers.students');
        Route::post('officers', [OrganizationOfficerController::class, 'store'])->name('officers.store');
        Route::patch('officers/{officer}', [OrganizationOfficerController::class, 'update'])->name('officers.update');
        Route::delete('officers/{officer}', [OrganizationOfficerController::class, 'destroy'])->name('officers.destroy');
        Route::resource('events', OrganizationEventController::class);
        Route::get('events/{event}/participants', [OrganizationParticipantController::class, 'showForEvent'])->name('events.participants');
        Route::get('events/{event}/registration-form', [OrganizationRegistrationFormController::class, 'edit'])->name('events.registration-form.edit');
        Route::put('events/{event}/registration-form', [OrganizationRegistrationFormController::class, 'update'])->name('events.registration-form.update');
        Route::get('events/{event}/tournament', [OrganizationTournamentController::class, 'index'])->name('events.tournament');
        Route::get('events/{event}/tournament/{sportEvent}', [OrganizationTournamentController::class, 'show'])->name('events.tournament.show');
        Route::post('events/{event}/tournament/{sportEvent}/generate-fixtures', [OrganizationTournamentController::class, 'generateFixtures'])->name('events.tournament.generate-fixtures');
        Route::post('events/{event}/tournament/{sportEvent}/teams', [OrganizationSportTeamController::class, 'store'])->name('events.tournament.teams.store');
        Route::patch('events/{event}/tournament/{sportEvent}/teams/{team}', [OrganizationSportTeamController::class, 'update'])->name('events.tournament.teams.update');
        Route::delete('events/{event}/tournament/{sportEvent}/teams/{team}', [OrganizationSportTeamController::class, 'destroy'])->name('events.tournament.teams.destroy');
        Route::post('events/{event}/tournament/{sportEvent}/matches', [OrganizationSportMatchController::class, 'store'])->name('events.tournament.matches.store');
        Route::patch('events/{event}/tournament/{sportEvent}/matches/{match}', [OrganizationSportMatchController::class, 'update'])->name('events.tournament.matches.update');
        Route::delete('events/{event}/tournament/{sportEvent}/matches/{match}', [OrganizationSportMatchController::class, 'destroy'])->name('events.tournament.matches.destroy');
        Route::get('participants', [OrganizationParticipantController::class, 'index'])->name('participants');
        Route::patch('events/{event}/registrations/{registration}/payment', [OrganizationParticipantController::class, 'updatePayment'])->name('registrations.payment');
        Route::get('attendance', [OrganizationAttendanceController::class, 'index'])->name('attendance');
        Route::post('events/{event}/attendance-sessions', [OrganizationAttendanceSessionController::class, 'store'])->name('events.attendance-sessions.store');
        Route::patch('events/{event}/attendance-sessions/{session}', [OrganizationAttendanceSessionController::class, 'update'])->name('events.attendance-sessions.update');
        Route::delete('events/{event}/attendance-sessions/{session}', [OrganizationAttendanceSessionController::class, 'destroy'])->name('events.attendance-sessions.destroy');
        Route::post('events/{event}/attendance-sessions/{session}/open', [OrganizationAttendanceSessionController::class, 'open'])->name('events.attendance-sessions.open');
        Route::post('events/{event}/attendance-sessions/{session}/close', [OrganizationAttendanceSessionController::class, 'close'])->name('events.attendance-sessions.close');
        Route::post('attendance/scan', [OrganizationAttendanceScanController::class, 'store'])->name('attendance.scan');
        Route::inertia('evaluations', 'organization/evaluations')->name('evaluations');
        Route::inertia('reports', 'organization/reports')->name('reports');
        Route::get('sports', [OrganizationSportController::class, 'index'])->name('sports');
        Route::get('sports/create', [OrganizationSportController::class, 'create'])->name('sports.create');
        Route::post('sports', [OrganizationSportController::class, 'store'])->name('sports.store');
        Route::get('sports/{event}/edit', [OrganizationSportController::class, 'edit'])->name('sports.edit');
        Route::put('sports/{event}', [OrganizationSportController::class, 'update'])->name('sports.update');
    });

    // ─── Student Routes ────────────────────────────────────────
    Route::middleware('role:student')->prefix('student')->name('student.')->group(function () {
        Route::get('dashboard', [StudentDashboardController::class, 'index'])->name('dashboard');
        Route::get('events', [StudentEventController::class, 'index'])->name('events');
        Route::get('my-events', [StudentEventController::class, 'myEvents'])->name('my-events');
        Route::get('events/{event}/attendance-qr', [StudentAttendanceQrController::class, 'show'])->name('events.attendance-qr');
        Route::post('events/{event}/register', [StudentRegistrationController::class, 'store'])->name('events.register');
        Route::get('receipts', [StudentReceiptController::class, 'index'])->name('receipts');
        Route::inertia('evaluations', 'student/evaluations')->name('evaluations');
        Route::inertia('certificates', 'student/certificates')->name('certificates');
        Route::get('sports', [StudentSportController::class, 'index'])->name('sports');
        Route::get('organizations', [StudentOrganizationController::class, 'index'])->name('organizations');
        Route::get('organizations/{organization}', [StudentOrganizationController::class, 'show'])->name('organizations.show');
    });
});

require __DIR__.'/settings.php';
