<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreQuizScoreRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * Each round has five questions, so a team can answer at most five correctly.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'rounds' => ['required', 'array'],
            'rounds.*' => ['required', 'integer', 'min:0', 'max:5'],
            'tiebreak_points' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ];
    }
}
