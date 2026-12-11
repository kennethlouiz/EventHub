<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Support\CertificateFonts;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PreviewCertificateRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'certificate_size' => ['required', Rule::in(['a4_landscape', 'letter_landscape', 'widescreen_16_9', 'a4_portrait'])],
            'certificate_name_font_size' => ['required', 'integer', 'min:16', 'max:96'],
            'certificate_name_font_family' => ['required', Rule::in(array_keys(CertificateFonts::FAMILIES))],
            'certificate_body_font_family' => ['required', Rule::in(array_keys(CertificateFonts::FAMILIES))],
        ];
    }
}
