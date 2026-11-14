<?php

namespace App\Http\Resources;

use App\Models\RegistrationQuestion;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin RegistrationQuestion
 */
class RegistrationQuestionResource extends JsonResource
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
            'section_id' => $this->section_id,
            'question_text' => $this->question_text,
            'type' => $this->type,
            'options' => $this->options ?? [],
            'allows_other' => (bool) $this->allows_other,
            'is_required' => (bool) $this->is_required,
            'order' => (int) $this->order,
        ];
    }
}
