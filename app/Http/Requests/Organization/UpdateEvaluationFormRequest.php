<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Concerns\ValidatesFormSections;
use App\Models\EvaluationForm;
use App\Models\EvaluationQuestion;
use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Validate evaluation question/section structure before synchronized persistence.
 *
 * Evaluation rating/text rules differ from registration option answers; form
 * activation and student eligibility are controlled in separate workflows.
 */
class UpdateEvaluationFormRequest extends FormRequest
{
    use AuthorizesOrganizationTools, ValidatesFormSections;

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $event = $this->route('event');
        $formId = $event instanceof Event
            ? $event->evaluationForm()->value('id')
            : EvaluationForm::where('event_id', $event)->value('id');

        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'is_active' => ['required', 'boolean'],
            'allows_evaluation_without_attendance' => ['sometimes', 'boolean'],
            'questions' => ['present', 'array', 'max:50'],
            'questions.*.id' => ['nullable', 'integer'],
            'questions.*.question_text' => ['required', 'string', 'max:1000'],
            'questions.*.type' => ['required', 'string', Rule::in(EvaluationQuestion::TYPES)],
            'questions.*.options' => ['nullable', 'array'],
            'questions.*.options.*' => ['string', 'max:255'],
            'questions.*.is_required' => ['required', 'boolean'],
            'questions.*.order' => ['nullable', 'integer', 'min:0'],
            ...$this->formSectionRules('evaluation_questions', 'evaluation_form_sections', 'evaluation_form_id', $formId),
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

                if ($type !== EvaluationQuestion::TYPE_MULTIPLE_CHOICE) {
                    continue;
                }

                $options = collect($question['options'] ?? [])
                    ->map(fn ($option) => is_string($option) ? trim($option) : '')
                    ->filter(fn (string $option) => $option !== '')
                    ->values();

                if ($options->count() < 2) {
                    $validator->errors()->add(
                        "questions.{$index}.options",
                        'Multiple choice questions require at least 2 options.',
                    );
                }
            }
        });
    }
}
