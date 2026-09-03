<?php

namespace App\Http\Resources;

use App\Models\CulturalEvent;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin CulturalEvent
 */
class CulturalEventResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'cultural_type' => $this->cultural_type,
            'venue' => $this->venue,
            'schedule' => $this->schedule,
        ];
    }
}
