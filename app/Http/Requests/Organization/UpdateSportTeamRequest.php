<?php

namespace App\Http\Requests\Organization;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateSportTeamRequest extends FormRequest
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
            'name' => ['required', 'string', 'max:255'],
            'department' => ['nullable', 'string', 'max:255'],
            'seed' => ['nullable', 'integer', 'min:1', 'max:256'],
            'member_ids' => ['nullable', 'array'],
            'member_ids.*' => ['integer', 'exists:students,id'],
        ];
    }
}
