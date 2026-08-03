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
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status,
            'registered_at' => optional($this->registered_at)->toIso8601String(),
            'fee_paid_at' => optional($this->fee_paid_at)->toIso8601String(),
            'is_fee_paid' => $this->fee_paid_at !== null,
            'has_attended' => (bool) ($this->has_attended ?? false),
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
