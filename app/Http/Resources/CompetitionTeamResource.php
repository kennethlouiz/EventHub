<?php

namespace App\Http\Resources;

use App\Models\CompetitionTeam;
use App\Support\PublicStoragePath;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CompetitionTeam */
class CompetitionTeamResource extends JsonResource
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
            'code' => $this->code,
            'color' => $this->color,
            'department' => $this->department,
            'logo_url' => PublicStoragePath::toUrl($this->logo_path),
        ];
    }
}
