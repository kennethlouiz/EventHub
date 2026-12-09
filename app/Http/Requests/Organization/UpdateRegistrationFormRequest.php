<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Concerns\ValidatesFormSections;
use App\Models\Event;
use App\Models\RegistrationQuestion;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Validate the complete registration form definition and section references.
 *
 * Checks option/Other support and draft structure before SyncFormQuestions
 * reconciles persistent identities inside the controller's transaction.
 */
class UpdateRegistrationFormRequest extends FormRequest
{
    use AuthorizesOrganizationTools, ValidatesFormSections;

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $event = $this->route('event');
        $eventId = $event instanceof Event ? $event->id : (int) $event;

        return [
            'questions' => ['present', 'array', 'max:50'],
            'questions.*.id' => ['nullable', 'integer'],
            'questions.*.question_text' => ['required', 'string', 'max:1000'],
            'questions.*.type' => ['required', 'string', Rule::in(RegistrationQuestion::TYPES)],
            'questions.*.options' => ['nullable', 'array'],
            'questions.*.options.*' => ['string', 'max:255'],
            'questions.*.is_required' => ['required', 'boolean'],
            'questions.*.allows_other' => ['sometimes', 'boolean'],
            'questions.*.order' => ['nullable', 'integer', 'min:0'],
            ...$this->formSectionRules('registration_questions', 'registration_form_sections', 'event_id', $eventId),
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

                if (($question['allows_other'] ?? false) && ! in_array($type, ['multiple_choice', 'checkbox'], true)) {
                    $validator->errors()->add("questions.{$index}.allows_other", 'Other is only available for multiple choice and checkbox questions.');
                }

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
