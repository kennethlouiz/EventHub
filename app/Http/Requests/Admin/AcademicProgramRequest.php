<?php

namespace App\Http\Requests\Admin;

use App\Support\AcademicCatalog;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Validate program identity, shared offerings and supported year/section choices.
 *
 * Existing codes are immutable; offering IDs must exist and at least one is
 * required. Alias-aware identity checks run after structural validation.
 */
class AcademicProgramRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('admin') !== null;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'code' => [$this->route('program') ? 'sometimes' : 'required', 'string', 'max:32', 'regex:/^[A-Za-z][A-Za-z0-9-]*$/'],
            'name' => ['required', 'string', 'max:191'],
            'is_active' => ['required', 'boolean'],
            'college_ids' => ['present', 'array', 'min:1'],
            'college_ids.*' => ['integer', 'distinct', Rule::exists('colleges', 'id')],
            'year_levels' => ['required', 'array', 'min:1', 'max:10'],
            'year_levels.*' => ['required', 'string', 'distinct', Rule::in(['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'])],
            'sections' => ['required', 'array', 'min:1', 'max:50'],
            'sections.*' => ['required', 'string', 'max:50', 'distinct:ignore_case'],
        ];
    }

    /** @return list<\Closure> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $record = $this->route('program');
            if ($record && $this->has('code') && $this->string('code')->toString() !== $record->code) {
                $validator->errors()->add('code', 'Codes cannot be changed.');
            }

            app(AcademicCatalog::class)->validateIdentity($validator, 'programs', $this->input('code', $record?->code), $this->input('name'), $record?->id);
        }];
    }
}
