<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateCertificateTemplateRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'certificate_template' => ['nullable', 'image', 'max:25600'],
            'certificate_name_offset_y' => ['required', 'integer', 'min:10', 'max:90'],
            'certificate_name_offset_x' => ['sometimes', 'integer', 'min:10', 'max:90'],
            'certificate_name_font_size' => ['required', 'integer', 'min:16', 'max:96'],
            'certificate_size' => ['sometimes', 'nullable', 'string', 'in:a4_landscape,letter_landscape,widescreen_16_9,a4_portrait'],
            'remove_template' => ['sometimes', 'boolean'],
            'redirect_to' => ['sometimes', 'nullable', 'string', 'max:255'],
        ];
    }
}
