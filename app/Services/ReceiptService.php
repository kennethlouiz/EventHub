<?php

namespace App\Services;

use App\Models\EventRegistration;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Freeze payment-time receipt data so later event/template edits do not rewrite history.
 *
 * Layout coordinates in defaultFields() are consumed by the receipt renderer;
 * stored template keys are expanded to public URLs only for presentation.
 */
class ReceiptService
{
    /** @return array<string, array{enabled: bool, x: float|int, y: float|int, width: float|int, font_size: int, color: string, align: string}> */
    public static function defaultFields(): array
    {
        $base = ['enabled' => true, 'x' => 8, 'y' => 10, 'width' => 84, 'font_size' => 20, 'color' => '#111827', 'align' => 'left'];

        return [
            'organization_name' => [...$base, 'font_size' => 26],
            'receipt_number' => [...$base, 'x' => 65, 'y' => 20, 'width' => 27, 'font_size' => 18, 'align' => 'right'],
            'student_name' => [...$base, 'y' => 32, 'font_size' => 22],
            'student_number' => [...$base, 'y' => 39, 'width' => 40, 'font_size' => 18],
            'department' => [...$base, 'x' => 52, 'y' => 39, 'width' => 40, 'font_size' => 18],
            'event_title' => [...$base, 'y' => 48],
            'paid_at' => [...$base, 'y' => 60, 'width' => 45, 'font_size' => 18],
            'amount' => [...$base, 'x' => 55, 'y' => 60, 'width' => 37, 'font_size' => 26, 'align' => 'right'],
        ];
    }

    /** @param array<string, mixed>|null $template
     * @return array<string, mixed>|null
     */
    public static function templatePayload(?array $template): ?array
    {
        if (empty($template['image_path'])) {
            return null;
        }

        return [...$template, 'image_url' => Storage::disk('public')->url($template['image_path'])];
    }

    /**
     * Return an existing snapshot or create it under a registration row lock.
     *
     * Custom templates apply only when their update timestamp predates payment.
     * The snapshot copies payer/event/fee data rather than reading live values
     * on later downloads.
     *
     * @param  bool  $newPayment  Select default layout version 2 for a newly recorded payment.
     */
    public function snapshot(EventRegistration $registration, bool $newPayment = false): EventRegistration
    {
        if ($registration->receipt_snapshot !== null) {
            return $registration;
        }

        return DB::transaction(function () use ($registration, $newPayment): EventRegistration {
            $receipt = EventRegistration::query()->with(['event.organization', 'event.collaborators', 'student'])->lockForUpdate()->findOrFail($registration->id);
            if ($receipt->receipt_snapshot !== null) {
                return $receipt;
            }

            $template = $receipt->event->receipt_template_mode === 'custom' ? $receipt->event->receipt_template : null;
            if ($template !== null && ($receipt->fee_paid_at === null || empty($template['updated_at'])
                || $receipt->fee_paid_at->lessThan(CarbonImmutable::parse($template['updated_at'])))) {
                $template = null;
            }

            $layout = $template !== null ? 'custom' : 'default';

            $receipt->receipt_snapshot = [
                'receipt_number' => sprintf('EH-%06d', $receipt->id),
                'layout' => $layout,
                'layout_version' => $layout === 'default' && $newPayment ? 2 : null,
                'fee' => $receipt->event->fee !== null ? (float) $receipt->event->fee : null,
                'paid_at' => $receipt->fee_paid_at?->toIso8601String(),
                'registered_at' => $receipt->registered_at?->toIso8601String(),
                'payer' => [
                    'name' => $receipt->student?->name ?? 'Student',
                    'student_number' => $receipt->student?->student_number,
                    'department' => $receipt->student?->department,
                ],
                'event' => [
                    'title' => $receipt->event->title,
                    'venue' => $receipt->event->venue,
                    'start_datetime' => $receipt->event->start_datetime?->toIso8601String(),
                    'organization' => [
                        'id' => $receipt->event->organization?->id,
                        'name' => $receipt->event->organization?->name ?? 'CSPC Organization',
                    ],
                ],
                'template' => $template,
            ];
            $receipt->save();

            return $receipt;
        });
    }
}
