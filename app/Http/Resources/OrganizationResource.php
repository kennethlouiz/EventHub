<?php

namespace App\Http\Resources;

use App\Models\Organization;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Organization
 */
class OrganizationResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'acronym' => $this->acronym,
            'department' => $this->department,
            'affiliation_type' => $this->affiliation_type,
            'affiliation_label' => $this->affiliationLabel(),
            'description' => $this->description,
            'office_location' => $this->office_location,
            'logo' => $this->logo,
            'status' => $this->status,
            'is_suspended' => $this->isSuspended(),
            'suspended_at' => optional($this->suspended_at)->toIso8601String(),
            'events_count' => $this->whenCounted('events'),
            'officers' => $this->whenLoaded('officerMemberships', function () {
                return $this->officerMemberships
                    ->filter(fn ($officer) => $officer->student !== null)
                    ->map(fn ($officer) => [
                        'id' => $officer->id,
                        'position' => $officer->position,
                        'duties' => method_exists($officer, 'assignedDuties') ? $officer->assignedDuties() : [],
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
            }),
            'created_at' => optional($this->created_at)->toIso8601String(),
        ];
    }
}
