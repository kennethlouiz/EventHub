<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\AvatarUpdateRequest;
use App\Support\PublicStoragePath;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use League\Flysystem\UnableToWriteFile;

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

        $oldPath = $user->avatar_type === 'uploaded' ? PublicStoragePath::toStoredPath($user->getRawOriginal('avatar')) : null;

        try {
            $path = $request->file('avatar')->store('avatars', 'public');
        } catch (UnableToWriteFile $exception) {
            report($exception);
            $path = false;
        }

        if ($path === false) {
            throw ValidationException::withMessages(['avatar' => 'The profile picture could not be stored. Please try again.']);
        }

        $user->update([
            'avatar' => $path,
            'avatar_type' => 'uploaded',
        ]);

        if ($oldPath !== null && $oldPath !== $path) {
            rescue(fn () => Storage::disk('public')->delete($oldPath));
        }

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
            $path = PublicStoragePath::toStoredPath($user->getRawOriginal('avatar'));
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
