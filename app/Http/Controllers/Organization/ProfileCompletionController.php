<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\CompleteProfileRequest;
use App\Models\Organization;
use App\Support\AcademicCatalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProfileCompletionController extends Controller
{
    /**
     * Show the organization profile completion form.
     */
    public function show(Request $request): Response
    {
        $organization = $request->user('organization');

        return Inertia::render('organization/complete-profile', [
            'organization' => [
                'name' => $organization->name,
                'email' => $organization->email,
                'avatar' => $organization->avatar,
                'avatar_type' => $organization->avatar_type,
                'acronym' => $organization->acronym,
                'department' => $organization->department,
                'affiliation_type' => $organization->affiliation_type,
                'description' => $organization->description,
                'office_location' => $organization->office_location,
            ],
            'departments' => app(AcademicCatalog::class)->selectableCollegeCodes($request->user('organization')?->department),
        ]);
    }

    /**
     * Persist the organization profile and mark it complete.
     */
    public function store(CompleteProfileRequest $request): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');

        $validated = $request->validated();

        if (($validated['affiliation_type'] ?? Organization::AFFILIATION_COLLEGE) === Organization::AFFILIATION_INSTITUTIONAL) {
            $validated['department'] = null;
        }

        $organization->update([
            ...$validated,
            'profile_completed_at' => now(),
        ]);

        if ($organization->status !== 'approved') {
            return redirect()->route('organization.pending')
                ->with('toast_success', 'Profile updated! Your organization account is awaiting administrator approval.');
        }

        return redirect()->route('organization.dashboard')
            ->with('toast_success', 'Welcome! Your organization profile is all set.');
    }
}
