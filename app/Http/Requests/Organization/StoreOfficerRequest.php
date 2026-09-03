<?php

namespace App\Http\Requests\Organization;

use App\Support\OfficerDuties;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreOfficerRequest extends FormRequest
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
        $organization = $this->user('organization');

        return [
            'student_id' => [
                'required',
                'integer',
                'exists:students,id',
                Rule::unique('organization_officers', 'student_id')
                    ->where(fn ($query) => $query->where('organization_id', $organization->id)),
            ],
            'position' => ['required', 'string', 'max:255'],
            'duties' => ['nullable', 'array'],
            'duties.*' => ['string', Rule::in(OfficerDuties::ALL)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'student_id.unique' => 'This student is already an officer of your organization.',
        ];
    }
}
