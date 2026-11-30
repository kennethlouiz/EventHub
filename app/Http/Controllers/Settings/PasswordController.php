<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\PasswordUpdateRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PasswordController extends Controller
{
    /**
     * Show the user's password settings page.
     */
    public function edit(Request $request): Response|RedirectResponse
    {
        if ($request->user('admin')) {
            return to_route('admin.settings');
        }

        return Inertia::render('settings/password');
    }

    /**
     * Update the user's password.
     */
    public function update(PasswordUpdateRequest $request): RedirectResponse
    {
        if ($request->user('admin')) {
            return to_route('admin.settings')->withErrors(['password' => 'Use administrator settings to change your password.']);
        }

        $request->user()->update([
            'password' => $request->password,
        ]);

        return back();
    }
}
