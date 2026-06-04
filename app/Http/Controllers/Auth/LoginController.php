<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Features;

class LoginController extends Controller
{
    /**
     * The model classes for each role/guard.
     */
    private const GUARD_MODELS = [
        'student' => Student::class,
        'organization' => Organization::class,
        'admin' => Admin::class,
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
            'recaptchaSiteKey' => config('services.recaptcha.site_key'),
        ]);
    }

    /**
     * Handle a login request.
     */
    public function login(Request $request): RedirectResponse
    {
        $role = $request->input('role', 'student');

        // Validate all fields including reCAPTCHA
        $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            'recaptcha_token' => ['required', 'string'],
            'role' => ['sometimes', 'string', 'in:student,organization,admin'],
        ]);

        // Verify reCAPTCHA token
        $response = Http::asForm()->post('https://www.google.com/recaptcha/api/siteverify', [
            'secret' => config('services.recaptcha.secret_key'),
            'response' => $request->input('recaptcha_token'),
            'remoteip' => $request->ip(),
        ])->json();

        if (! ($response['success'] ?? false)) {
            throw ValidationException::withMessages([
                'recaptcha_token' => 'reCAPTCHA verification failed.',
            ]);
        }

        $guard = $role;

        // Resolve user manually so we can check 2FA before logging in
        $modelClass = self::GUARD_MODELS[$role];
        $user = $modelClass::where('email', $request->input('email'))->first();

        if (! $user || ! Hash::check($request->input('password'), $user->password)) {
            throw ValidationException::withMessages([
                'email' => __('auth.failed'),
            ]);
        }

        // If user has confirmed two-factor authentication, redirect to 2FA challenge
        if ($user->two_factor_secret && $user->two_factor_confirmed_at) {
            $request->session()->put('login.id', $user->getKey());
            $request->session()->put('login.guard', $guard);
            $request->session()->put('login.remember', $request->boolean('remember'));

            return redirect()->route('two-factor.login');
        }

        Auth::guard($guard)->login($user, $request->boolean('remember'));
        $request->session()->regenerate();
        $request->session()->put('toast_success', 'Logged in successfully!');

        return redirect($this->getDashboardUrl($role));
    }

    /**
     * Log the user out of the application.
     */
    public function logout(Request $request): RedirectResponse
    {
        // Log out from all guards
        foreach (['student', 'organization', 'admin'] as $guard) {
            Auth::guard($guard)->logout();
        }

        $request->session()->invalidate();
        $request->session()->regenerateToken();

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
