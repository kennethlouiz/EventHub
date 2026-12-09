<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreOfficerRequest;
use App\Http\Requests\Organization\UpdateOfficerRequest;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\Student;
use App\Notifications\OfficerDutyNotification;
use App\Support\OfficerDuties;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Manage student officer memberships and duties for the current organization.
 *
 * Membership does not convert a student's account guard. OrganizationContext
 * resolves workspace access on later requests and intersects event grants.
 */
class OfficerController extends Controller
{
    /**
     * Search students that can be added as officers.
     */
    public function searchStudents(Request $request): JsonResponse
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');

        $query = trim((string) $request->string('q'));

        if (mb_strlen($query) < 2) {
            return response()->json(['data' => []]);
        }

        $existingOfficerIds = $organization->officerMemberships()->pluck('student_id');

        $students = Student::query()
            ->whereNotIn('id', $existingOfficerIds)
            ->where(function ($builder) use ($query): void {
                $builder->where('name', 'like', "%{$query}%")
                    ->orWhere('email', 'like', "%{$query}%")
                    ->orWhere('student_number', 'like', "%{$query}%");
            })
            ->orderBy('name')
            ->limit(10)
            ->get(['id', 'name', 'email', 'avatar', 'student_number', 'department']);

        return response()->json([
            'data' => $students->map(fn (Student $student) => [
                'id' => $student->id,
                'name' => $student->name,
                'email' => $student->email,
                'avatar' => $student->avatar,
                'student_number' => $student->student_number,
                'department' => $student->department,
            ]),
        ]);
    }

    /**
     * Add a student officer to the organization.
     */
    public function store(StoreOfficerRequest $request): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');
        $validated = $request->validated();

        $officer = $organization->officerMemberships()->create([
            'student_id' => $validated['student_id'],
            'position' => $validated['position'],
            'duties' => OfficerDuties::sanitize($validated['duties'] ?? []),
        ]);
        $officer->load(['student', 'organization']);

        if ($officer->student !== null) {
            $officer->student->notify(new OfficerDutyNotification($officer, 'officer_assigned'));
        }

        return back()->with('toast_success', 'Officer added.');
    }

    /**
     * Update an officer's position.
     */
    public function update(UpdateOfficerRequest $request, OrganizationOfficer $officer): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');

        if ($officer->organization_id !== $organization->id) {
            abort(404);
        }

        $validated = $request->validated();
        $previousPosition = $officer->position;
        $previousDuties = $officer->assignedDuties();
        $nextDuties = OfficerDuties::sanitize($validated['duties'] ?? []);

        $officer->update([
            'position' => $validated['position'],
            'duties' => $nextDuties,
        ]);

        if ($officer->position !== $previousPosition || $nextDuties !== $previousDuties) {
            $officer->load(['student', 'organization']);

            if ($officer->student !== null) {
                $officer->student->notify(new OfficerDutyNotification($officer, 'officer_updated'));
            }
        }

        return back()->with('toast_success', 'Officer updated.');
    }

    /**
     * Remove an officer from the organization.
     */
    public function destroy(Request $request, OrganizationOfficer $officer): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');

        if ($officer->organization_id !== $organization->id) {
            abort(404);
        }

        $officer->delete();

        return back()->with('toast_success', 'Officer removed.');
    }
}
