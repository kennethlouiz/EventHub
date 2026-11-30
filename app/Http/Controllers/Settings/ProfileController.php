<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\Admin;
use App\Models\Student;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {
        $user = $this->resolveUser();

        return Inertia::render('settings/profile', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
            'avatarType' => $user->avatar_type,
            'studentStats' => $user instanceof Student ? [
                'registered' => $user->registrations()->whereIn('status', ['registered', 'waitlisted'])->count(),
                'attended' => $user->attendances()->count(),
                'certificates' => $user->certificates()->count(),
            ] : null,
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $user = $this->resolveUser() ?? $request->user();

        if ($user instanceof Student) {
            return to_route('profile.edit');
        }

        if ($user instanceof Admin) {
            if ($request->validated('email') !== $user->email) {
                return to_route('profile.edit')->withErrors(['email' => 'Change your administrator email in administrator settings.']);
            }

            $user->update(['name' => $request->validated('name')]);

            return to_route('profile.edit');
        }

        $user->fill($request->validated());

        if ($user->isDirty('email')) {
            $user->email_verified_at = null;
        }

        $user->save();

        return to_route('profile.edit');
    }

    /**
     * Delete the user's profile.
     */
    public function destroy(ProfileDeleteRequest $request): RedirectResponse
    {
        $user = $this->resolveUser();

        // Log out from all guards
        foreach (['student', 'organization', 'admin'] as $guard) {
            Auth::guard($guard)->logout();
        }

        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        Inertia::clearHistory();

        return redirect('/');
    }

    /**
     * Resolve the authenticated user across all guards.
     */
    private function resolveUser(): mixed
    {
        foreach (['admin', 'organization', 'student'] as $guard) {
            if (Auth::guard($guard)->check()) {
                return Auth::guard($guard)->user();
            }
        }

        return null;
    }
}
