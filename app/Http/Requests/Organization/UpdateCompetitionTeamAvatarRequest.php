<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Support\CompetitionTeamAvatar;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCompetitionTeamAvatarRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'avatar' => [
                'nullable',
                Rule::requiredIf(! $this->boolean('remove_avatar')),
                Rule::prohibitedIf($this->boolean('remove_avatar')),
                ...CompetitionTeamAvatar::rules(),
            ],
            'remove_avatar' => ['sometimes', 'boolean'],
        ];
    }
}
