<?php

namespace App\Http\Requests\Student;

use App\Support\CourseCatalog;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CompleteProfileRequest extends FormRequest
{
    /**
     * The selectable academic departments.
     *
     * @var list<string>
     */
    public const DEPARTMENTS = [
        'College of Engineering and Architecture (CEA)',
        'College of Computer Studies (CCS)',
        'College of Health Sciences (CHS)',
        'College of Tourism, Hospitality and Business Managament (CTHBM)',
        'College of Technological and Developmental Education (CTDE)',
        'College of Arts and Sciences (CAS)',
        'Buhi Campus',
    ];

    /**
     * The selectable year levels.
     *
     * @var list<string>
     */
    public const YEAR_LEVELS = ['1st', '2nd', '3rd', '4th', '5th'];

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
            'name' => ['required', 'string', 'max:255'],
            'student_number' => ['required', 'string', 'max:50'],
            'department' => ['required', 'string', Rule::in(self::DEPARTMENTS)],
            'course' => ['required', 'string', 'max:100', Rule::in(CourseCatalog::acceptedForDepartment($this->input('department')))],
            'year_level' => ['required', 'string', Rule::in(self::YEAR_LEVELS)],
            'section' => ['required', 'string', 'max:50'],
        ];
    }
}
