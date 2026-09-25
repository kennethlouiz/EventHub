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
            'events_count' => $this->whenCounted('events'),
            'created_at' => optional($this->created_at)->toIso8601String(),
        ];
    }
}
