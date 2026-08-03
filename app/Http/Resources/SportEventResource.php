<?php

namespace App\Http\Resources;

use App\Models\SportEvent;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin SportEvent
 */
class SportEventResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'sport_type' => $this->sport_type,
            'format' => $this->format,
            'sport_venue' => $this->sport_venue,
            'schedule' => $this->schedule,
            'officials' => $this->officials,
            'bracket_format' => $this->bracket_format,
            'teams_count' => $this->whenCounted('teams'),
            'matches_count' => $this->whenCounted('matches'),
        ];
    }
}
