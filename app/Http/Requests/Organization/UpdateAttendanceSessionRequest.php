<?php

namespace App\Http\Requests\Organization;

use Illuminate\Foundation\Http\FormRequest;

class UpdateAttendanceSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $endTimeRules = ['nullable', 'date_format:H:i'];

        if ($this->filled('start_time')) {
            $endTimeRules[] = 'after:start_time';
        }

        return [
            'name' => ['required', 'string', 'max:100'],
            'start_time' => ['nullable', 'date_format:H:i'],
            'end_time' => $endTimeRules,
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:999'],
        ];
    }
}
