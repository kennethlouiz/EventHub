<?php

namespace App\Http\Resources;

use App\Models\SportTeam;
use App\Support\PublicStoragePath;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin SportTeam
 */
class SportTeamResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'logo_url' => PublicStoragePath::toUrl($this->logo_path),
            'department' => $this->department,
            'seed' => $this->seed,
            'qualification_status' => $this->qualification_status,
            'members_count' => $this->when(
                isset($this->students_count) || $this->relationLoaded('students'),
                fn () => (int) ($this->students_count ?? $this->students->count()),
            ),
            'member_ids' => $this->when(
                $this->relationLoaded('students'),
                fn () => $this->students->pluck('id')->values()->all(),
            ),
            'member_names' => $this->when(
                $this->relationLoaded('students'),
                fn () => $this->students->pluck('name')->values()->all(),
            ),
            'last_actor' => $this->lastActorPayload(),
        ];
    }
}
