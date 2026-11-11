<?php

namespace App\Concerns;

use Illuminate\Validation\Rule;

trait ValidatesFormSections
{
    /** @return array<string, array<mixed>> */
    protected function formSectionRules(string $questionTable, string $sectionTable, string $parentColumn, ?int $parentId): array
    {
        $sections = $this->input('sections', []);
        $keys = is_array($sections) ? collect($sections)->pluck('key')->filter()->all() : [];

        return [
            'sections' => ['sometimes', 'array', 'max:50'],
            'sections.*.id' => ['nullable', 'integer', 'distinct', Rule::exists($sectionTable, 'id')->where($parentColumn, $parentId)],
            'sections.*.key' => ['required', 'string', 'max:100', 'distinct'],
            'sections.*.title' => ['required', 'string', 'max:255'],
            'sections.*.description' => ['nullable', 'string', 'max:5000'],
            'sections.*.order' => ['sometimes', 'integer', 'min:0'],
            'questions.*.id' => ['nullable', 'integer', 'distinct', Rule::exists($questionTable, 'id')->where($parentColumn, $parentId)],
            'questions.*.section_key' => $this->has('sections')
                ? ['present', 'nullable', 'string', Rule::in($keys)]
                : ['prohibited'],
        ];
    }
}
