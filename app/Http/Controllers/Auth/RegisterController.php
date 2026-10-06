<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\OrganizationRegistrationOtpMail;
use App\Models\Organization;
use App\Models\Student;
use App\Rules\InstitutionalEmail;
use App\Support\Departments;
use App\Support\TurnstileVerifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class RegisterController extends Controller
{
    /**
     * Show the registration page.
     */
    public function showRegistrationForm(Request $request): Response
    {
        return Inertia::render('auth/register', [
            'turnstileEnabled' => TurnstileVerifier::enabled(),
            'turnstileSiteKey' => TurnstileVerifier::siteKey(),
            'otpSent' => (bool) $request->session()->get('otp_sent', false),
            'pendingEmail' => (string) $request->session()->get('pending_email', ''),
            'demoOtp' => null,
            'departments' => collect(Departments::CODES)->map(fn ($code) => [
                'code' => $code,
                'label' => Departments::LABELS[$code] ?? $code,
            ])->values(),
        ]);
    }

    /**
     * Create a student or initiate organization registration with user-provided credentials.
     */
    public function register(Request $request): RedirectResponse
    {
        $role = $request->input('role', 'student');

        if ($role === 'organization') {
            if (! $request->filled('affiliation_type') && $request->filled('department')) {
                $request->merge(['affiliation_type' => Organization::AFFILIATION_COLLEGE]);
            }

            if (
                $request->input('affiliation_type') === Organization::AFFILIATION_INSTITUTIONAL
                && ! $request->filled('department')
            ) {
                $request->merge(['department' => null]);
            }

            $validated = $request->validate([
                'name' => ['required', 'string', 'max:255'],
                'acronym' => ['nullable', 'string', 'max:50'],
                'affiliation_type' => ['required', Rule::in(Organization::AFFILIATION_TYPES)],
                'department' => [
                    Rule::requiredIf($request->input('affiliation_type', Organization::AFFILIATION_COLLEGE) === Organization::AFFILIATION_COLLEGE),
                    'nullable',
                    'string',
                    Rule::in(Departments::CODES),
                    Rule::prohibitedIf($request->input('affiliation_type') === Organization::AFFILIATION_INSTITUTIONAL),
                ],
                'description' => ['nullable', 'string', 'max:2000'],
                'email' => [
                    'required',
                    'string',
                    'email',
                    'max:255',
                    new InstitutionalEmail('organization'),
                ],
                'password' => ['required', 'string', Password::default(), 'max:128', 'confirmed'],
                'role' => ['required', 'string', 'in:student,organization'],
            ], [
                'password.confirmed' => 'The password confirmation does not match.',
                'department.prohibited' => 'Institutional organizations are not affiliated with a college.',
            ]);

            TurnstileVerifier::validateRequest($request);

            return $this->initiateOrganizationRegistration($validated, $request);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('students'),
                Rule::unique('organizations'),
            ],
            'password' => ['required', 'string', Password::default(), 'max:128', 'confirmed'],
            'role' => ['required', 'string', 'in:student,organization'],
        ], [
            'password.confirmed' => 'The password confirmation does not match.',
        ]);

        TurnstileVerifier::validateRequest($request);

        $user = Student::create([
            'name' => $validated['name'],
            'email' => strtolower($validated['email']),
            'password' => $validated['password'],
        ]);

        Auth::guard('student')->login($user);
        $request->session()->regenerate();
        $request->session()->put('toast_success', 'Account created successfully!');

        return redirect('/student/dashboard');
    }

    /**
     * Initiate organization registration by generating and emailing an OTP.
     *
     * @param  array<string, mixed>  $validated
     */
    private function initiateOrganizationRegistration(array $validated, Request $request): RedirectResponse
    {
        $email = strtolower($validated['email']);
        $otp = sprintf('%06d', random_int(100000, 999999));

        $request->session()->put('pending_org_registration', [
            'name' => $validated['name'],
            'acronym' => $validated['acronym'] ?? null,
            'affiliation_type' => $validated['affiliation_type'],
            'department' => $validated['affiliation_type'] === Organization::AFFILIATION_INSTITUTIONAL
                ? null
                : ($validated['department'] ?? null),
            'description' => $validated['description'] ?? null,
            'email' => $email,
            'password' => $validated['password'],
            'otp' => Hash::make($otp),
            'expires_at' => now()->addMinutes(10)->timestamp,
            'last_sent_at' => now()->timestamp,
        ]);

        try {
            Mail::to($email)->send(
                new OrganizationRegistrationOtpMail($otp, $validated['name'])
            );
        } catch (\Throwable $e) {
            Log::error('Failed to send organization registration OTP', [
                'email' => $email,
                'error' => $e->getMessage(),
            ]);

            return back()->withErrors([
                'email' => 'Unable to send verification code right now. Please check your connection and try again.',
            ]);
        }

        return back()->with([
            'otp_sent' => true,
            'pending_email' => $email,
            'toast_info' => "A verification code has been sent to {$email}. Please check your inbox.",
        ]);
    }

    /**
     * Verify the organization OTP and finalize registration in pending status.
     */
    public function verifyOrganizationOtp(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'code' => ['required', 'string', 'size:6'],
        ]);

        $pending = $request->session()->get('pending_org_registration');

        if (! $pending || strtolower($pending['email']) !== strtolower($validated['email'])) {
            return back()->withErrors([
                'code' => 'Registration session expired. Please fill out the registration form again.',
            ]);
        }

        if (now()->timestamp > $pending['expires_at']) {
            return back()->withErrors([
                'code' => 'The verification code has expired. Please click resend to receive a new code.',
            ]);
        }

        if (! Hash::check($validated['code'], $pending['otp'])) {
            return back()->withErrors([
                'code' => 'Invalid verification code. Please check your email and try again.',
            ]);
        }

        // Create the organization in pending status with completed profile
        $organization = Organization::create([
            'name' => $pending['name'],
            'acronym' => $pending['acronym'] ?? null,
            'affiliation_type' => $pending['affiliation_type'] ?? Organization::AFFILIATION_COLLEGE,
            'department' => ($pending['affiliation_type'] ?? Organization::AFFILIATION_COLLEGE) === Organization::AFFILIATION_INSTITUTIONAL
                ? null
                : ($pending['department'] ?? null),
            'description' => $pending['description'] ?? null,
            'email' => $pending['email'],
            'password' => $pending['password'],
            'status' => 'pending',
            'email_verified_at' => now(),
            'profile_completed_at' => now(),
        ]);

        $request->session()->forget('pending_org_registration');

        Auth::guard('organization')->login($organization);
        $request->session()->regenerate();
        $request->session()->put('toast_success', 'Email verified! Your organization account is now pending administrator approval.');

        return redirect()->route('organization.pending');
    }

    /**
     * Resend a fresh OTP to the pending organization email.
     */
    public function resendOrganizationOtp(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
        ]);

        $pending = $request->session()->get('pending_org_registration');

        if (! $pending || strtolower($pending['email']) !== strtolower($validated['email'])) {
            return back()->withErrors([
                'code' => 'Registration session expired. Please submit the form again.',
            ]);
        }

        $lastSent = $pending['last_sent_at'] ?? 0;
        $secondsSinceLastSent = now()->timestamp - $lastSent;

        if ($secondsSinceLastSent < 60) {
            $remaining = 60 - $secondsSinceLastSent;

            return back()->withErrors([
                'code' => "Please wait {$remaining} seconds before requesting a new code.",
            ]);
        }

        $otp = sprintf('%06d', random_int(100000, 999999));
        $pending['otp'] = Hash::make($otp);
        $pending['expires_at'] = now()->addMinutes(10)->timestamp;
        $pending['last_sent_at'] = now()->timestamp;

        $request->session()->put('pending_org_registration', $pending);

        try {
            Mail::to($pending['email'])->send(
                new OrganizationRegistrationOtpMail($otp, $pending['name'])
            );
        } catch (\Throwable $e) {
            Log::error('Failed to resend organization OTP', [
                'email' => $pending['email'],
                'error' => $e->getMessage(),
            ]);

            return back()->withErrors([
                'code' => 'Unable to send a new verification code right now. Please try again in a few moments.',
            ]);
        }

        return back()->with([
            'otp_sent' => true,
            'pending_email' => $pending['email'],
            'toast_info' => "A new verification code has been sent to {$pending['email']}.",
        ]);
    }
}
