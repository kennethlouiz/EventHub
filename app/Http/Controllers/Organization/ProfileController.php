<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\UpdateProfileRequest;
use App\Models\Event;
use App\Models\Organization;
use App\Support\OfficerDuties;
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

        $eventsCount = Event::query()->accessibleTo($organization)->count();

        $participantsCount = Event::query()
            ->accessibleTo($organization)
            ->withCount(['registrations' => function ($query) {
                $query->whereIn('status', ['registered', 'waitlisted']);
            }])
            ->get()
            ->sum('registrations_count');

        $officers = $organization->officerMemberships()
            ->whereHas('student')
            ->with('student:id,name,email,avatar,student_number,department')
            ->orderBy('position')
            ->get()
            ->map(fn ($membership) => [
                'id' => $membership->id,
                'position' => $membership->position,
                'duties' => $membership->assignedDuties(),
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
            'duty_options' => OfficerDuties::options(),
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

        if (($validated['affiliation_type'] ?? Organization::AFFILIATION_COLLEGE) === Organization::AFFILIATION_INSTITUTIONAL) {
            $validated['department'] = null;
        }

        $organization->update([
            'name' => $validated['name'],
            'acronym' => $validated['acronym'] ?? null,
            'affiliation_type' => $validated['affiliation_type'],
            'department' => $validated['department'] ?? null,
            'description' => $validated['description'] ?? null,
        ]);

        return back()->with('toast_success', 'Organization profile updated.');
    }
}
