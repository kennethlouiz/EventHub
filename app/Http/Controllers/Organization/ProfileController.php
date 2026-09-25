<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\UpdateProfileRequest;
use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationUpdateRequest;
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

        $pendingUpdateRequest = $organization->pendingUpdateRequest;
        $latestRejectedRequest = ! $pendingUpdateRequest
            ? $organization->updateRequests()
                ->where('status', OrganizationUpdateRequest::STATUS_REJECTED)
                ->latest()
                ->first()
            : null;

        return Inertia::render('organization/profile', [
            'stats' => [
                'events' => $eventsCount,
                'participants' => $participantsCount,
                'officers' => $officers->count(),
            ],
            'officers' => $officers,
            'duty_options' => OfficerDuties::options(),
            'pending_update_request' => $pendingUpdateRequest ? [
                'id' => $pendingUpdateRequest->id,
                'name' => $pendingUpdateRequest->name,
                'acronym' => $pendingUpdateRequest->acronym,
                'affiliation_type' => $pendingUpdateRequest->affiliation_type,
                'department' => $pendingUpdateRequest->department,
                'affiliation_label' => $pendingUpdateRequest->affiliationLabel(),
                'status' => $pendingUpdateRequest->status,
                'created_at' => $pendingUpdateRequest->created_at?->toIso8601String(),
            ] : null,
            'latest_rejected_request' => $latestRejectedRequest ? [
                'id' => $latestRejectedRequest->id,
                'name' => $latestRejectedRequest->name,
                'admin_notes' => $latestRejectedRequest->admin_notes,
                'reviewed_at' => $latestRejectedRequest->reviewed_at?->toIso8601String(),
            ] : null,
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

        $descriptionChanged = ($validated['description'] ?? null) !== $organization->description;
        $officeLocationChanged = ($validated['office_location'] ?? null) !== $organization->office_location;

        if ($descriptionChanged || $officeLocationChanged) {
            $immediateUpdates = [];
            if ($descriptionChanged) {
                $immediateUpdates['description'] = $validated['description'] ?? null;
            }
            if ($officeLocationChanged) {
                $immediateUpdates['office_location'] = $validated['office_location'] ?? null;
            }
            $organization->update($immediateUpdates);
        }

        $targetName = $validated['name'];
        $targetAcronym = $validated['acronym'] ?? null;
        $targetAffiliationType = $validated['affiliation_type'];
        $targetDepartment = $validated['department'] ?? null;

        $coreChanged = $targetName !== $organization->name
            || $targetAcronym !== $organization->acronym
            || $targetAffiliationType !== $organization->affiliation_type
            || $targetDepartment !== $organization->department;

        if ($coreChanged) {
            $pendingRequest = $organization->pendingUpdateRequest;

            if ($pendingRequest) {
                $pendingRequest->update([
                    'name' => $targetName,
                    'acronym' => $targetAcronym,
                    'affiliation_type' => $targetAffiliationType,
                    'department' => $targetDepartment,
                ]);
            } else {
                $organization->updateRequests()->create([
                    'name' => $targetName,
                    'acronym' => $targetAcronym,
                    'affiliation_type' => $targetAffiliationType,
                    'department' => $targetDepartment,
                    'old_name' => $organization->name,
                    'old_acronym' => $organization->acronym,
                    'old_affiliation_type' => $organization->affiliation_type,
                    'old_department' => $organization->department,
                    'status' => OrganizationUpdateRequest::STATUS_PENDING,
                ]);
            }

            if ($descriptionChanged && $officeLocationChanged) {
                $immediateLabel = 'Description and office location updated.';
            } elseif ($descriptionChanged) {
                $immediateLabel = 'Description updated.';
            } elseif ($officeLocationChanged) {
                $immediateLabel = 'Office location updated.';
            } else {
                $immediateLabel = null;
            }

            $message = $immediateLabel
                ? "{$immediateLabel} Changes to organization details submitted for administrator approval."
                : 'Changes to organization details submitted for administrator approval.';

            return back()->with('toast_success', $message);
        }

        if ($descriptionChanged && $officeLocationChanged) {
            return back()->with('toast_success', 'Organization description and office location updated.');
        }

        if ($descriptionChanged) {
            return back()->with('toast_success', 'Organization description updated.');
        }

        if ($officeLocationChanged) {
            return back()->with('toast_success', 'Organization office location updated.');
        }

        return back()->with('toast_info', 'No changes were detected.');
    }

    /**
     * Cancel a pending organization update request.
     */
    public function cancelUpdateRequest(Request $request, OrganizationUpdateRequest $updateRequest): RedirectResponse
    {
        $organization = $request->user('organization');

        if ($updateRequest->organization_id !== $organization->id) {
            abort(403);
        }

        if (! $updateRequest->isPending()) {
            return back()->with('toast_error', 'This request is no longer pending.');
        }

        $updateRequest->update([
            'status' => OrganizationUpdateRequest::STATUS_CANCELLED,
        ]);

        return back()->with('toast_success', 'Profile update request has been cancelled.');
    }
}
