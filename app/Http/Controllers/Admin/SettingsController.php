<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdatePlatformSettingsRequest;
use App\Models\PlatformSetting;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    /**
     * Show the platform settings form.
     */
    public function edit(): Response
    {
        $settings = PlatformSetting::current();

        return Inertia::render('admin/settings', [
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
}
