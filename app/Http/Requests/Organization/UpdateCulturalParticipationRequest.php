<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\CulturalEntry;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCulturalParticipationRequest extends FormRequest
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
            'participation_status' => ['required', Rule::in([CulturalEntry::PARTICIPATION_PENDING, CulturalEntry::PARTICIPATED, CulturalEntry::DID_NOT_PARTICIPATE])],
        ];
    }
}
