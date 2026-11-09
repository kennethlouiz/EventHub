<?php

namespace App\Http\Requests\Student;

use App\Models\Event;
use App\Models\RegistrationQuestion;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreRegistrationRequest extends FormRequest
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
            'answers' => ['nullable', 'array'],
            'answers.*' => ['nullable'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var Event $event */
            $event = $this->route('event');
            $questions = $event->registrationQuestions()->get()->keyBy('id');
            $answers = collect($this->input('answers', []));

            foreach ($questions as $question) {
                $raw = $answers->get((string) $question->id, $answers->get($question->id));

                if ($question->type === RegistrationQuestion::TYPE_CHECKBOX) {
                    $selected = [];
                    if (is_array($raw)) {
                        $selected = collect($raw)
                            ->filter(fn ($v) => is_string($v) && trim($v) !== '')
                            ->map(fn ($v) => trim((string) $v))
                            ->values()
                            ->all();
                    } elseif (is_string($raw) && trim($raw) !== '') {
                        $selected = [trim($raw)];
                    }

                    if ($question->is_required && count($selected) === 0) {
                        $validator->errors()->add(
                            "answers.{$question->id}",
                            'Please select at least one option.',
                        );

                        continue;
                    }

                    if (count($selected) > 0) {
                        $validOptions = collect($question->options ?? []);
                        $hasInvalid = false;
                        foreach ($selected as $choice) {
                            if (! $validOptions->contains($choice)) {
                                $hasInvalid = true;
                                break;
                            }
                        }

                        if ($hasInvalid) {
                            $validator->errors()->add(
                                "answers.{$question->id}",
                                'Please select valid option(s).',
                            );
                        }
                    }

                    continue;
                }

                $value = is_string($raw) ? trim($raw) : '';

                if ($question->is_required && $value === '') {
                    $validator->errors()->add(
                        "answers.{$question->id}",
                        'This question is required.',
                    );

                    continue;
                }

                if ($value === '') {
                    continue;
                }

                if (in_array($question->type, [
                    RegistrationQuestion::TYPE_MULTIPLE_CHOICE,
                    RegistrationQuestion::TYPE_DROPDOWN,
                ], true)) {
                    $options = collect($question->options ?? []);

                    if (! $options->contains($value)) {
                        $validator->errors()->add(
                            "answers.{$question->id}",
                            'Please select a valid option.',
                        );
                    }
                }
            }

            foreach ($answers->keys() as $key) {
                if (! $questions->has((int) $key)) {
                    $validator->errors()->add(
                        "answers.{$key}",
                        'This question does not belong to this event.',
                    );
                }
            }
        });
    }

    /**
     * @return array<int, string>
     */
    public function normalizedAnswers(): array
    {
        /** @var Event $event */
        $event = $this->route('event');
        $questions = $event->registrationQuestions()->get()->keyBy('id');
        $rawAnswers = collect($this->input('answers', []));
        $normalized = [];

        foreach ($questions as $question) {
            $raw = $rawAnswers->get((string) $question->id, $rawAnswers->get($question->id));

            if ($question->type === RegistrationQuestion::TYPE_CHECKBOX) {
                $selected = [];
                if (is_array($raw)) {
                    $selected = collect($raw)
                        ->filter(fn ($v) => is_string($v) && trim($v) !== '')
                        ->map(fn ($v) => trim((string) $v))
                        ->values()
                        ->all();
                } elseif (is_string($raw) && trim($raw) !== '') {
                    $selected = [trim($raw)];
                }

                if (count($selected) > 0) {
                    $normalized[$question->id] = implode(', ', $selected);
                }

                continue;
            }

            $value = is_string($raw) ? trim($raw) : '';

            if ($value === '') {
                continue;
            }

            $normalized[$question->id] = $value;
        }

        return $normalized;
    }
}
