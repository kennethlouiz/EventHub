<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class PublishLiveSportScoreRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'home_score' => ['required', 'integer', 'min:0', 'max:9999'],
            'away_score' => ['required', 'integer', 'min:0', 'max:9999'],
            'score_details' => ['nullable', 'array'],
            'expected_home_team_id' => ['required', 'integer'],
            'expected_away_team_id' => ['required', 'integer'],
        ];
    }
}
