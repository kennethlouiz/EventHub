<?php

namespace App\Http\Requests\Student;

use App\Support\CourseCatalog;
use App\Support\Departments;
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
        $deptCode = Departments::resolveCode($this->input('department'));
        $course = $this->input('course');
        $courseCode = CourseCatalog::resolveCode($course);
        $isArchitecture = $deptCode === 'CEA' && ($courseCode === 'BSArch' || (is_string($course) && str_contains(strtolower($course), 'architecture')));

        $allowedYearLevels = $isArchitecture
            ? self::YEAR_LEVELS
            : array_values(array_diff(self::YEAR_LEVELS, ['5th']));

        return [
            'student_number' => ['required', 'string', 'max:50'],
            'department' => ['required', 'string', Rule::in(self::DEPARTMENTS)],
            'course' => ['required', 'string', 'max:100', Rule::in(CourseCatalog::acceptedForDepartment($this->input('department')))],
            'year_level' => ['required', 'string', Rule::in($allowedYearLevels)],
            'section' => ['required', 'string', 'max:50'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'year_level.in' => '5th year is only available for Architecture students in CEA.',
        ];
    }
}
