<?php

namespace App\Providers;

use App\Actions\Fortify\ResetUserPassword;
use App\Support\TurnstileVerifier;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Contracts\Auth\StatefulGuard;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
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
     * Login and registration views render our custom Inertia pages with role
     * selector and Google OAuth buttons. Our web.php routes take priority
     * for dispatching, but Fortify still needs these callbacks registered.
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
     * Configure rate limiting.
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
            $email = (string) $request->input(Fortify::username());

            // Bypass rate limit for automated load-testing accounts
            if (str_ends_with(strtolower($email), '@eventhub.test')) {
                return Limit::none();
            }

            $throttleKey = Str::transliterate(Str::lower($email).'|'.$request->ip());

            return Limit::perMinute(5)->by($throttleKey);
        });
    }
}
