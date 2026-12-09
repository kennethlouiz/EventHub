<?php

namespace App\Http\Resources;

use App\Models\EventRegistration;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin EventRegistration
 */
class ParticipantResource extends JsonResource
{
    /**
     * Serialize registration/payment state using optional attendance/event context.
     *
     * With event/student loaded, automatic exemption can be reflected in the output.
     * Answers are conditional on eager loading; absent relations differ from null.
     *
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $attendance = $this->latest_attendance ?? null;
        $event = $this->relationLoaded('event') ? $this->event : null;

        $paymentStatus = $this->payment_status ?? ($this->fee_paid_at !== null ? 'paid' : 'unpaid');
        $paymentRemarks = $this->payment_remarks;
        $isFeeWaived = $paymentStatus === 'waived';

        if ($paymentStatus !== 'paid' && ! $isFeeWaived && $event && $event->hasFee() && $this->relationLoaded('student') && $this->student) {
            if ($event->isStudentFeeExempt($this->student)) {
                $paymentStatus = 'waived';
                $isFeeWaived = true;
                $paymentRemarks = $paymentRemarks ?: 'Fee Exempted (Department/Program Exemption)';
            }
        }

        return [
            'id' => $this->id,
            'status' => $this->status,
            'registered_at' => optional($this->registered_at)->toIso8601String(),
            'fee_paid_at' => optional($this->fee_paid_at)->toIso8601String(),
            'payment_status' => $paymentStatus,
            'payment_remarks' => $paymentRemarks,
            'is_fee_paid' => $this->fee_paid_at !== null || $paymentStatus === 'paid',
            'is_fee_waived' => $isFeeWaived,
            'has_receipt' => in_array($this->status, ['registered', 'waitlisted'], true)
                && $this->fee_paid_at !== null
                && ! $isFeeWaived
                && ($this->receipt_snapshot !== null || ($event !== null && $event->hasFee())),
            'last_actor' => $this->lastActorPayload(),
            'has_attended' => (bool) ($this->has_attended ?? false),
            'last_activity_at' => optional($this->last_activity_at)->toIso8601String(),
            'attendance' => $attendance ? [
                'checked_in_at' => optional($attendance->checked_in_at)->toIso8601String(),
                'status' => $attendance->status ?? 'checked_in',
                'status_label' => $attendance->statusLabel(),
                'method' => $attendance->method,
                'session_name' => $attendance->session?->name,
            ] : null,
            'student' => new StudentResource($this->whenLoaded('student')),
            'answers' => $this->whenLoaded('answers', function () {
                return $this->answers
                    ->sortBy(fn ($answer) => $answer->question?->order ?? 0)
                    ->values()
                    ->map(fn ($answer) => [
                        'question_id' => $answer->registration_question_id,
                        'question_text' => $answer->question?->question_text ?? 'Question',
                        'type' => $answer->question?->type ?? 'text',
                        'answer_text' => $answer->answer_text,
                    ])
                    ->all();
            }),
        ];
    }
}
