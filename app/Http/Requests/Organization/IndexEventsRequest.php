<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class IndexEventsRequest extends FormRequest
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
            'tab' => ['nullable', 'in:active,archived'],
            'search' => ['nullable', 'string', 'max:100'],
            'recent_page' => ['nullable', 'integer', 'min:1'],
            'cancelled_page' => ['nullable', 'integer', 'min:1'],
            'completed_page' => ['nullable', 'integer', 'min:1'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
