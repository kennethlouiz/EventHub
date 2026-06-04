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
            'organization_name' => $this->organization_name,
            'acronym' => $this->acronym,
            'department' => $this->department,
            'description' => $this->description,
            'logo' => $this->logo,
            'status' => $this->status,
            'events_count' => $this->whenCounted('events'),
            'created_at' => optional($this->created_at)->toIso8601String(),
        ];
    }
}
