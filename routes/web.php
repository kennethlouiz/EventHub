<?php

use App\Http\Controllers\Admin\AcademicCatalogController;
use App\Http\Controllers\Admin\AttentionController;
use App\Http\Controllers\Admin\CalendarController as AdminCalendarController;
use App\Http\Controllers\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Admin\EventController as AdminEventController;
use App\Http\Controllers\Admin\EventVerificationController as AdminEventVerificationController;
use App\Http\Controllers\Admin\OrganizationController as AdminOrganizationController;
use App\Http\Controllers\Admin\OrganizationUpdateRequestController as AdminOrganizationUpdateRequestController;
use App\Http\Controllers\Admin\ReportController as AdminReportController;
use App\Http\Controllers\Admin\SettingsController as AdminSettingsController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\Auth\GoogleController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\HelpController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\Organization\AthleticsResultController as OrganizationAthleticsResultController;
use App\Http\Controllers\Organization\AthleticsRosterController as OrganizationAthleticsRosterController;
use App\Http\Controllers\Organization\AttendanceController as OrganizationAttendanceController;
use App\Http\Controllers\Organization\AttendanceScanController as OrganizationAttendanceScanController;
use App\Http\Controllers\Organization\AttendanceSessionController as OrganizationAttendanceSessionController;
use App\Http\Controllers\Organization\CalendarController as OrganizationCalendarController;
use App\Http\Controllers\Organization\CertificateTemplateController as OrganizationCertificateTemplateController;
use App\Http\Controllers\Organization\CompetitionTeamController as OrganizationCompetitionTeamController;
use App\Http\Controllers\Organization\CulturalScoringController as OrganizationCulturalScoringController;
use App\Http\Controllers\Organization\DashboardController as OrganizationDashboardController;
use App\Http\Controllers\Organization\EvaluationController as OrganizationEvaluationController;
use App\Http\Controllers\Organization\EvaluationFormController as OrganizationEvaluationFormController;
use App\Http\Controllers\Organization\EventAnnouncementController as OrganizationEventAnnouncementController;
use App\Http\Controllers\Organization\EventCollaboratorController;
use App\Http\Controllers\Organization\EventController as OrganizationEventController;
use App\Http\Controllers\Organization\OfficerController as OrganizationOfficerController;
use App\Http\Controllers\Organization\ParticipantController as OrganizationParticipantController;
use App\Http\Controllers\Organization\ProfileCompletionController as OrganizationProfileCompletionController;
use App\Http\Controllers\Organization\ProfileController as OrganizationProfileController;
use App\Http\Controllers\Organization\ReceiptController as OrganizationReceiptController;
use App\Http\Controllers\Organization\ReceiptTemplateController as OrganizationReceiptTemplateController;
use App\Http\Controllers\Organization\RegistrationFormController as OrganizationRegistrationFormController;
use App\Http\Controllers\Organization\RegistrationResponseController as OrganizationRegistrationResponseController;
use App\Http\Controllers\Organization\ReportController as OrganizationReportController;
use App\Http\Controllers\Organization\SportController as OrganizationSportController;
use App\Http\Controllers\Organization\SportMatchController as OrganizationSportMatchController;
use App\Http\Controllers\Organization\SportTeamController as OrganizationSportTeamController;
use App\Http\Controllers\Organization\SwissTournamentController;
use App\Http\Controllers\Organization\TournamentController as OrganizationTournamentController;
use App\Http\Controllers\PublicCompetitionResultsController;
use App\Http\Controllers\PublicStorageController;
use App\Http\Controllers\Settings\AvatarController;
use App\Http\Controllers\Student\AttendanceQrController as StudentAttendanceQrController;
use App\Http\Controllers\Student\CalendarController as StudentCalendarController;
use App\Http\Controllers\Student\CertificateController as StudentCertificateController;
use App\Http\Controllers\Student\DashboardController as StudentDashboardController;
use App\Http\Controllers\Student\EvaluationController as StudentEvaluationController;
use App\Http\Controllers\Student\EventController as StudentEventController;
use App\Http\Controllers\Student\NotificationController as StudentNotificationController;
use App\Http\Controllers\Student\OrganizationController as StudentOrganizationController;
use App\Http\Controllers\Student\ProfileCompletionController as StudentProfileCompletionController;
use App\Http\Controllers\Student\ReceiptController as StudentReceiptController;
use App\Http\Controllers\Student\RegistrationController as StudentRegistrationController;
use App\Http\Controllers\Student\SportController as StudentSportController;
use Illuminate\Foundation\Auth\EmailVerificationRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

require __DIR__.'/stress.php';

/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/

Route::get('/', [HomeController::class, 'index'])->name('home');

Route::get('storage/{path}', PublicStorageController::class)->where('path', '.*')->name('storage.public');

Route::inertia('privacy-policy', 'privacy-policy')->name('privacy-policy');

Route::get('events/{event:share_slug}/results', PublicCompetitionResultsController::class)
    ->where('event', '[a-z][a-z0-9-]*')
    ->name('events.public.results');

Route::get('events/{event:share_slug}', [StudentEventController::class, 'publicShow'])
    ->middleware(['role:student,organization,admin', 'profile.complete'])
    ->where('event', '[a-z][a-z0-9-]*')
    ->name('events.public.show');

Route::get('events/{legacyEvent}', [StudentEventController::class, 'redirectLegacyShareLink'])
    ->middleware(['role:student,organization,admin', 'profile.complete'])
    ->whereNumber('legacyEvent')
    ->name('events.public.legacy');

Route::get('/keep-alive', fn () => response()->json(['status' => 'ok']))->name('keep-alive');

/*
|--------------------------------------------------------------------------
| Guest Auth Routes (Login, Register, Google OAuth)
|--------------------------------------------------------------------------
*/

Route::middleware('guest')->group(function () {
    // Custom login (multi-guard)
    Route::get('login', [LoginController::class, 'showLoginForm'])->name('login');
    Route::post('login', [LoginController::class, 'login'])->middleware('throttle:login');

    // Organization credentials are staged until emailed OTP verification; student OAuth has separate routes.
    Route::get('register', [RegisterController::class, 'showRegistrationForm'])->name('register');
    Route::post('register', [RegisterController::class, 'register']);
    Route::post('register/organization/verify-otp', [RegisterController::class, 'verifyOrganizationOtp'])->name('register.organization.verify-otp');
    Route::post('register/organization/resend-otp', [RegisterController::class, 'resendOrganizationOtp'])->name('register.organization.resend-otp');

    // Google OAuth (restricted to students only)
    Route::get('/auth/google/{role}/redirect', [GoogleController::class, 'redirect'])
        ->middleware('guest')
        ->name('google.redirect')
        ->where('role', 'student');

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
    Route::get('email/verify', function (Request $request) {
        // Get the currently authenticated user from any guard
        $user = auth('student')->user() ?? auth('organization')->user() ?? auth('admin')->user();

        if ($user && $user->hasVerifiedEmail()) {
            return redirect()->route('dashboard');
        }

        return Inertia::render('auth/verify-email');
    })->name('verification.notice');

    // Verify email address via link
    Route::get('email/verify/{id}/{hash}', function (EmailVerificationRequest $request) {
        $request->fulfill();

        return redirect()->route('dashboard', ['verified' => 1])->with('status', 'Email verified successfully!');
    })->middleware('signed')->name('verification.verify');

    // Resend verification email
    Route::post('email/verification-notification', function (Request $request) {
        // Get the currently authenticated user from any guard
        $user = auth('student')->user() ?? auth('organization')->user() ?? auth('admin')->user();

        if ($user) {
            if ($user->hasVerifiedEmail()) {
                return redirect()->route('dashboard');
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
    Route::post('student/avatar', [AvatarController::class, 'store'])->name('student.avatar.store');
    Route::delete('student/avatar', [AvatarController::class, 'destroy'])->name('student.avatar.destroy');
});

Route::middleware('role:organization')->group(function () {
    Route::get('organization/pending-approval', function (Request $request) {
        $organization = $request->user('organization');
        if ($organization && $organization->status === 'approved') {
            return redirect()->route('organization.dashboard');
        }

        return Inertia::render('organization/pending-approval', [
            'organization' => [
                'name' => $organization->name,
                'acronym' => $organization->acronym,
                'email' => $organization->email,
                'status' => $organization->status,
                'department' => $organization->department,
                'affiliation_type' => $organization->affiliation_type,
                'created_at' => optional($organization->created_at)->toFormattedDateString(),
            ],
        ]);
    })->name('organization.pending');

    Route::get('organization/complete-profile', [OrganizationProfileCompletionController::class, 'show'])->name('organization.profile.complete');
    Route::post('organization/complete-profile', [OrganizationProfileCompletionController::class, 'store'])->name('organization.profile.complete.store');
    Route::post('organization/avatar', [AvatarController::class, 'store'])->name('organization.avatar.store');
    Route::delete('organization/avatar', [AvatarController::class, 'destroy'])->name('organization.avatar.destroy');
});

/*
|--------------------------------------------------------------------------
| Authenticated & Profile-Complete Routes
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
            if (auth('organization')->user()->status !== 'approved') {
                return redirect()->route('organization.pending');
            }

            return redirect()->route('organization.dashboard');
        }

        return redirect()->route('student.dashboard');
    })->name('dashboard');

    Route::get('help', [HelpController::class, 'index'])->name('help');

    // ─── Admin Routes ──────────────────────────────────────────
    Route::middleware('role:admin')->prefix('admin')->name('admin.')->group(function () {
        Route::get('attention', AttentionController::class)->name('attention');
        Route::get('academic-catalog', [AcademicCatalogController::class, 'index'])->name('academic-catalog');
        Route::post('colleges', [AcademicCatalogController::class, 'storeCollege'])->name('colleges.store');
        Route::patch('colleges/{college}', [AcademicCatalogController::class, 'updateCollege'])->name('colleges.update');
        Route::delete('colleges/{college}', [AcademicCatalogController::class, 'destroyCollege'])->name('colleges.destroy');
        Route::post('programs', [AcademicCatalogController::class, 'storeProgram'])->name('programs.store');
        Route::patch('programs/{program}', [AcademicCatalogController::class, 'updateProgram'])->name('programs.update');
        Route::delete('programs/{program}', [AcademicCatalogController::class, 'destroyProgram'])->name('programs.destroy');
        Route::get('dashboard', [AdminDashboardController::class, 'index'])->name('dashboard');

        Route::get('organizations', [AdminOrganizationController::class, 'index'])->name('organizations');
        Route::patch('organizations/update-requests/{updateRequest}/approve', [AdminOrganizationUpdateRequestController::class, 'approve'])->name('organizations.update-requests.approve');
        Route::patch('organizations/update-requests/{updateRequest}/reject', [AdminOrganizationUpdateRequestController::class, 'reject'])->name('organizations.update-requests.reject');
        Route::patch('organizations/{organization}', [AdminOrganizationController::class, 'update'])->name('organizations.update');
        Route::patch('organizations/{organization}/toggle-suspension', [AdminOrganizationController::class, 'toggleSuspension'])->name('organizations.toggle-suspension');
        Route::delete('organizations/{organization}', [AdminOrganizationController::class, 'destroy'])->name('organizations.destroy');

        Route::get('users', [AdminUserController::class, 'index'])->name('users');
        Route::delete('users/{type}/{id}', [AdminUserController::class, 'destroy'])->name('users.destroy');

        Route::get('events/verifications', [AdminEventVerificationController::class, 'index'])->name('events.verifications.index');
        Route::get('events/{event}/verification', [AdminEventVerificationController::class, 'show'])->name('events.verifications.show');
        Route::post('events/{event}/verification', [AdminEventVerificationController::class, 'decide'])->name('events.verifications.decide');
        Route::get('events/{event}/proposal', [AdminEventVerificationController::class, 'proposal'])->name('events.proposal');
        Route::get('events', [AdminEventController::class, 'index'])->name('events');
        Route::get('events/{event}', [AdminEventController::class, 'show'])->name('events.show');
        Route::get('calendar', [AdminCalendarController::class, 'index'])->name('calendar');
        Route::patch('events/{event}', [AdminEventController::class, 'update'])->name('events.update');
        Route::delete('events/{event}', [AdminEventController::class, 'destroy'])->name('events.destroy');

        Route::get('reports', [AdminReportController::class, 'index'])->name('reports');
        Route::get('reports/export.pdf', [AdminReportController::class, 'exportPdf'])->name('reports.export.pdf');
        Route::get('settings', [AdminSettingsController::class, 'edit'])->name('settings');
        Route::patch('settings', [AdminSettingsController::class, 'update'])->name('settings.update');
        Route::patch('settings/email', [AdminSettingsController::class, 'updateEmail'])->middleware('throttle:admin-credential-send')->name('settings.email');
        Route::post('settings/email/verify', [AdminSettingsController::class, 'verifyEmailOtp'])->middleware('throttle:admin-credential-verify')->name('settings.email.verify');
        Route::post('settings/email/resend', [AdminSettingsController::class, 'resendEmailOtp'])->middleware('throttle:admin-credential-send')->name('settings.email.resend');
        Route::post('settings/email/cancel', [AdminSettingsController::class, 'cancelEmailChange'])->name('settings.email.cancel');
        Route::post('settings/password/code', [AdminSettingsController::class, 'sendPasswordCode'])->middleware('throttle:admin-credential-send')->name('settings.password.code');
        Route::put('settings/password', [AdminSettingsController::class, 'updatePassword'])->middleware('throttle:admin-credential-verify')->name('settings.password');
    });

    // ─── Organization account-only ─────────────────────────────
    Route::middleware(['role:organization', 'organization.approved', 'event.duty'])->prefix('organization')->name('organization.')->group(function () {
        Route::get('dashboard', [OrganizationDashboardController::class, 'index'])->name('dashboard');
        Route::get('profile', [OrganizationProfileController::class, 'edit'])->name('profile');
        Route::get('receipt-template', fn (): RedirectResponse => to_route('organization.events.index'))->name('receipt-template.legacy');
        Route::get('events/{event}/receipt-template', [OrganizationReceiptTemplateController::class, 'edit'])->name('events.receipt-template.edit');
        Route::post('events/{event}/receipt-template', [OrganizationReceiptTemplateController::class, 'update'])->name('events.receipt-template.update');
        Route::patch('profile', [OrganizationProfileController::class, 'update'])->name('profile.update');
        Route::delete('profile/update-requests/{updateRequest}', [OrganizationProfileController::class, 'cancelUpdateRequest'])->name('profile.update-requests.cancel');
        Route::get('officers/students', [OrganizationOfficerController::class, 'searchStudents'])->name('officers.students');
        Route::post('officers', [OrganizationOfficerController::class, 'store'])->name('officers.store');
        Route::patch('officers/{officer}', [OrganizationOfficerController::class, 'update'])->name('officers.update');
        Route::delete('officers/{officer}', [OrganizationOfficerController::class, 'destroy'])->name('officers.destroy');
    });

    // ─── Organization tools (org account or assigned student officer) ─
    Route::middleware(['organization.access', 'organization.approved', 'event.duty'])->prefix('organization')->name('organization.')->group(function () {
        Route::get('reports', [OrganizationReportController::class, 'index'])->name('reports');
        Route::get('reports/export', [OrganizationReportController::class, 'exportCsv'])->name('reports.export');
        Route::get('reports/export.pdf', [OrganizationReportController::class, 'exportPdf'])->name('reports.export.pdf');
        Route::get('reports/events/{event}', [OrganizationReportController::class, 'show'])->name('reports.events.show');
        Route::get('reports/events/{event}/export.csv', [OrganizationReportController::class, 'exportEventCsv'])->name('reports.events.export.csv');
        Route::get('reports/events/{event}/export.pdf', [OrganizationReportController::class, 'exportEventPdf'])->name('reports.events.export.pdf');
        Route::get('calendar', [OrganizationCalendarController::class, 'index'])->name('calendar');
        Route::get('events/check-venue', [OrganizationEventController::class, 'checkVenueConflict'])->name('events.check-venue');
        Route::get('events/{event}/proposal', [OrganizationEventController::class, 'proposal'])->name('events.proposal');
        Route::post('events/{event}/archive', [OrganizationEventController::class, 'archive'])->name('events.archive');
        Route::post('events/{event}/unarchive', [OrganizationEventController::class, 'unarchive'])->name('events.unarchive');
        Route::patch('events/{event}/toggle-registration', [OrganizationEventController::class, 'toggleRegistration'])->name('events.toggle-registration');
        Route::resource('events', OrganizationEventController::class);
        Route::get('events/{event}/participants', [OrganizationParticipantController::class, 'showForEvent'])->name('events.participants');
        Route::put('events/{event}/collaborators', [EventCollaboratorController::class, 'update'])->name('events.collaborators.update');
        Route::get('events/{event}/registrations/{registration}/receipt', [OrganizationReceiptController::class, 'show'])->name('registrations.receipt.show');
        Route::get('events/{event}/participants/export', [OrganizationParticipantController::class, 'export'])->name('events.participants.export');
        Route::get('events/{event}/registration-form', [OrganizationRegistrationFormController::class, 'edit'])->name('events.registration-form.edit');
        Route::put('events/{event}/registration-form', [OrganizationRegistrationFormController::class, 'update'])->name('events.registration-form.update');
        Route::get('events/{event}/registration-responses', [OrganizationRegistrationResponseController::class, 'show'])->name('events.registration-responses');
        Route::get('events/{event}/registration-responses/export', [OrganizationRegistrationResponseController::class, 'export'])->name('events.registration-responses.export');
        Route::get('events/{event}/registration-responses/export.pdf', [OrganizationRegistrationResponseController::class, 'exportPdf'])->name('events.registration-responses.export-pdf');
        Route::get('events/{event}/evaluation-form', [OrganizationEvaluationFormController::class, 'edit'])->name('events.evaluation-form.edit');
        Route::get('events/{event}/evaluation-responses', [OrganizationEvaluationController::class, 'showForEvent'])->name('events.evaluation-responses');
        Route::put('events/{event}/evaluation-form', [OrganizationEvaluationFormController::class, 'update'])->name('events.evaluation-form.update');
        Route::get('events/{event}/certificate', [OrganizationCertificateTemplateController::class, 'edit'])->name('events.certificate.edit');
        Route::post('events/{event}/certificate', [OrganizationCertificateTemplateController::class, 'update'])->name('events.certificate.update');
        Route::get('events/{event}/certificate/preview.png', [OrganizationCertificateTemplateController::class, 'preview'])->name('events.certificate.preview');
        Route::get('certificate-fonts/{family}.ttf', [OrganizationCertificateTemplateController::class, 'font'])->name('certificate-fonts');
        Route::get('events/{event}/certificate/export.pdf', [OrganizationCertificateTemplateController::class, 'exportBulkPdf'])->name('events.certificate.export-pdf');
        Route::get('events/{event}/tournament/{sportEvent}/swiss', [SwissTournamentController::class, 'showSport'])->name('events.tournament.swiss.show');
        Route::patch('events/{event}/tournament/{sportEvent}/swiss/configuration', [SwissTournamentController::class, 'updateSport'])->defaults('operation', 'configuration')->name('events.tournament.swiss.configuration');
        Route::post('events/{event}/tournament/{sportEvent}/swiss/players', [SwissTournamentController::class, 'updateSport'])->defaults('operation', 'players')->name('events.tournament.swiss.players');
        Route::put('events/{event}/tournament/{sportEvent}/swiss/seeds', [SwissTournamentController::class, 'updateSport'])->defaults('operation', 'seeds')->name('events.tournament.swiss.seeds');
        Route::patch('events/{event}/tournament/{sportEvent}/swiss/players/{player}/withdraw', [SwissTournamentController::class, 'updateSport'])->defaults('operation', 'withdraw')->name('events.tournament.swiss.withdraw');
        Route::delete('events/{event}/tournament/{sportEvent}/swiss/players/{player}', [SwissTournamentController::class, 'updateSport'])->defaults('operation', 'remove')->name('events.tournament.swiss.remove');
        Route::post('events/{event}/tournament/{sportEvent}/swiss/draft', [SwissTournamentController::class, 'updateSport'])->defaults('operation', 'draft')->name('events.tournament.swiss.draft');
        Route::post('events/{event}/tournament/{sportEvent}/swiss/rounds/{round}/publish', [SwissTournamentController::class, 'updateSport'])->defaults('operation', 'publish')->name('events.tournament.swiss.publish');
        Route::patch('events/{event}/tournament/{sportEvent}/swiss/pairings/{pairing}/result', [SwissTournamentController::class, 'updateSport'])->defaults('operation', 'result')->name('events.tournament.swiss.result');
        Route::put('events/{event}/tournament/{sportEvent}/swiss/ties', [SwissTournamentController::class, 'updateSport'])->defaults('operation', 'ties')->name('events.tournament.swiss.ties');
        Route::post('events/{event}/tournament/{sportEvent}/swiss/finalize', [SwissTournamentController::class, 'updateSport'])->defaults('operation', 'finalize')->name('events.tournament.swiss.finalize');
        Route::post('events/{event}/tournament/{sportEvent}/swiss/reopen', [SwissTournamentController::class, 'updateSport'])->defaults('operation', 'reopen')->name('events.tournament.swiss.reopen');
        Route::get('events/{event}/swiss/{culturalEvent}', [SwissTournamentController::class, 'show'])->name('events.swiss.show');
        Route::patch('events/{event}/swiss/{culturalEvent}/configuration', [SwissTournamentController::class, 'update'])->defaults('operation', 'configuration')->name('events.swiss.configuration');
        Route::post('events/{event}/swiss/{culturalEvent}/players', [SwissTournamentController::class, 'update'])->defaults('operation', 'players')->name('events.swiss.players');
        Route::put('events/{event}/swiss/{culturalEvent}/seeds', [SwissTournamentController::class, 'update'])->defaults('operation', 'seeds')->name('events.swiss.seeds');
        Route::patch('events/{event}/swiss/{culturalEvent}/players/{player}/withdraw', [SwissTournamentController::class, 'update'])->defaults('operation', 'withdraw')->name('events.swiss.withdraw');
        Route::delete('events/{event}/swiss/{culturalEvent}/players/{player}', [SwissTournamentController::class, 'update'])->defaults('operation', 'remove')->name('events.swiss.remove');
        Route::post('events/{event}/swiss/{culturalEvent}/draft', [SwissTournamentController::class, 'update'])->defaults('operation', 'draft')->name('events.swiss.draft');
        Route::post('events/{event}/swiss/{culturalEvent}/rounds/{round}/publish', [SwissTournamentController::class, 'update'])->defaults('operation', 'publish')->name('events.swiss.publish');
        Route::patch('events/{event}/swiss/{culturalEvent}/pairings/{pairing}/result', [SwissTournamentController::class, 'update'])->defaults('operation', 'result')->name('events.swiss.result');
        Route::put('events/{event}/swiss/{culturalEvent}/ties', [SwissTournamentController::class, 'update'])->defaults('operation', 'ties')->name('events.swiss.ties');
        Route::post('events/{event}/swiss/{culturalEvent}/finalize', [SwissTournamentController::class, 'update'])->defaults('operation', 'finalize')->name('events.swiss.finalize');
        Route::post('events/{event}/swiss/{culturalEvent}/reopen', [SwissTournamentController::class, 'update'])->defaults('operation', 'reopen')->name('events.swiss.reopen');

        Route::get('events/{event}/tournament', [OrganizationTournamentController::class, 'index'])->name('events.tournament');
        Route::get('events/{event}/tournament/{sportEvent}', [OrganizationTournamentController::class, 'show'])->name('events.tournament.show');
        Route::post('events/{event}/tournament/{sportEvent}/generate-fixtures', [OrganizationTournamentController::class, 'generateFixtures'])->name('events.tournament.generate-fixtures');
        Route::post('events/{event}/tournament/{sportEvent}/qualification', [OrganizationTournamentController::class, 'finalizeQualification'])->name('events.tournament.qualification.finalize');
        Route::delete('events/{event}/tournament/{sportEvent}/qualification', [OrganizationTournamentController::class, 'resetQualification'])->name('events.tournament.qualification.reset');
        Route::post('events/{event}/tournament/{sportEvent}/generate-playoffs', [OrganizationTournamentController::class, 'generatePlayoffs'])->name('events.tournament.generate-playoffs');
        Route::patch('events/{event}/tournament/{sportEvent}/schedule-settings', [OrganizationTournamentController::class, 'updateScheduleSettings'])->name('events.tournament.schedule-settings.update');
        Route::post('events/{event}/tournament/{sportEvent}/auto-schedule', [OrganizationTournamentController::class, 'autoSchedule'])->name('events.tournament.auto-schedule');
        Route::post('events/{event}/tournament/{sportEvent}/teams', [OrganizationSportTeamController::class, 'store'])->name('events.tournament.teams.store');
        Route::patch('events/{event}/tournament/{sportEvent}/teams/{team}', [OrganizationSportTeamController::class, 'update'])->name('events.tournament.teams.update');
        Route::delete('events/{event}/tournament/{sportEvent}/teams/{team}', [OrganizationSportTeamController::class, 'destroy'])->name('events.tournament.teams.destroy');
        Route::post('events/{event}/tournament/{sportEvent}/teams/{team}/withdraw', [OrganizationSportTeamController::class, 'withdraw'])->name('events.tournament.teams.withdraw');
        Route::post('events/{event}/tournament/{sportEvent}/matches', [OrganizationSportMatchController::class, 'store'])->name('events.tournament.matches.store');
        Route::patch('events/{event}/tournament/{sportEvent}/matches/{match}', [OrganizationSportMatchController::class, 'update'])->name('events.tournament.matches.update');
        Route::post('events/{event}/tournament/{sportEvent}/matches/{match}/live-score', [OrganizationSportMatchController::class, 'publishLiveScore'])->name('events.tournament.matches.live-score');
        Route::delete('events/{event}/tournament/{sportEvent}/matches/{match}', [OrganizationSportMatchController::class, 'destroy'])->name('events.tournament.matches.destroy');
        Route::put('events/{event}/tournament/{sportEvent}/athletics-results', [OrganizationAthleticsResultController::class, 'update'])->name('events.tournament.athletics-results.update');
        Route::post('events/{event}/tournament/{sportEvent}/roster-lock', [OrganizationAthleticsRosterController::class, 'lock'])->name('events.tournament.roster-lock.store');
        Route::delete('events/{event}/tournament/{sportEvent}/roster-lock', [OrganizationAthleticsRosterController::class, 'unlock'])->name('events.tournament.roster-lock.destroy');
        Route::post('events/{event}/competition-teams', [OrganizationCompetitionTeamController::class, 'store'])->name('events.competition-teams.store');
        Route::patch('events/{event}/competition-teams/{competitionTeam}/avatar', [OrganizationCompetitionTeamController::class, 'updateAvatar'])->name('events.competition-teams.avatar');
        Route::delete('events/{event}/competition-teams/{competitionTeam}', [OrganizationCompetitionTeamController::class, 'destroy'])->name('events.competition-teams.destroy');
        Route::get('events/{event}/cultural/{culturalEvent}', [OrganizationCulturalScoringController::class, 'show'])->name('events.cultural.show');
        Route::post('events/{event}/cultural/{culturalEvent}/entries', [OrganizationCulturalScoringController::class, 'storeEntry'])->name('events.cultural.entries.store');
        Route::patch('events/{event}/cultural/{culturalEvent}/entries/{entry}/participation', [OrganizationCulturalScoringController::class, 'updateParticipation'])->name('events.cultural.participation.update');
        Route::post('events/{event}/cultural/{culturalEvent}/entries/{entry}/scores', [OrganizationCulturalScoringController::class, 'storeScore'])->name('events.cultural.scores.store');
        Route::post('events/{event}/cultural/{culturalEvent}/entries/{entry}/quiz-score', [OrganizationCulturalScoringController::class, 'storeQuizScore'])->name('events.cultural.quiz-score.store');
        Route::post('events/{event}/cultural/{culturalEvent}/finalize', [OrganizationCulturalScoringController::class, 'finalize'])->name('events.cultural.finalize');
        Route::get('participants', [OrganizationParticipantController::class, 'index'])->name('participants');
        Route::patch('events/{event}/registrations/{registration}/payment', [OrganizationParticipantController::class, 'updatePayment'])->name('registrations.payment');
        Route::get('attendance', [OrganizationAttendanceController::class, 'index'])->name('attendance');
        Route::get('attendance/export', [OrganizationAttendanceController::class, 'export'])->name('attendance.export');
        Route::get('certificates', [OrganizationCertificateTemplateController::class, 'index'])->name('certificates');
        Route::get('events/{event}/attendance', [OrganizationAttendanceController::class, 'showForEvent'])->name('events.attendance');
        Route::get('events/{event}/attendance/export', [OrganizationAttendanceController::class, 'export'])->name('events.attendance.export');
        Route::post('events/{event}/attendance-sessions', [OrganizationAttendanceSessionController::class, 'store'])->name('events.attendance-sessions.store');
        Route::patch('events/{event}/attendance-sessions/{session}', [OrganizationAttendanceSessionController::class, 'update'])->name('events.attendance-sessions.update');
        Route::delete('events/{event}/attendance-sessions/{session}', [OrganizationAttendanceSessionController::class, 'destroy'])->name('events.attendance-sessions.destroy');
        Route::post('events/{event}/attendance-sessions/{session}/open', [OrganizationAttendanceSessionController::class, 'open'])->name('events.attendance-sessions.open');
        Route::post('events/{event}/attendance-sessions/{session}/close', [OrganizationAttendanceSessionController::class, 'close'])->name('events.attendance-sessions.close');
        Route::post('attendance/scan', [OrganizationAttendanceScanController::class, 'store'])->name('attendance.scan');
        Route::get('events/{event}/announcements', [OrganizationEventAnnouncementController::class, 'index'])->name('events.announcements.index');
        Route::post('events/{event}/announcements', [OrganizationEventAnnouncementController::class, 'store'])->name('events.announcements.store');
        Route::patch('events/{event}/announcements/{announcement}', [OrganizationEventAnnouncementController::class, 'update'])->name('events.announcements.update');
        Route::delete('events/{event}/announcements/{announcement}', [OrganizationEventAnnouncementController::class, 'destroy'])->name('events.announcements.destroy');
        Route::get('evaluations', [OrganizationEvaluationController::class, 'index'])->name('evaluations');
        Route::get('events/{event}/evaluations/export', [OrganizationEvaluationController::class, 'download'])->name('events.evaluations.export');
        Route::get('events/{event}/evaluations/export.pdf', [OrganizationEvaluationController::class, 'downloadPdf'])->name('events.evaluations.export-pdf');
        Route::patch('events/{event}/evaluations/status', [OrganizationEvaluationController::class, 'updateStatus'])->name('events.evaluations.status');
        Route::get('sports', [OrganizationSportController::class, 'index'])->name('sports');
        Route::get('sports/create', [OrganizationSportController::class, 'create'])->name('sports.create');
        Route::get('sports/rules/document', [OrganizationSportController::class, 'rulesDocument'])->name('sports.rules.document');
        Route::post('sports', [OrganizationSportController::class, 'store'])->name('sports.store');
        Route::get('sports/{event}/edit', [OrganizationSportController::class, 'edit'])->name('sports.edit');
        Route::put('sports/{event}', [OrganizationSportController::class, 'update'])->name('sports.update');
        Route::get('events/{event}/competition-details', [OrganizationSportController::class, 'competitionDetails'])->name('events.competition-details');
    });

    // ─── Shared Event View (Students, Admins, Organizations) ─────
    Route::middleware('role:student,admin,organization')->prefix('student')->name('student.')->group(function () {
        Route::get('events/{event}', [StudentEventController::class, 'show'])->name('events.show');
    });

    // ─── Student Routes ────────────────────────────────────────
    Route::middleware('role:student')->prefix('student')->name('student.')->group(function () {
        Route::get('dashboard', [StudentDashboardController::class, 'index'])->name('dashboard');
        Route::post('notifications/{notification}/read', [StudentNotificationController::class, 'markAsRead'])->name('notifications.read');
        Route::post('notifications/read-all', [StudentNotificationController::class, 'markAllAsRead'])->name('notifications.read-all');
        Route::get('events', [StudentEventController::class, 'index'])->name('events');
        Route::get('calendar', [StudentCalendarController::class, 'index'])->name('calendar');
        Route::get('my-events', [StudentEventController::class, 'myEvents'])->name('my-events');
        Route::get('events/{event}/attendance-qr', [StudentAttendanceQrController::class, 'show'])->name('events.attendance-qr');
        Route::post('events/{event}/register', [StudentRegistrationController::class, 'store'])->name('events.register');
        Route::get('receipts', [StudentReceiptController::class, 'index'])->name('receipts');
        Route::get('receipts/{registration}', [StudentReceiptController::class, 'show'])->name('receipts.show');
        Route::get('evaluations', [StudentEvaluationController::class, 'index'])->name('evaluations');
        Route::post('events/{event}/evaluations', [StudentEvaluationController::class, 'store'])->name('events.evaluations.store');
        Route::get('certificates', [StudentCertificateController::class, 'index'])->name('certificates');
        Route::get('certificates/{certificate}/image', [StudentCertificateController::class, 'image'])->name('certificates.image');
        Route::get('events/{event}/tournament/{sportEvent}/swiss', [App\Http\Controllers\Student\SwissTournamentController::class, 'showSport'])->name('events.tournament.swiss.show');
        Route::get('events/{event}/swiss/{culturalEvent}', [App\Http\Controllers\Student\SwissTournamentController::class, 'show'])->name('events.swiss.show');
        Route::get('sports', [StudentSportController::class, 'index'])->name('sports');
        Route::get('organizations', [StudentOrganizationController::class, 'index'])->name('organizations');
        Route::get('organizations/{organization}', [StudentOrganizationController::class, 'show'])->name('organizations.show');
        Route::post('organizations/{organization}/workspace', [StudentOrganizationController::class, 'enterWorkspace'])->name('organizations.workspace');
    });
});

require __DIR__.'/settings.php';
