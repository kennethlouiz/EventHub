<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\UpdateProfileRequest;
use App\Models\Organization;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Show the organization profile page with computed stats.
     */
    public function edit(Request $request): Response
    {
        $organization = $request->user('organization');

        $eventsCount = $organization->events()->count();

        $participantsCount = $organization->events()
            ->withCount(['registrations' => function ($query) {
                $query->whereIn('status', ['registered', 'waitlisted']);
            }])
            ->get()
            ->sum('registrations_count');

        return Inertia::render('organization/profile', [
            'stats' => [
                'events' => $eventsCount,
                'participants' => $participantsCount,
            ],
        ]);
    }

    /**
     * Update the organization's public profile.
     */
    public function update(UpdateProfileRequest $request): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');

        $validated = $request->validated();

        $organization->update([
            'organization_name' => $validated['organization_name'],
            'acronym' => $validated['acronym'] ?? null,
            'description' => $validated['description'] ?? null,
            'officers' => array_values($validated['officers'] ?? []),
        ]);

        return back()->with('toast_success', 'Organization profile updated.');
    }
}
