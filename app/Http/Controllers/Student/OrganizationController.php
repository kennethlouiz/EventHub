<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\Student;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationController extends Controller
{
    /**
     * List organizations where the student is an officer.
     */
    public function index(Request $request): Response
    {
        /** @var Student $student */
        $student = $request->user('student');

        $organizations = $student->organizationsAsOfficer()
            ->orderBy('name')
            ->get()
            ->map(fn (Organization $organization) => [
                'id' => $organization->id,
                'name' => $organization->name,
                'acronym' => $organization->acronym,
                'department' => $organization->department,
                'affiliation_type' => $organization->affiliation_type,
                'logo' => $organization->logo ?? $organization->avatar,
                'position' => $organization->pivot->position,
                'duties' => OfficerDuties::sanitize($organization->pivot->duties ?? []),
            ]);

        return Inertia::render('student/organizations/index', [
            'organizations' => $organizations,
        ]);
    }

    /**
     * Show one organization the student belongs to as an officer.
     */
    public function show(Request $request, Organization $organization): Response
    {
        /** @var Student $student */
        $student = $request->user('student');

        $membership = $student->officerMemberships()
            ->where('organization_id', $organization->id)
            ->first();

        if ($membership === null) {
            abort(403, 'You are not an officer of this organization.');
        }

        $officers = $organization->officerMemberships()
            ->whereHas('student')
            ->with('student:id,name,email,avatar,student_number,department')
            ->orderBy('position')
            ->get()
            ->filter(fn ($officer) => $officer->student !== null)
            ->map(fn ($officer) => [
                'id' => $officer->id,
                'position' => $officer->position,
                'student' => [
                    'id' => $officer->student->id,
                    'name' => $officer->student->name,
                    'email' => $officer->student->email,
                    'avatar' => $officer->student->avatar,
                    'student_number' => $officer->student->student_number,
                    'department' => $officer->student->department,
                ],
            ])
            ->values();

        return Inertia::render('student/organizations/show', [
            'organization' => [
                'id' => $organization->id,
                'name' => $organization->name,
                'acronym' => $organization->acronym,
                'department' => $organization->department,
                'affiliation_type' => $organization->affiliation_type,
                'description' => $organization->description,
                'office_location' => $organization->office_location,
                'logo' => $organization->logo ?? $organization->avatar,
            ],
            'my_position' => $membership->position,
            'my_duties' => $membership->assignedDuties(),
            'duty_options' => OfficerDuties::options(),
            'officers' => $officers,
        ]);
    }

    /**
     * Enter the organization workspace for an assigned duty.
     */
    public function enterWorkspace(Request $request, Organization $organization): RedirectResponse
    {
        /** @var Student $student */
        $student = $request->user('student');

        $membership = $student->officerMemberships()
            ->where('organization_id', $organization->id)
            ->first();

        if ($membership === null) {
            abort(403, 'You are not an officer of this organization.');
        }

        $duty = $request->validate([
            'duty' => ['required', 'string', Rule::in(OfficerDuties::ALL)],
        ])['duty'];

        if (! $membership->hasDuty($duty)) {
            $dutyLabel = OfficerDuties::LABELS[$duty] ?? $duty;
            abort(403, "Access Restricted: You are not assigned the '{$dutyLabel}' duty for this organization.");
        }

        app(OrganizationContext::class)->enter($organization);

        return redirect()->route(OfficerDuties::landingRoute($duty));
    }
}
