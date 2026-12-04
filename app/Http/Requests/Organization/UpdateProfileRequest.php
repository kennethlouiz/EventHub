<?php

namespace App\Http\Requests\Organization;

use App\Models\Organization;
use App\Support\AcademicCatalog;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('organization') !== null;
    }

    protected function prepareForValidation(): void
    {
        $organization = $this->user('organization');

        if (! $this->filled('affiliation_type')) {
            if ($this->filled('department')) {
                $this->merge(['affiliation_type' => Organization::AFFILIATION_COLLEGE]);
            } elseif ($organization instanceof Organization) {
                $this->merge([
                    'affiliation_type' => $organization->affiliation_type ?: Organization::AFFILIATION_COLLEGE,
                ]);
            }
        }

        if ($this->input('affiliation_type') === Organization::AFFILIATION_INSTITUTIONAL) {
            $this->merge(['department' => null]);

            return;
        }

        if (! $this->filled('department') && $organization instanceof Organization && filled($organization->department)) {
            $this->merge(['department' => $organization->department]);
        }

        if (is_string($this->input('department'))) {
            $college = app(AcademicCatalog::class)->college($this->input('department'));
            if ($college !== null) {
                $this->merge(['department' => $college['code']]);
            }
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
            'acronym' => ['nullable', 'string', 'max:50'],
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
