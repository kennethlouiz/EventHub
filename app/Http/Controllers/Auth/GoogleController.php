<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Laravel\Socialite\Facades\Socialite;

class GoogleController extends Controller
{
    /**
     * The allowed roles for Google sign-in.
     */
    private const ALLOWED_ROLES = ['student', 'organization'];

    /**
     * Redirect the user to Google's OAuth consent screen.
     */
    public function redirect(Request $request, string $role): RedirectResponse
    {
        if (! in_array($role, self::ALLOWED_ROLES)) {
            abort(404);
        }

        return Socialite::driver('google')
            ->with(['state' => $role])
            ->stateless()
            ->redirect();
    }

    /**
     * Handle the callback from Google.
     */
    public function callback(Request $request): RedirectResponse
    {
        $role = $request->input('state', 'student');

        if (! in_array($role, self::ALLOWED_ROLES)) {
            return redirect()->route('login')->withErrors([
                'google' => 'Invalid role specified.',
            ]);
        }

        try {
            $googleUser = Socialite::driver('google')->stateless()->user();
        } catch (\Exception $e) {
            \Log::error('Google callback FULL error', [
                'message' => $e->getMessage(),
                'class' => get_class($e),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);
            return redirect()->route('login')->withErrors(['google' => 'Google authentication failed. Please try again.']);
        }

        try {
            $user = $this->findOrCreateUser($googleUser, $role);
        } catch (\Exception $e) {
            return redirect()->route('login')->withErrors(['google' => $e->getMessage()]);
        }

        Auth::guard($role)->login($user, remember: true);

        $request->session()->regenerate();

        return redirect()->intended($this->getDashboardUrl($role));
    }

    /**
     * Find an existing user by Google ID or email, or create a new one.
     */
    private function findOrCreateUser(
        \Laravel\Socialite\Contracts\User $googleUser,
        string $role
    ): Student|Organization {
        $model = $this->getModelForRole($role);

        // First try to find by google_id
        $user = $model::where('google_id', $googleUser->getId())->first();

        if ($user) {
            // Update avatar on each login
            $user->update(['avatar' => $googleUser->getAvatar()]);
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
                'avatar' => $googleUser->getAvatar(),
            ]);
            return $user;
        }

        // Create new user
        return $model::create([
            'name' => $googleUser->getName(),
            'email' => $googleUser->getEmail(),
            'google_id' => $googleUser->getId(),
            'avatar' => $googleUser->getAvatar(),
            'email_verified_at' => now(), // Google emails are pre-verified
        ]);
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
