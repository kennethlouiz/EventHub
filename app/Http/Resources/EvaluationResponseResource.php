<?php

namespace App\Http\Resources;

use App\Models\EvaluationAnswer;
use App\Models\EvaluationResponse;
use App\Support\PublicStoragePath;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A student's submitted evaluation. Expects `form.event.organization`, `form.questions` and `answers` to be loaded.
 *
 * @mixin EvaluationResponse
 */
class EvaluationResponseResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $event = $this->form?->event;
        $averageRating = $this->answers
            ->pluck('answer_rating')
            ->filter(fn ($value) => $value !== null)
            ->avg();

        return [
            'id' => $this->id,
            'event_id' => $event?->id,
            'title' => $event?->title,
            'organization' => $event?->organization?->name,
            'department' => $event?->organization?->department,
            'banner_image' => PublicStoragePath::toUrl($event?->banner_image),
            'venue' => $event?->venue,
            'submitted_at' => optional($this->submitted_at)->toIso8601String(),
            'average_rating' => $averageRating !== null ? round((float) $averageRating, 1) : null,
            'answers' => $this->answers->map(function (EvaluationAnswer $answer): array {
                $question = $this->form?->questions->firstWhere('id', $answer->evaluation_question_id);

                return [
                    'question_id' => $answer->evaluation_question_id,
                    'question_text' => $question?->question_text,
                    'type' => $question?->type,
                    'answer_text' => $answer->answer_text,
                    'answer_rating' => $answer->answer_rating,
                ];
            })->values()->all(),
        ];
    }
}
