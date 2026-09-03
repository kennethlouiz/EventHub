<?php

namespace App\Http\Requests\Organization;

use App\Support\Departments;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CompleteProfileRequest extends FormRequest
{
    /**
     * The selectable departments.
     *
     * @var list<string>
     */
    public const DEPARTMENTS = Departments::CODES;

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
            'name' => ['required', 'string', 'max:255'],
            'acronym' => ['required', 'string', 'max:50'],
            'department' => ['required', 'string', Rule::in(self::DEPARTMENTS)],
            'description' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
