<?php

namespace App\Support;

use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\Student;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/**
 * Resolve an organization workspace independently from the person acting within it.
 *
 * An organization login takes precedence for workspace resolution. Student access
 * requires a selected session workspace and a current officer membership; selection
 * alone is not proof of access. Route middleware and event authorization apply the
 * approval and duty boundaries around this context.
 */
class OrganizationContext
{
    public const SESSION_KEY = 'officer_organization_id';

    /** Resolve a usable workspace or abort with 403 rather than returning no tenant. */
    public function organization(): Organization
    {
        return $this->organizationOrNull()
            ?? abort(403, 'You do not have access to this organization workspace.');
    }

    public function organizationOrNull(): ?Organization
    {
        $organization = Auth::guard('organization')->user();

        if ($organization instanceof Organization) {
            return $organization;
        }

        $student = Auth::guard('student')->user();
        $organizationId = session(self::SESSION_KEY);

        if (! $student instanceof Student || $organizationId === null) {
            return null;
        }

        $workspace = Organization::query()->find($organizationId);

        if ($workspace instanceof Organization && $this->membershipFor($student, $workspace) !== null) {
            return $workspace;
        }

        return null;
    }

    /**
     * Identify the account to record in audit fields, preserving the student officer
     * identity while organization-owned records remain under the selected workspace.
     */
    public function actor(): Organization|Student
    {
        $student = Auth::guard('student')->user();

        if ($student instanceof Student && session()->has(self::SESSION_KEY)) {
            return $student;
        }

        return $this->organization();
    }

    /**
     * Organization accounts receive every officer duty; students use current membership grants.
     *
     * @return list<string>
     */
    public function duties(): array
    {
        if (Auth::guard('organization')->check()) {
            return OfficerDuties::ALL;
        }

        $student = Auth::guard('student')->user();

        if (! $student instanceof Student) {
            return [];
        }

        $membership = $this->membershipFor($student, $this->organization());

        return OfficerDuties::sanitize($membership?->duties);
    }

    public function hasDuty(string $duty): bool
    {
        if (Auth::guard('organization')->check()) {
            return true;
        }

        return in_array($duty, $this->duties(), true);
    }

    /** Detect session selection only; organizationOrNull() additionally verifies membership. */
    public function isOfficerWorkspace(): bool
    {
        return Auth::guard('student')->check() && session()->has(self::SESSION_KEY);
    }

    /** Persist the current actor's morph identity, display name, and timestamp on a model. */
    public function stamp(Model $model): void
    {
        $actor = $this->actor();

        $model->forceFill([
            'last_actor_type' => $actor->getMorphClass(),
            'last_actor_id' => $actor->getKey(),
            'last_actor_name' => $actor->name,
            'last_acted_at' => now(),
        ])->save();
    }

    /** Select a workspace in the session; callers must authorize entry before invoking this. */
    public function enter(Organization $organization): void
    {
        session()->put(self::SESSION_KEY, $organization->id);
    }

    /**
     * Expose student workspace metadata for Inertia and clear stale session selections.
     * These props support navigation; backend middleware still enforces access.
     *
     * @return array{id: int, name: string, acronym: string|null, department: string|null, affiliation_type: string, position: string, duties: list<string>}|null
     */
    public function inertiaWorkspace(): ?array
    {
        if (! $this->isOfficerWorkspace()) {
            return null;
        }

        $organization = $this->organizationOrNull();

        if ($organization === null) {
            session()->forget(self::SESSION_KEY);

            return null;
        }

        $student = Auth::guard('student')->user();

        if (! $student instanceof Student) {
            return null;
        }

        $membership = $this->membershipFor($student, $organization);

        if ($membership === null) {
            session()->forget(self::SESSION_KEY);

            return null;
        }

        return [
            'id' => $organization->id,
            'name' => $organization->name,
            'acronym' => $organization->acronym,
            'department' => $organization->department,
            'affiliation_type' => $organization->affiliation_type,
            'position' => $membership->position,
            'duties' => OfficerDuties::sanitize($membership->duties),
        ];
    }

    private function membershipFor(Student $student, Organization $organization): ?OrganizationOfficer
    {
        return $student->officerMemberships()
            ->where('organization_id', $organization->id)
            ->first();
    }
}
