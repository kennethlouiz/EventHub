<?php

namespace App\Http\Controllers\Admin;

use App\Concerns\PasswordValidationRules;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdatePlatformSettingsRequest;
use App\Mail\AdminEmailChangeOtpMail;
use App\Models\PlatformSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    use PasswordValidationRules;

    /**
     * Show the platform settings form.
     */
    public function edit(Request $request): Response
    {
        $settings = PlatformSetting::current();
        $admin = auth('admin')->user();
        $pendingEmailChange = $request->session()->get('pending_admin_email_change');

        return Inertia::render('admin/settings', [
            'admin' => [
                'name' => $admin?->name,
                'email' => $admin?->email,
            ],
            'pendingEmailChange' => $pendingEmailChange ? [
                'email' => $pendingEmailChange['email'],
                'expires_at' => $pendingEmailChange['expires_at'],
            ] : null,
            'settings' => [
                'site_name' => $settings->site_name,
                'support_email' => $settings->support_email,
                'academic_year' => $settings->academic_year,
                'semester' => $settings->semester,
                'public_registration_enabled' => $settings->public_registration_enabled,
                'event_auto_approval_enabled' => $settings->event_auto_approval_enabled,
                'max_registration_days' => $settings->max_registration_days,
                'facebook_page_url' => $settings->facebook_page_url ?? '',
                'timezone' => $settings->timezone,
            ],
        ]);
    }

    /**
     * Persist updated platform settings.
     */
    public function update(UpdatePlatformSettingsRequest $request): RedirectResponse
    {
        PlatformSetting::current()->update($request->validated());

        return back()->with('toast_success', 'Platform settings saved.');
    }

    /**
     * Initiate administrator email change by generating and mailing an OTP.
     */
    public function updateEmail(Request $request): RedirectResponse
    {
        $admin = $request->user('admin') ?? auth('admin')->user();

        $validated = $request->validate([
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('admins', 'email')->ignore($admin?->id),
            ],
        ]);

        $newEmail = strtolower($validated['email']);

        if (strtolower((string) $admin?->email) === $newEmail) {
            return back()->withErrors([
                'email' => 'The entered email is already your current email address.',
            ]);
        }

        $otp = sprintf('%06d', random_int(100000, 999999));

        if (app()->environment('local')) {
            Log::info("Admin email change OTP for [{$newEmail}]: {$otp}");
        }

        try {
            Mail::to($newEmail)->send(
                new AdminEmailChangeOtpMail($otp, $admin?->name ?? 'Administrator')
            );
        } catch (\Throwable $e) {
            $request->session()->forget('pending_admin_email_change');

            Log::error('Failed to send administrator email change OTP', [
                'email' => $newEmail,
                'error' => $e->getMessage(),
            ]);

            $isAuthError = str_contains($e->getMessage(), '535') || str_contains($e->getMessage(), 'BadCredentials');

            return back()->withErrors([
                'email' => $isAuthError
                    ? 'SMTP Authentication failed. If your Google account password was recently changed, Google automatically revoked your App Password. Please generate a new 16-character Google App Password and update MAIL_PASSWORD in .env.'
                    : 'Unable to send verification code right now. Please check your network and mail settings: '.$e->getMessage(),
            ]);
        }

        $request->session()->put('pending_admin_email_change', [
            'email' => $newEmail,
            'otp' => Hash::make($otp),
            'expires_at' => now()->addMinutes(10)->timestamp,
            'last_sent_at' => now()->timestamp,
        ]);

        return back()->with([
            'otp_sent' => true,
            'pending_email' => $newEmail,
            'toast_info' => "A 6-digit verification code has been sent to {$newEmail}.",
        ]);
    }

    /**
     * Verify OTP and finalize the administrator email change.
     */
    public function verifyEmailOtp(Request $request): RedirectResponse
    {
        $request->validate([
            'code' => ['required', 'string', 'size:6'],
        ]);

        $pending = $request->session()->get('pending_admin_email_change');

        if (! $pending) {
            return back()->withErrors([
                'code' => 'Verification session expired. Please request a new verification code.',
            ]);
        }

        if (now()->timestamp > $pending['expires_at']) {
            $request->session()->forget('pending_admin_email_change');

            return back()->withErrors([
                'code' => 'Verification code has expired. Please request a new one.',
            ]);
        }

        if (! Hash::check($request->code, $pending['otp'])) {
            return back()->withErrors([
                'code' => 'Invalid verification code. Please check your inbox and try again.',
            ]);
        }

        $admin = $request->user('admin') ?? auth('admin')->user();
        $admin?->update([
            'email' => $pending['email'],
        ]);

        $request->session()->forget('pending_admin_email_change');

        return back()->with('toast_success', 'Administrator email address verified and updated successfully.');
    }

    /**
     * Resend verification code to the pending email.
     */
    public function resendEmailOtp(Request $request): RedirectResponse
    {
        $pending = $request->session()->get('pending_admin_email_change');

        if (! $pending) {
            return back()->withErrors([
                'code' => 'No pending email change request found.',
            ]);
        }

        if (now()->timestamp - $pending['last_sent_at'] < 60) {
            $secondsRemaining = 60 - (now()->timestamp - $pending['last_sent_at']);

            return back()->withErrors([
                'code' => "Please wait {$secondsRemaining} seconds before requesting a new code.",
            ]);
        }

        $admin = $request->user('admin') ?? auth('admin')->user();
        $otp = sprintf('%06d', random_int(100000, 999999));

        if (app()->environment('local')) {
            Log::info("Resending Admin email change OTP for [{$pending['email']}]: {$otp}");
        }

        try {
            Mail::to($pending['email'])->send(
                new AdminEmailChangeOtpMail($otp, $admin?->name ?? 'Administrator')
            );
        } catch (\Throwable $e) {
            Log::error('Failed to resend administrator email change OTP', [
                'email' => $pending['email'],
                'error' => $e->getMessage(),
            ]);

            $isAuthError = str_contains($e->getMessage(), '535') || str_contains($e->getMessage(), 'BadCredentials');

            return back()->withErrors([
                'code' => $isAuthError
                    ? 'SMTP Authentication failed. If your Google account password was recently changed, Google revoked your App Password. Please update MAIL_PASSWORD in .env.'
                    : 'Unable to resend verification code right now. Please check your mail settings.',
            ]);
        }

        $pending['otp'] = Hash::make($otp);
        $pending['expires_at'] = now()->addMinutes(10)->timestamp;
        $pending['last_sent_at'] = now()->timestamp;
        $request->session()->put('pending_admin_email_change', $pending);

        return back()->with('toast_info', "A fresh verification code has been sent to {$pending['email']}.");
    }

    /**
     * Cancel the pending email change request.
     */
    public function cancelEmailChange(Request $request): RedirectResponse
    {
        $request->session()->forget('pending_admin_email_change');

        return back()->with('toast_info', 'Email change request cancelled.');
    }

    /**
     * Update administrator account password.
     */
    public function updatePassword(Request $request): RedirectResponse
    {
        $admin = $request->user('admin') ?? auth('admin')->user();

        $validated = $request->validate([
            'current_password' => $this->currentPasswordRules(),
            'password' => $this->passwordRules(),
        ]);

        $admin?->update([
            'password' => Hash::make($validated['password']),
        ]);

        return back()->with('toast_success', 'Administrator password updated successfully.');
    }
}
