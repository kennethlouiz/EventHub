<?php

namespace App\Providers;

use App\Actions\Fortify\ResetUserPassword;
use App\Support\LoginProtection;
use App\Support\TurnstileVerifier;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Contracts\Auth\StatefulGuard;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Inertia\Inertia;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;

/**
 * Integrate Fortify recovery and two-factor flows with the application's custom login guards.
 */
class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Bind Fortify's stateful guard to the pending two-factor login's selected role.
     * Without login.guard in the session, use the configured Fortify guard.
     */
    public function register(): void
    {
        $this->app->bind(StatefulGuard::class, function () {
            $guard = session('login.guard') ?? config('fortify.guard');

            return Auth::guard($guard);
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureActions();
        $this->configureViews();
        $this->configureRateLimiting();
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);

        // Login and registration use custom multi-guard controllers.
    }

    /**
     * Configure Fortify views.
     *
     * Register Inertia screens for Fortify endpoints, alongside the custom login
     * and registration controllers. These view callbacks do not themselves perform
     * account authentication, password resets, or two-factor verification.
     */
    private function configureViews(): void
    {
        Fortify::loginView(fn () => Inertia::render('auth/login', [
            'canResetPassword' => Features::enabled(Features::resetPasswords()),
            'canRegister' => true,
            'turnstileEnabled' => TurnstileVerifier::enabled(),
            'turnstileSiteKey' => TurnstileVerifier::siteKey(),
        ]));

        Fortify::registerView(fn () => Inertia::render('auth/register', [
            'turnstileEnabled' => TurnstileVerifier::enabled(),
            'turnstileSiteKey' => TurnstileVerifier::siteKey(),
        ]));

        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('auth/reset-password', [
            'email' => $request->email,
            'token' => $request->route('token'),
        ]));

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::verifyEmailView(fn (Request $request) => Inertia::render('auth/verify-email', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::twoFactorChallengeView(fn () => Inertia::render('auth/two-factor-challenge'));

        Fortify::confirmPasswordView(fn () => Inertia::render('auth/confirm-password'));
    }

    /**
     * Register named limits consumed by authentication and admin credential routes.
     *
     * Admin sends allow three requests per minute and verification allows ten, keyed
     * by admin ID. Two-factor allows five per minute per pending login ID. Password
     * login delegates its per-minute and failure-cooldown behavior to LoginProtection.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('admin-credential-send', function (Request $request) {
            return Limit::perMinute(3)->by('admin:'.$request->user('admin')?->getAuthIdentifier());
        });

        RateLimiter::for('admin-credential-verify', function (Request $request) {
            return Limit::perMinute(10)->by('admin:'.$request->user('admin')?->getAuthIdentifier());
        });

        RateLimiter::for('two-factor', function (Request $request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });

        RateLimiter::for('login', function (Request $request) {
            return app(LoginProtection::class)->limit($request);
        });
    }
}
