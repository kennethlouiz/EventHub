<?php

namespace App\Http\Requests\Admin;

use App\Support\AcademicCatalog;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Validate administrator college identities while keeping existing codes immutable.
 *
 * AcademicCatalog checks normalized names/codes/aliases for identity collisions;
 * renaming an entry must preserve resolution of its historical labels.
 */
class CollegeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('admin') !== null;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'code' => [$this->route('college') ? 'sometimes' : 'required', 'string', 'max:32', 'regex:/^[A-Z][A-Z0-9-]*$/'],
            'name' => ['required', 'string', 'max:191'],
            'is_active' => ['required', 'boolean'],
        ];
    }

    /** @return list<\Closure> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $record = $this->route('college');
            if ($record && $this->has('code') && $this->string('code')->toString() !== $record->code) {
                $validator->errors()->add('code', 'Codes cannot be changed.');
            }

            app(AcademicCatalog::class)->validateIdentity($validator, 'colleges', $this->input('code', $record?->code), $this->input('name'), $record?->id);
        }];
    }
}
