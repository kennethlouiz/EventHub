<?php

namespace App\Http\Requests\Student;

use App\Support\AcademicCatalog;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CompleteProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('student') !== null;
    }

    protected function prepareForValidation(): void
    {
        $catalog = app(AcademicCatalog::class);
        if (is_string($this->input('department'))) {
            $college = $catalog->college($this->input('department'));
            if ($college !== null) {
                $this->merge(['department' => $college['code']]);
            }
        }
        if (is_string($this->input('course'))) {
            $program = $catalog->program($this->input('course'));
            if ($program !== null) {
                $this->merge(['course' => $program['code']]);
            }
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $catalog = app(AcademicCatalog::class);
        $student = $this->user('student');
        $department = is_string($this->input('department')) ? $this->input('department') : null;
        $course = is_string($this->input('course')) ? $this->input('course') : null;
        $currentCollege = $catalog->college($student?->department);
        $currentProgram = $catalog->program($student?->course);
        $sameCollege = $department !== null && $department === ($currentCollege['code'] ?? null);
        $sameProgram = $sameCollege && $course !== null && $course === ($currentProgram['code'] ?? null);
        $program = $catalog->program($course);
        $programs = array_column($catalog->programs($department, true), 'code');
        if ($sameProgram) {
            $programs[] = $currentProgram['code'];
        }

        return [
            'student_number' => ['required', 'string', 'max:50'],
            'department' => ['required', 'string', Rule::in($catalog->selectableCollegeCodes($student?->department))],
            'course' => ['required', 'string', 'max:191', Rule::in($programs)],
            'year_level' => ['required', 'string', Rule::in(array_values(array_unique([...($program['year_levels'] ?? []), ...($sameProgram && $student?->year_level ? [$student->year_level] : [])])))],
            'section' => ['required', 'string', 'max:50', Rule::in(array_values(array_unique([...($program['sections'] ?? []), ...($sameProgram && $student?->section ? [$student->section] : [])])))],
        ];
    }
}
