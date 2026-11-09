<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\RegistrationQuestion;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateRegistrationFormRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'questions' => ['present', 'array', 'max:50'],
            'questions.*.id' => ['nullable', 'integer'],
            'questions.*.question_text' => ['required', 'string', 'max:1000'],
            'questions.*.type' => ['required', 'string', Rule::in(RegistrationQuestion::TYPES)],
            'questions.*.options' => ['nullable', 'array'],
            'questions.*.options.*' => ['string', 'max:255'],
            'questions.*.is_required' => ['required', 'boolean'],
            'questions.*.order' => ['nullable', 'integer', 'min:0'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $questions = $this->input('questions', []);

            if (! is_array($questions)) {
                return;
            }

            foreach ($questions as $index => $question) {
                if (! is_array($question)) {
                    continue;
                }

                $type = $question['type'] ?? null;

                if (! in_array($type, [
                    RegistrationQuestion::TYPE_MULTIPLE_CHOICE,
                    RegistrationQuestion::TYPE_DROPDOWN,
                    RegistrationQuestion::TYPE_CHECKBOX,
                ], true)) {
                    continue;
                }

                $options = collect($question['options'] ?? [])
                    ->map(fn ($option) => is_string($option) ? trim($option) : '')
                    ->filter(fn (string $option) => $option !== '')
                    ->values();

                if ($options->count() < 2) {
                    $typeName = match ($type) {
                        RegistrationQuestion::TYPE_DROPDOWN => 'Dropdown',
                        RegistrationQuestion::TYPE_CHECKBOX => 'Checkbox',
                        default => 'Multiple choice',
                    };

                    $validator->errors()->add(
                        "questions.{$index}.options",
                        "{$typeName} questions require at least 2 options.",
                    );
                }
            }
        });
    }
}
