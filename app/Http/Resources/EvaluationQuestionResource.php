<?php

namespace App\Http\Resources;

use App\Models\EvaluationQuestion;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin EvaluationQuestion
 */
class EvaluationQuestionResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'section_id' => $this->section_id,
            'question_text' => $this->question_text,
            'type' => $this->type,
            'options' => $this->options ?? [],
            'is_required' => (bool) $this->is_required,
            'order' => (int) $this->order,
        ];
    }
}
