<?php

namespace App\Http\Requests\Student;

use App\Models\EvaluationQuestion;
use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Validate submitted answers against this event's evaluation question schema.
 *
 * Question IDs, required answers and rating limits are validated here; the
 * controller separately checks registration, attendance policy and uniqueness.
 */
class StoreEvaluationResponseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('student') !== null;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'answers' => ['required', 'array'],
            'answers.*' => ['nullable'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var Event $event */
            $event = $this->route('event');
            $event->loadMissing('evaluationForm.questions');
            $form = $event->evaluationForm;

            if ($form === null) {
                $validator->errors()->add('answers', 'No evaluation form is available for this event.');

                return;
            }

            $answers = $this->input('answers', []);

            if (! is_array($answers)) {
                return;
            }

            foreach ($form->questions as $question) {
                $key = (string) $question->id;
                $value = $answers[$key] ?? $answers[$question->id] ?? null;
                $isEmpty = $value === null || $value === '';

                if ($question->is_required && $isEmpty) {
                    $validator->errors()->add(
                        "answers.{$question->id}",
                        'This question is required.',
                    );

                    continue;
                }

                if ($isEmpty) {
                    continue;
                }

                if ($question->type === EvaluationQuestion::TYPE_RATING) {
                    if (! is_numeric($value) || (int) $value < 1 || (int) $value > 5) {
                        $validator->errors()->add(
                            "answers.{$question->id}",
                            'Rating must be between 1 and 5.',
                        );
                    }
                }

                if ($question->type === EvaluationQuestion::TYPE_MULTIPLE_CHOICE) {
                    $options = $question->options ?? [];

                    if (! is_string($value) || ! in_array($value, $options, true)) {
                        $validator->errors()->add(
                            "answers.{$question->id}",
                            'Please select a valid option.',
                        );
                    }
                }

                if ($question->type === EvaluationQuestion::TYPE_TEXT && (! is_string($value) || mb_strlen($value) > 5000)) {
                    $validator->errors()->add(
                        "answers.{$question->id}",
                        'Answer must be text up to 5000 characters.',
                    );
                }
            }
        });
    }
}
