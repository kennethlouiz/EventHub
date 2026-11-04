<?php

namespace App\Http\Resources;

use App\Models\EventRegistration;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin EventRegistration
 */
class ReceiptResource extends JsonResource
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
            'receipt_number' => sprintf('EH-%06d', $this->id),
            'fee' => $this->event->fee !== null ? (float) $this->event->fee : null,
            'paid_at' => optional($this->fee_paid_at)->toIso8601String(),
            'registered_at' => optional($this->registered_at)->toIso8601String(),
            'event' => $this->when(
                $this->relationLoaded('event'),
                fn () => (new EventResource($this->event))->resolve(),
            ),
        ];
    }
}
