<?php

namespace App\Http\Requests\Organization;

use App\Models\Organization;
use App\Support\AcademicCatalog;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CompleteProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('organization') !== null;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('department'))) {
            $college = app(AcademicCatalog::class)->college($this->input('department'));
            if ($college !== null) {
                $this->merge(['department' => $college['code']]);
            }
        }

        if (! $this->filled('affiliation_type') && $this->filled('department')) {
            $this->merge(['affiliation_type' => Organization::AFFILIATION_COLLEGE]);
        }

        if (
            $this->input('affiliation_type') === Organization::AFFILIATION_INSTITUTIONAL
            && ! $this->filled('department')
        ) {
            $this->merge(['department' => null]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $isInstitutional = $this->input('affiliation_type') === Organization::AFFILIATION_INSTITUTIONAL;

        return [
            'name' => ['required', 'string', 'max:255'],
            'acronym' => ['required', 'string', 'max:50'],
            'affiliation_type' => ['required', Rule::in(Organization::AFFILIATION_TYPES)],
            'department' => [
                Rule::requiredIf(! $isInstitutional),
                'nullable',
                'string',
                Rule::in(app(AcademicCatalog::class)->selectableCollegeCodes($this->user('organization')?->department)),
                Rule::prohibitedIf($isInstitutional),
            ],
            'description' => ['nullable', 'string', 'max:2000'],
            'office_location' => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'department.prohibited' => 'Institutional organizations are not affiliated with a college.',
        ];
    }
}
