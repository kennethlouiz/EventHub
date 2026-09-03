<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\AvatarUpdateRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;

class AvatarController extends Controller
{
    /**
     * Upload a new profile avatar.
     */
    public function store(AvatarUpdateRequest $request): RedirectResponse
    {
        $user = $this->resolveUser();

        if ($user === null) {
            return back()->withErrors(['avatar' => 'Unauthorized.']);
        }

        // Delete old uploaded file if one exists
        if ($user->avatar_type === 'uploaded' && $user->avatar !== null) {
            $oldPath = preg_replace('#^.*?/storage/#', '', $user->avatar);
            Storage::disk('public')->delete($oldPath);
        }

        $path = $request->file('avatar')->store('avatars', 'public');
        $url = Storage::disk('public')->url($path);

        $user->update([
            'avatar' => $url,
            'avatar_type' => 'uploaded',
        ]);

        return back()->with('toast_success', 'Profile picture updated.');
    }

    /**
     * Remove the uploaded avatar and revert to the Google photo.
     */
    public function destroy(Request $request): RedirectResponse
    {
        $user = $this->resolveUser();

        if ($user === null) {
            return back()->withErrors(['avatar' => 'Unauthorized.']);
        }

        if ($user->avatar_type === 'uploaded' && $user->avatar !== null) {
            $path = preg_replace('#^.*?/storage/#', '', $user->avatar);
            Storage::disk('public')->delete($path);
        }

        $user->update([
            'avatar' => null,
            'avatar_type' => 'google',
        ]);

        return back()->with('toast_success', 'Profile picture removed.');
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
