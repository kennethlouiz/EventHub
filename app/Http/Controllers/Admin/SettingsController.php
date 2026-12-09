<?php

namespace App\Http\Controllers\Admin;

use App\Concerns\PasswordValidationRules;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdatePlatformSettingsRequest;
use App\Mail\AdminEmailChangeOtpMail;
use App\Mail\AdminSecurityCodeMail;
use App\Models\Admin;
use App\Models\PlatformSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Maintain platform settings and session-bound administrator credential changes.
 *
 * Credential challenges last ten minutes and are tied to the current admin ID,
 * email, and password fingerprint. Codes are hashed in the session; pending state
 * is discarded when those credentials change or five code checks fail. Route
 * middleware supplies admin authorization and send/verification rate limits.
 */
class SettingsController extends Controller
{
    use PasswordValidationRules;

    /**
     * Show settings and challenge timing without exposing code hashes or password fingerprints.
     * Looking up pending changes also removes expired or credential-mismatched session state.
     */
    public function edit(Request $request): Response
    {
        $settings = PlatformSetting::current();
        $admin = auth('admin')->user();
        $pendingEmailChange = $this->pendingChange($request, 'pending_admin_email_change', $admin);
        $pendingPasswordChange = $this->pendingChange($request, 'pending_admin_password_change', $admin);

        return Inertia::render('admin/settings', [
            'admin' => [
                'name' => $admin?->name,
                'email' => $admin?->email,
            ],
            'pendingEmailChange' => $pendingEmailChange ? [
                'email' => $pendingEmailChange['email'],
                'expires_at' => $pendingEmailChange['expires_at'],
                'last_sent_at' => $pendingEmailChange['last_sent_at'],
            ] : null,
            'pendingPasswordChange' => $pendingPasswordChange ? [
                'expires_at' => $pendingPasswordChange['expires_at'],
                'last_sent_at' => $pendingPasswordChange['last_sent_at'],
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
     * Start an email change after checking the administrator password.
     *
     * Distinct codes are sent synchronously to the current and replacement mailboxes.
     * Pending state is written only after both sends succeed; any send failure clears
     * an earlier pending email change. The sign-in address remains unchanged here.
     */
    public function updateEmail(Request $request): RedirectResponse
    {
        $admin = $request->user('admin');
        $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);

        $validated = $request->validate([
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('admins', 'email')->ignore($admin->id),
            ],
            'current_password' => $this->currentPasswordRules('admin'),
        ]);

        $newEmail = $validated['email'];

        if (strtolower($admin->email) === $newEmail) {
            return back()->withErrors([
                'email' => 'The entered email is already your current email address.',
            ]);
        }

        $currentEmailCode = $this->newCode();
        do {
            $newEmailCode = $this->newCode();
        } while ($newEmailCode === $currentEmailCode);

        try {
            Mail::to($admin->email)->send(new AdminSecurityCodeMail($currentEmailCode, 'Email Change', $admin->name));
            Mail::to($newEmail)->send(new AdminEmailChangeOtpMail($newEmailCode, $admin->name));
        } catch (\Throwable $e) {
            $request->session()->forget('pending_admin_email_change');
            Log::error('Failed to send administrator email change codes', ['admin_id' => $admin->id, 'error' => $e->getMessage()]);

            return back()->withErrors(['email' => 'Unable to send verification codes right now. Please try again later.']);
        }

        $request->session()->put('pending_admin_email_change', [
            'admin_id' => $admin->id,
            'current_email' => $admin->email,
            'password_fingerprint' => hash('sha256', $admin->password),
            'email' => $newEmail,
            'current_email_otp' => Hash::make($currentEmailCode),
            'new_email_otp' => Hash::make($newEmailCode),
            'attempts' => 0,
            'expires_at' => now()->addMinutes(10)->timestamp,
            'last_sent_at' => now()->timestamp,
        ]);

        return back()->with([
            'otp_sent' => true,
            'pending_email' => $newEmail,
            'toast_info' => 'Verification codes were sent to your current and new email addresses.',
        ]);
    }

    /**
     * Require both mailbox codes and a still-current credential snapshot before saving.
     * Recheck uniqueness after verification because another admin may have claimed
     * the address during the challenge. Success consumes this session's request.
     */
    public function verifyEmailOtp(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'current_email_code' => ['required', 'digits:6'],
            'new_email_code' => ['required', 'digits:6'],
        ]);

        $admin = $request->user('admin');
        $pending = $this->pendingChange($request, 'pending_admin_email_change', $admin);

        if ($pending === null) {
            return back()->withErrors(['current_email_code' => 'Verification request expired. Please request new codes.']);
        }

        if (! Hash::check($validated['current_email_code'], $pending['current_email_otp'])
            || ! Hash::check($validated['new_email_code'], $pending['new_email_otp'])) {
            return $this->failedCode($request, 'pending_admin_email_change', $pending, 'current_email_code');
        }

        if (Admin::query()->where('email', $pending['email'])->whereKeyNot($admin->id)->exists()) {
            $request->session()->forget('pending_admin_email_change');

            return back()->withErrors(['current_email_code' => 'That email address is now in use. Start a new request.']);
        }

        $admin->email = $pending['email'];
        $admin->email_verified_at = now();
        $admin->save();

        $request->session()->forget('pending_admin_email_change');

        return back()->with('toast_success', 'Administrator email address updated.');
    }

    /**
     * Renew both codes after a sixty-second resend interval and reset failed attempts.
     * Updated hashes and expiry are saved only after both synchronous sends succeed;
     * a send failure preserves the previous pending challenge.
     */
    public function resendEmailOtp(Request $request): RedirectResponse
    {
        $admin = $request->user('admin');
        $pending = $this->pendingChange($request, 'pending_admin_email_change', $admin);

        if ($pending === null) {
            return back()->withErrors(['current_email_code' => 'No active email change request was found.']);
        }

        if (now()->timestamp - $pending['last_sent_at'] < 60) {
            $secondsRemaining = 60 - (now()->timestamp - $pending['last_sent_at']);

            return back()->withErrors(['current_email_code' => "Please wait {$secondsRemaining} seconds before requesting new codes."]);
        }

        $currentEmailCode = $this->newCode();
        do {
            $newEmailCode = $this->newCode();
        } while ($newEmailCode === $currentEmailCode);

        try {
            Mail::to($admin->email)->send(new AdminSecurityCodeMail($currentEmailCode, 'Email Change', $admin->name));
            Mail::to($pending['email'])->send(new AdminEmailChangeOtpMail($newEmailCode, $admin->name));
        } catch (\Throwable $e) {
            Log::error('Failed to resend administrator email change codes', ['admin_id' => $admin->id, 'error' => $e->getMessage()]);

            return back()->withErrors(['current_email_code' => 'Unable to resend verification codes right now. Please try again later.']);
        }

        $pending['current_email_otp'] = Hash::make($currentEmailCode);
        $pending['new_email_otp'] = Hash::make($newEmailCode);
        $pending['attempts'] = 0;
        $pending['expires_at'] = now()->addMinutes(10)->timestamp;
        $pending['last_sent_at'] = now()->timestamp;
        $request->session()->put('pending_admin_email_change', $pending);

        return back()->with('toast_info', 'Fresh verification codes were sent to both email addresses.');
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
     * Verify the current password, then send a ten-minute code to the current mailbox.
     * An existing active request imposes a sixty-second send interval. Session state
     * is replaced only after synchronous mail delivery succeeds.
     */
    public function sendPasswordCode(Request $request): RedirectResponse
    {
        $admin = $request->user('admin');
        $request->validate(['current_password' => $this->currentPasswordRules('admin')]);
        $pending = $this->pendingChange($request, 'pending_admin_password_change', $admin);

        if ($pending && now()->timestamp - $pending['last_sent_at'] < 60) {
            return back()->withErrors(['security_code' => 'Please wait before requesting another code.']);
        }

        $code = $this->newCode();

        try {
            Mail::to($admin->email)->send(new AdminSecurityCodeMail($code, 'Password Change', $admin->name));
        } catch (\Throwable $e) {
            Log::error('Failed to send administrator password change code', ['admin_id' => $admin->id, 'error' => $e->getMessage()]);

            return back()->withErrors(['security_code' => 'Unable to send a verification code right now. Please try again later.']);
        }

        $request->session()->put('pending_admin_password_change', [
            'admin_id' => $admin->id,
            'current_email' => $admin->email,
            'password_fingerprint' => hash('sha256', $admin->password),
            'otp' => Hash::make($code),
            'attempts' => 0,
            'expires_at' => now()->addMinutes(10)->timestamp,
            'last_sent_at' => now()->timestamp,
        ]);

        return back()->with('toast_info', 'A password change code was sent to your current email.');
    }

    /**
     * Update the password after checking the current password and session-bound code.
     * Success clears both pending credential changes, logs out the admin guard,
     * invalidates the current session, rotates CSRF state, and clears Inertia history.
     */
    public function updatePassword(Request $request): RedirectResponse
    {
        $admin = $request->user('admin');

        $validated = $request->validate([
            'current_password' => $this->currentPasswordRules('admin'),
            'password' => [...$this->passwordRules(), 'different:current_password'],
            'security_code' => ['required', 'digits:6'],
        ]);

        $pending = $this->pendingChange($request, 'pending_admin_password_change', $admin);

        if ($pending === null) {
            return back()->withErrors(['security_code' => 'Verification request expired. Please request a new code.']);
        }

        if (! Hash::check($validated['security_code'], $pending['otp'])) {
            return $this->failedCode($request, 'pending_admin_password_change', $pending, 'security_code');
        }

        $admin->update(['password' => $validated['password']]);
        $request->session()->forget(['pending_admin_password_change', 'pending_admin_email_change']);
        auth('admin')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        Inertia::clearHistory();

        return to_route('login')->with('toast_success', 'Password updated. Please sign in again.');
    }

    private function newCode(): string
    {
        return sprintf('%06d', random_int(0, 999999));
    }

    /**
     * Return a challenge only while its initiating admin credentials still match.
     * Expiry is inclusive: a challenge at its expires_at timestamp is already invalid.
     * Invalid/missing state is removed from the session as a side effect.
     *
     * @param  string  $key  Email-change or password-change session key.
     * @return array{admin_id: int, current_email: string, password_fingerprint: string, attempts: int, expires_at: int, last_sent_at: int, email?: string, current_email_otp?: string, new_email_otp?: string, otp?: string}|null
     */
    private function pendingChange(Request $request, string $key, ?Admin $admin): ?array
    {
        $pending = $request->session()->get($key);

        if (! $admin || ! is_array($pending)
            || ($pending['admin_id'] ?? null) !== $admin->id
            || ($pending['current_email'] ?? null) !== $admin->email
            || ($pending['password_fingerprint'] ?? null) !== hash('sha256', $admin->password)
            || now()->timestamp >= ($pending['expires_at'] ?? 0)) {
            $request->session()->forget($key);

            return null;
        }

        return $pending;
    }

    /**
     * Count one failed verification submission and discard the challenge on the fifth.
     * An email-change submission counts once even when both mailbox codes are wrong.
     *
     * @param  array<string, mixed>  $pending
     */
    private function failedCode(Request $request, string $key, array $pending, string $field): RedirectResponse
    {
        $pending['attempts'] = ($pending['attempts'] ?? 0) + 1;

        if ($pending['attempts'] >= 5) {
            $request->session()->forget($key);

            return back()->withErrors([$field => 'Too many incorrect codes. Start a new request.']);
        }

        $request->session()->put($key, $pending);

        return back()->withErrors([$field => 'The verification code is invalid.']);
    }
}
