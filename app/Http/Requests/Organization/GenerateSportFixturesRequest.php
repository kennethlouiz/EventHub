<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use Illuminate\Foundation\Http\FormRequest;

class GenerateSportFixturesRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return [
            'replace' => ['sometimes', 'boolean'],
            'division' => ['sometimes', 'nullable', 'string'],
            'fixture_revision' => ['sometimes', 'nullable', 'string', 'size:64'],
            'matchups' => ['sometimes', 'required', 'array', 'list'],
            'matchups.*' => ['required', 'array:home_team_id,away_team_id,round'],
            'matchups.*.home_team_id' => ['present', 'nullable', 'integer', 'min:1'],
            'matchups.*.away_team_id' => ['present', 'nullable', 'integer', 'min:1'],
            'matchups.*.round' => ['sometimes', 'integer', 'min:1'],
        ];
    }
}
