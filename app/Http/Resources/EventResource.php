<?php

namespace App\Http\Resources;

use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Event
 */
class EventResource extends JsonResource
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
            'title' => $this->title,
            'description' => $this->description,
            'banner_image' => $this->banner_image,
            'category' => $this->category,
            'venue' => $this->venue,
            'location_url' => $this->location_url,
            'start_datetime' => optional($this->start_datetime)->toIso8601String(),
            'end_datetime' => optional($this->end_datetime)->toIso8601String(),
            'registration_deadline' => optional($this->registration_deadline)->toIso8601String(),
            'max_participants' => $this->max_participants,
            'status' => $this->status,
            'is_featured' => (bool) $this->is_featured,
            'organization' => new OrganizationResource($this->whenLoaded('organization')),
            'registrations_count' => $this->whenCounted('registrations'),
            'attendances_count' => $this->whenCounted('attendances'),
            'is_registered' => $this->when(isset($this->is_registered), fn () => (bool) $this->is_registered),
            'registration_status' => $this->when(isset($this->registration_status), fn () => $this->registration_status),
            'has_attended' => $this->when(isset($this->has_attended), fn () => (bool) $this->has_attended),
            'is_evaluated' => $this->when(isset($this->is_evaluated), fn () => (bool) $this->is_evaluated),
            'my_status' => $this->when(isset($this->my_status), fn () => $this->my_status),
            'created_at' => optional($this->created_at)->toIso8601String(),
            'updated_at' => optional($this->updated_at)->toIso8601String(),
        ];
    }
}
