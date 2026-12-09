<?php

namespace App\Http\Resources;

use App\Models\EventRegistration;
use App\Services\ReceiptService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin EventRegistration
 */
class ReceiptResource extends JsonResource
{
    /**
     * Prefer frozen receipt/event/payer values, with legacy live-data fallbacks.
     *
     * Template storage keys become public delivery URLs. Rendering an old receipt
     * must not be assumed to use the latest event title, fee or template.
     *
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $snapshot = $this->receipt_snapshot ?? [];
        $template = ReceiptService::templatePayload($snapshot['template'] ?? null);
        $event = $this->relationLoaded('event') ? (new EventResource($this->event))->resolve() : null;
        if ($event !== null && isset($snapshot['event'])) {
            $event = array_replace_recursive($event, $snapshot['event']);
        }

        return [
            'id' => $this->id,
            'receipt_number' => $snapshot['receipt_number'] ?? sprintf('EH-%06d', $this->id),
            'layout' => $snapshot['layout'] ?? ($template === null ? 'default' : 'custom'),
            'layout_version' => $snapshot['layout_version'] ?? null,
            'fee' => $snapshot['fee'] ?? ($this->event->fee !== null ? (float) $this->event->fee : null),
            'paid_at' => $snapshot['paid_at'] ?? optional($this->fee_paid_at)->toIso8601String(),
            'registered_at' => $snapshot['registered_at'] ?? optional($this->registered_at)->toIso8601String(),
            'payer' => $snapshot['payer'] ?? [
                'name' => $this->student?->name ?? 'Student',
                'student_number' => $this->student?->student_number,
                'department' => $this->student?->department,
            ],
            'template' => $template,
            'event' => $this->when($event !== null, $event),
        ];
    }
}
