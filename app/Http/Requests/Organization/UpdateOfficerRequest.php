<?php

namespace App\Http\Requests\Organization;

use App\Support\OfficerDuties;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateOfficerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('organization') !== null;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'position' => ['required', 'string', 'max:255'],
            'duties' => ['nullable', 'array'],
            'duties.*' => ['string', Rule::in(OfficerDuties::ALL)],
        ];
    }
}
