<?php

namespace App\Http\Requests\Student;

use App\Models\Event;
use App\Models\RegistrationQuestion;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Validate answers against this event's current registration question definitions.
 *
 * Option questions accept legacy scalar/list answers and structured selections
 * with separate Other text. Unknown question IDs/options are rejected rather
 * than trusting client-provided form definitions.
 */
class StoreRegistrationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('student') !== null;
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        return ['answers' => ['nullable', 'array'], 'answers.*' => ['nullable']];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var Event $event */
            $event = $this->route('event');
            $questions = $event->registrationQuestions()->get()->keyBy('id');
            $answers = $this->input('answers', []) ?? [];
            if (! is_array($answers)) {
                return;
            }

            foreach ($questions as $question) {
                $raw = $answers[$question->id] ?? null;
                $key = "answers.{$question->id}";
                if (! $question->hasOptions()) {
                    if ($raw !== null && ! is_string($raw)) {
                        $validator->errors()->add($key, 'Please enter a text answer.');
                    } elseif ($question->is_required && trim($raw ?? '') === '') {
                        $validator->errors()->add($key, 'This question is required.');
                    }

                    continue;
                }

                $structured = is_array($raw) && ! array_is_list($raw);
                if ($structured && (! $question->supportsOther()
                    || array_diff(array_keys($raw), ['selected_options', 'other_selected', 'other_text']) !== []
                    || ! is_array($raw['selected_options'] ?? null)
                    || ! array_is_list($raw['selected_options'])
                    || ! is_bool($raw['other_selected'] ?? null)
                    || (isset($raw['other_text']) && ! is_string($raw['other_text'])))) {
                    $validator->errors()->add($key, 'Please select a valid answer.');

                    continue;
                }

                $selected = $structured ? $raw['selected_options'] : (is_array($raw) ? $raw : (is_string($raw) && trim($raw) !== '' ? [$raw] : []));
                $otherSelected = $structured && $raw['other_selected'];
                $otherText = $structured ? trim($raw['other_text'] ?? '') : '';
                $hasInvalid = $raw !== null && ! is_string($raw) && ! is_array($raw);
                foreach ($selected as $choice) {
                    if (! is_string($choice) || ! in_array(trim($choice), $question->options ?? [], true)) {
                        $hasInvalid = true;
                    }
                }
                $normalizedSelected = array_map(fn (mixed $choice): mixed => is_string($choice) ? trim($choice) : $choice, $selected);
                if ($hasInvalid || count($selected) !== count(array_unique($normalizedSelected, SORT_REGULAR))) {
                    $validator->errors()->add($key, 'Please select valid option(s).');
                }
                if ($otherSelected && (! $question->allows_other || ! $question->supportsOther())) {
                    $validator->errors()->add($key, 'Other is not enabled for this question.');
                } elseif ($otherSelected && ($otherText === '' || mb_strlen($otherText) > 1000)) {
                    $validator->errors()->add($key, 'Please specify Other using 1 to 1,000 characters.');
                }
                if ($question->type !== RegistrationQuestion::TYPE_CHECKBOX && count($selected) + (int) $otherSelected > 1) {
                    $validator->errors()->add($key, 'Please select only one answer.');
                }
                if ($question->is_required && count($selected) === 0 && ! $otherSelected) {
                    $validator->errors()->add($key, 'This question is required.');
                }
            }

            foreach (array_keys($answers) as $key) {
                if (! ctype_digit((string) $key) || ! $questions->has((int) $key)) {
                    $validator->errors()->add("answers.{$key}", 'This question does not belong to this event.');
                }
            }
        });
    }

    /**
     * Convert validated legacy/structured answers to persisted answer attributes.
     *
     * Empty answers are omitted. Other text remains separately available while
     * answer_text also includes its display representation for existing exports.
     *
     * @return array<int, array{answer_text: string, selected_options: list<string>|null, other_text: string|null}> Question-ID keyed attributes.
     */
    public function normalizedAnswers(): array
    {
        /** @var Event $event */
        $event = $this->route('event');
        $rawAnswers = $this->validated('answers', []) ?? [];
        $normalized = [];

        foreach ($event->registrationQuestions()->get() as $question) {
            $raw = $rawAnswers[$question->id] ?? null;
            $selected = null;
            $otherText = null;
            if ($question->hasOptions()) {
                $structured = is_array($raw) && ! array_is_list($raw);
                $selected = $structured ? $raw['selected_options'] : (is_array($raw) ? $raw : (is_string($raw) && trim($raw) !== '' ? [$raw] : []));
                $selected = array_values(array_map(trim(...), $selected));
                $otherText = $structured && $raw['other_selected'] ? trim($raw['other_text']) : null;
                $parts = $selected;
                if ($otherText !== null) {
                    $parts[] = 'Other: '.$otherText;
                }
                $text = implode(', ', $parts);
            } else {
                $text = is_string($raw) ? trim($raw) : '';
            }
            if ($text !== '') {
                $normalized[$question->id] = ['answer_text' => $text, 'selected_options' => $selected, 'other_text' => $otherText];
            }
        }

        return $normalized;
    }
}
