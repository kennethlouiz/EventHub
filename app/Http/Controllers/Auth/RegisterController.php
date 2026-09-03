<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\Student;
use App\Support\RecaptchaVerifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class RegisterController extends Controller
{
    /**
     * Show the registration page.
     */
    public function showRegistrationForm(): Response
    {
        return Inertia::render('auth/register', [
            'recaptchaEnabled' => RecaptchaVerifier::enabled(),
            'recaptchaSiteKey' => RecaptchaVerifier::siteKey(),
        ]);
    }

    /**
     * Create a student or organization account with user-provided credentials.
     */
    public function register(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'acronym' => ['nullable', 'string', 'max:50'],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('students'),
                Rule::unique('organizations'),
            ],
            'password' => ['required', 'string', Password::default(), 'confirmed'],
            'role' => ['required', 'string', 'in:student,organization'],
        ]);

        RecaptchaVerifier::validateRequest($request);

        if ($validated['role'] === 'organization') {
            $user = Organization::create([
                'name' => $validated['name'],
                'acronym' => $validated['acronym'] ?? null,
                'email' => $validated['email'],
                'password' => $validated['password'],
            ]);
        } else {
            $user = Student::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
            ]);
        }

        Auth::guard($validated['role'])->login($user);
        $request->session()->regenerate();
        $request->session()->put('toast_success', 'Account created successfully!');

        return redirect($validated['role'] === 'organization'
            ? '/organization/dashboard'
            : '/student/dashboard');
    }
}
