<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Laravel\Socialite\Contracts\User;
use Laravel\Socialite\Facades\Socialite;

class GoogleController extends Controller
{
    /**
     * The allowed roles for Google sign-in.
     */
    private const ALLOWED_ROLES = ['student'];

    private function getGoogleRedirectUrl(): string
    {
        $configured = config('services.google.redirect');

        if ($configured && filter_var($configured, FILTER_VALIDATE_URL)) {
            return $configured;
        }

        return url('/auth/google/callback');
    }

    /**
     * Redirect the user to Google's OAuth consent screen.
     */
    public function redirect(Request $request, string $role): RedirectResponse
    {
        if (! in_array($role, self::ALLOWED_ROLES)) {
            return redirect()->route('login')->withErrors([
                'google' => 'Google sign-in is only available for students. Organizations must sign in with email and password.',
            ]);
        }

        $intended = $request->input('redirect', $request->session()->get('url.intended'));
        if ($intended) {
            $request->session()->put('url.intended', $intended);
        }

        $state = base64_encode(json_encode([
            'role' => $role,
            'intended' => $intended,
        ]));

        return Socialite::driver('google')
            ->redirectUrl($this->getGoogleRedirectUrl())
            ->with(['state' => $state])
            ->stateless()
            ->redirect();
    }

    /**
     * Handle the callback from Google.
     */
    public function callback(Request $request): RedirectResponse
    {
        $rawState = (string) $request->input('state', 'student');
        $role = $rawState;
        $intendedUrl = null;

        if (str_starts_with($rawState, 'ey')) {
            $decoded = json_decode(base64_decode($rawState) ?: '', true);
            if (is_array($decoded)) {
                $role = $decoded['role'] ?? 'student';
                $intendedUrl = $decoded['intended'] ?? null;
            }
        }

        if ($intendedUrl && ! $request->session()->has('url.intended')) {
            $request->session()->put('url.intended', $intendedUrl);
        }

        if (! in_array($role, self::ALLOWED_ROLES)) {
            return redirect()->route('login')->withErrors([
                'google' => 'Google sign-in is only available for students. Organizations must sign in with email and password.',
            ]);
        }

        try {
            $googleUser = Socialite::driver('google')
                ->redirectUrl($this->getGoogleRedirectUrl())
                ->stateless()
                ->user();
        } catch (\Exception $e) {
            \Log::error('Google callback FULL error', [
                'message' => $e->getMessage(),
                'class' => get_class($e),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);

            return redirect()->route('login')->withErrors(['google' => 'Google authentication failed. Please try again.']);
        }

        // Validate institutional email domain
        $emailValidation = $this->validateInstitutionalEmail($googleUser->getEmail(), $role);
        if (! $emailValidation['valid']) {
            return redirect()->route('login')->withErrors(['google' => $emailValidation['message']]);
        }

        try {
            $user = $this->findOrCreateUser($googleUser, $role);
        } catch (\Exception $e) {
            return redirect()->route('login')->withErrors(['google' => $e->getMessage()]);
        }

        Auth::guard($role)->login($user, remember: false);

        $request->session()->regenerate();
        $request->session()->put('toast_success', 'Logged in successfully!');

        return redirect()->intended($this->getDashboardUrl($role));
    }

    /**
     * Find an existing user by Google ID or email, or create a new one.
     */
    private function findOrCreateUser(
        User $googleUser,
        string $role
    ): Student|Organization {
        $model = $this->getModelForRole($role);

        // First try to find by google_id
        $user = $model::where('google_id', $googleUser->getId())->first();

        if ($user) {
            // Update avatar on each login only if not manually uploaded
            if ($user->avatar_type !== 'uploaded') {
                $user->update(['avatar' => $googleUser->getAvatar()]);
            }

            return $user;
        }

        // Check if email exists in ANY other role
        if ($role === 'student' && Organization::where('email', $googleUser->getEmail())->exists()) {
            throw new \Exception('This email is already registered as an Organization. Please log in with the correct role.');
        }

        if ($role === 'organization' && Student::where('email', $googleUser->getEmail())->exists()) {
            throw new \Exception('This email is already registered as a Student. Please log in with the correct role.');
        }

        // Then try to find by email (link Google to existing account) in same role only
        $user = $model::where('email', $googleUser->getEmail())->first();

        if ($user) {
            $user->update([
                'google_id' => $googleUser->getId(),
                'avatar' => $user->avatar_type !== 'uploaded' ? $googleUser->getAvatar() : $user->avatar,
            ]);

            return $user;
        }

        // Create new user
        return $model::create([
            'name' => $googleUser->getName(),
            'email' => $googleUser->getEmail(),
            'google_id' => $googleUser->getId(),
            'avatar' => $googleUser->getAvatar(),
            'avatar_type' => 'google',
            'email_verified_at' => now(), // Google emails are pre-verified
        ]);
    }

    /**
     * Validate that the email matches the institutional domain for the role.
     *
     * @return array<string, bool|string>
     */
    private function validateInstitutionalEmail(string $email, string $role): array
    {
        $allowedDomain = match ($role) {
            'student' => '@my.cspc.edu.ph',
            'organization' => '@cspc.edu.ph',
            default => null,
        };

        if ($allowedDomain === null) {
            return ['valid' => false, 'message' => 'Invalid role specified.'];
        }

        if (! str_ends_with($email, $allowedDomain)) {
            $displayDomain = str_replace('@', '', $allowedDomain);

            return [
                'valid' => false,
                'message' => "Google authentication is restricted to institutional email accounts ({$allowedDomain}) for {$role}s. Your account ({$email}) doesn't match.",
            ];
        }

        return ['valid' => true];
    }

    /**
     * Get the Eloquent model class for the given role.
     *
     * @return class-string<Student|Organization>
     */
    private function getModelForRole(string $role): string
    {
        return match ($role) {
            'organization' => Organization::class,
            default => Student::class,
        };
    }

    /**
     * Get the dashboard URL for the given role.
     */
    private function getDashboardUrl(string $role): string
    {
        return match ($role) {
            'organization' => '/organization/dashboard',
            default => '/student/dashboard',
        };
    }
}
