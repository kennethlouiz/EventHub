<?php

namespace App\Http\Requests\Admin;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePlatformSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('admin') !== null;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'site_name' => ['required', 'string', 'max:255'],
            'support_email' => ['required', 'email', 'max:255'],
            'academic_year' => ['required', 'string', 'max:20'],
            'semester' => ['required', Rule::in(['1st', '2nd', 'summer'])],
            'public_registration_enabled' => ['required', 'boolean'],
            'event_auto_approval_enabled' => ['required', 'boolean'],
            'max_registration_days' => ['required', 'integer', 'min:1', 'max:365'],
            'facebook_page_url' => ['nullable', 'url', 'max:255'],
            'timezone' => ['required', 'string', 'max:64'],
        ];
    }
}
