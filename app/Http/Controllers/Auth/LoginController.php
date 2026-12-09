<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;
use App\Rules\InstitutionalEmail;
use App\Support\LoginProtection;
use App\Support\TurnstileVerifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Features;

/**
 * Establish multi-guard sessions, deferring confirmed two-factor accounts to Fortify.
 */
class LoginController extends Controller
{
    /**
     * The model classes for each role/guard that may sign in with email and password.
     * Institutional students use Google; login() additionally accepts student
     * credentials for the @eventhub.test address suffix.
     */
    private const GUARD_MODELS = [
        'admin' => Admin::class,
        'organization' => Organization::class,
    ];

    /**
     * Show the login page.
     */
    public function showLoginForm(Request $request): Response
    {
        return Inertia::render('auth/login', [
            'canResetPassword' => Features::enabled(Features::resetPasswords()),
            'canRegister' => true,
            'status' => $request->session()->get('status'),
            'turnstileEnabled' => TurnstileVerifier::enabled(),
            'turnstileSiteKey' => TurnstileVerifier::siteKey(),
        ]);
    }

    /**
     * Validate credentials after Turnstile and cooldown checks, then select a guard.
     *
     * Admins are checked before organizations; test-domain students are checked last.
     * Failed credentials count toward LoginProtection; suspended accounts are rejected
     * without establishing a session. Confirmed 2FA stores a pending identity instead
     * of authenticating it. Direct login regenerates the session and honors its
     * intended destination before using the role dashboard fallback.
     *
     * @throws ValidationException Invalid credentials or a suspended account.
     */
    public function login(Request $request, LoginProtection $protection): RedirectResponse
    {
        $request->validate([
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                fn (string $attribute, mixed $value, \Closure $fail) => InstitutionalEmail::isStudentEmail($value)
                    ? $fail(InstitutionalEmail::STUDENT_EMAIL_MESSAGE)
                    : null,
            ],
            'password' => ['required', 'string', 'max:128'],
        ]);

        TurnstileVerifier::validateRequest($request);
        $protection->ensureNotCoolingDown($request);

        // Resolve user manually so we can check 2FA before logging in
        $user = null;
        $role = null;

        $guardModels = self::GUARD_MODELS;
        $normalizedEmail = $protection->email($request);
        if (str_ends_with($normalizedEmail, '@eventhub.test')) {
            $guardModels['student'] = Student::class;
        }

        foreach ($guardModels as $candidateRole => $modelClass) {
            $candidate = $modelClass::where('email', $normalizedEmail)->first();

            if ($candidate && Hash::check($request->input('password'), (string) $candidate->password)) {
                $user = $candidate;
                $role = $candidateRole;

                break;
            }
        }

        if (! $user) {
            $protection->recordFailure($request);
            $protection->ensureNotCoolingDown($request);

            throw ValidationException::withMessages([
                'email' => __('auth.failed'),
            ]);
        }

        $guard = $role;

        // Block suspended accounts from logging in
        if (method_exists($user, 'isSuspended') && $user->isSuspended()) {
            throw ValidationException::withMessages([
                'email' => 'This account has been suspended. Please contact the administrator.',
            ]);
        }

        $protection->clearFailures($request);

        if ($user->two_factor_secret && $user->two_factor_confirmed_at) {
            $request->session()->put('login.id', $user->getKey());
            $request->session()->put('login.guard', $guard);
            $request->session()->put('login.remember', false);

            return redirect()->route('two-factor.login');
        }

        Auth::guard($guard)->login($user, false);
        $request->session()->regenerate();
        $request->session()->put('toast_success', 'Logged in successfully!');

        return redirect()->intended($this->getDashboardUrl($role));
    }

    /**
     * Log out all three guards and invalidate the shared session and CSRF token.
     * Inertia history is cleared so prior authenticated pages cannot be revisited
     * using their retained client-side history state.
     */
    public function logout(Request $request): RedirectResponse
    {
        // Log out from all guards
        foreach (['student', 'organization', 'admin'] as $guard) {
            Auth::guard($guard)->logout();
        }

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        Inertia::clearHistory();

        return redirect('/');
    }

    /**
     * Get the dashboard URL for the given role.
     */
    private function getDashboardUrl(string $role): string
    {
        return match ($role) {
            'admin' => '/admin/dashboard',
            'organization' => '/organization/dashboard',
            default => '/student/dashboard',
        };
    }
}
