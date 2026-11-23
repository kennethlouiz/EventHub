<?php

namespace App\Http\Resources;

use App\Models\EvaluationForm;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin EvaluationForm
 */
class EvaluationFormResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'title' => $this->title,
            'description' => $this->description,
            'is_active' => (bool) $this->is_active,
            'allows_evaluation_without_attendance' => (bool) $this->allows_evaluation_without_attendance,
            'sections' => $this->whenLoaded(
                'sections',
                fn () => FormSectionResource::collection($this->sections)->resolve(),
            ),
            'questions' => $this->whenLoaded(
                'questions',
                fn () => EvaluationQuestionResource::collection($this->questions)->resolve(),
            ),
            'responses_count' => $this->whenCounted('responses'),
            'last_actor' => $this->lastActorPayload(),
        ];
    }
}
