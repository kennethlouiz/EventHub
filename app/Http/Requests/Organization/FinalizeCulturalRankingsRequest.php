<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class FinalizeCulturalRankingsRequest extends FormRequest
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
            'podium_entry_ids' => ['present', 'array', 'list', 'max:3'],
            'podium_entry_ids.*' => ['required', 'integer', 'distinct'],
        ];
    }
}
