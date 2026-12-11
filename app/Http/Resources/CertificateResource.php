<?php

namespace App\Http\Resources;

use App\Http\Requests\Organization\StoreEventRequest;
use App\Models\Certificate;
use App\Support\PublicStoragePath;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Certificate
 */
class CertificateResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $event = $this->event;

        $categoryLabel = $event?->category === 'competition' && $event->competition_kind
            ? (StoreEventRequest::COMPETITION_KIND_LABELS[$event->competition_kind] ?? 'Competition')
            : ucfirst((string) ($event?->category ?? ''));

        return [
            'id' => $this->id,
            'certificate_code' => $this->certificate_code,
            'issued_at' => optional($this->issued_at)->toIso8601String(),
            'event_id' => $this->event_id,
            'event_title' => $event?->title,
            'organization' => $event?->organization?->name,
            'category' => $event?->category,
            'category_label' => $categoryLabel !== '' ? $categoryLabel : null,
            'student_name' => $this->student?->name,
            'template_url' => PublicStoragePath::toUrl($event?->certificate_template),
            'name_offset_y' => (int) ($event?->certificate_name_offset_y ?? 48),
            'name_offset_x' => (int) ($event?->certificate_name_offset_x ?? 50),
            'name_font_size' => (int) ($event?->certificate_name_font_size ?? 48),
            'certificate_name_font_family' => $event?->certificate_name_font_family ?? 'serif',
            'certificate_body_font_family' => $event?->certificate_body_font_family ?? 'serif',
            'certificate_size' => $event?->certificate_size ?? 'a4_landscape',
        ];
    }
}
