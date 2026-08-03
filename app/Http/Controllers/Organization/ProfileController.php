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
        /** @var Organization $organization */
        $organization = $request->user('organization');

        $eventsCount = $organization->events()->count();

        $participantsCount = $organization->events()
            ->withCount(['registrations' => function ($query) {
                $query->whereIn('status', ['registered', 'waitlisted']);
            }])
            ->get()
            ->sum('registrations_count');

        $officers = $organization->officerMemberships()
            ->with('student:id,name,email,avatar,student_number,department')
            ->orderBy('position')
            ->get()
            ->map(fn ($membership) => [
                'id' => $membership->id,
                'position' => $membership->position,
                'student' => [
                    'id' => $membership->student->id,
                    'name' => $membership->student->name,
                    'email' => $membership->student->email,
                    'avatar' => $membership->student->avatar,
                    'student_number' => $membership->student->student_number,
                    'department' => $membership->student->department,
                ],
            ]);

        return Inertia::render('organization/profile', [
            'stats' => [
                'events' => $eventsCount,
                'participants' => $participantsCount,
                'officers' => $officers->count(),
            ],
            'officers' => $officers,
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
            'name' => $validated['name'],
            'acronym' => $validated['acronym'] ?? null,
            'description' => $validated['description'] ?? null,
        ]);

        return back()->with('toast_success', 'Organization profile updated.');
    }
}
