<?php

namespace App\Support;

use App\Models\RegistrationQuestion;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Validation\ValidationException;

class SyncFormQuestions
{
    /**
     * Synchronize form structure while retaining question/section identities.
     *
     * Removing a section moves its questions to the prior retained section (or
     * unsectioned group). Submitted omissions delete other questions; normalized
     * order places unsectioned questions first. Rejects more than 50 kept IDs.
     *
     * The caller wraps this operation and form metadata updates in one transaction.
     *
     * @param  array{questions: array<int, array<string, mixed>>, sections?: array<int, array<string, mixed>>}  $data
     */
    public function sync(HasMany $questions, HasMany $sections, array $data): void
    {
        $existingQuestions = (clone $questions)->lockForUpdate()->get()->keyBy('id');
        $existingSections = (clone $sections)->lockForUpdate()->get()->keyBy('id');
        $sectionIdsByKey = [];
        $preservedQuestionIds = [];

        if (array_key_exists('sections', $data)) {
            $keptSectionIds = [];
            foreach (array_values($data['sections']) as $order => $sectionData) {
                $attributes = [
                    'title' => $sectionData['title'],
                    'description' => $sectionData['description'] ?? null,
                    'order' => $order,
                ];
                $section = $existingSections->get($sectionData['id'] ?? null);
                if ($section !== null) {
                    $section->update($attributes);
                } else {
                    $section = $sections->create($attributes);
                }

                $sectionIdsByKey[$sectionData['key']] = $section->id;
                $keptSectionIds[] = $section->id;
            }

            $previousSectionId = null;
            $appendOrder = ((int) $existingQuestions->max('order')) + 1;
            foreach ($existingSections as $section) {
                if (in_array($section->id, $keptSectionIds, true)) {
                    $previousSectionId = $section->id;

                    continue;
                }

                foreach ($existingQuestions->where('section_id', $section->id) as $question) {
                    $question->update(['section_id' => $previousSectionId, 'order' => $appendOrder++]);
                    $preservedQuestionIds[] = $question->id;
                }
            }

            (clone $sections)->whereNotIn('id', $keptSectionIds)->delete();
        }

        $keptQuestionIds = $preservedQuestionIds;
        foreach (array_values($data['questions']) as $order => $questionData) {
            $question = $existingQuestions->get($questionData['id'] ?? null);
            $hasOptions = in_array($questionData['type'], ['multiple_choice', 'dropdown', 'checkbox'], true);
            $attributes = [
                'question_text' => $questionData['question_text'],
                'type' => $questionData['type'],
                'options' => $hasOptions
                    ? collect($questionData['options'] ?? [])->map(fn (string $option): string => trim($option))->filter(fn (string $option): bool => $option !== '')->values()->all()
                    : null,
                'is_required' => (bool) $questionData['is_required'],
                'order' => $order,
                'section_id' => array_key_exists('section_key', $questionData)
                    ? ($sectionIdsByKey[$questionData['section_key']] ?? null)
                    : $question?->section_id,
            ];

            if ($questions->getRelated() instanceof RegistrationQuestion) {
                $attributes['allows_other'] = in_array($questionData['type'], ['multiple_choice', 'checkbox'], true)
                    && (bool) ($questionData['allows_other'] ?? $question?->allows_other ?? false);
            }

            if ($question !== null) {
                $question->update($attributes);
            } else {
                $question = $questions->create($attributes);
            }
            $keptQuestionIds[] = $question->id;
        }

        if (count(array_unique($keptQuestionIds)) > 50) {
            throw ValidationException::withMessages(['questions' => 'A form may contain at most 50 questions.']);
        }

        (clone $questions)->whereNotIn('id', $keptQuestionIds)->delete();

        $allQuestions = (clone $questions)->orderBy('order')->orderBy('id')->get();
        $sectionOrder = [null, ...(clone $sections)->pluck('id')->all()];
        $order = 0;
        foreach ($sectionOrder as $sectionId) {
            foreach ($allQuestions->filter(fn ($question): bool => $question->section_id === $sectionId) as $question) {
                $question->update(['order' => $order++]);
            }
        }
    }
}
