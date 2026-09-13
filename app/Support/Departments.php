<?php

namespace App\Support;

class Departments
{
    /**
     * @var list<string>
     */
    public const CODES = ['CEA', 'CHS', 'CCS', 'CTHBM', 'CTDE', 'CAS', 'BUHI'];

    /**
     * @var array<string, string>
     */
    public const LABELS = [
        'CEA' => 'College of Engineering and Architecture',
        'CHS' => 'College of Health Sciences',
        'CCS' => 'College of Computer Studies',
        'CTHBM' => 'College of Tourism, Hospitality and Business Management',
        'CTDE' => 'College of Technological and Developmental Education',
        'CAS' => 'College of Arts and Sciences',
        'BUHI' => 'Buhi Campus',
    ];

    /**
     * Student profile labels mapped to department codes.
     *
     * @var array<string, string>
     */
    private const STUDENT_LABEL_TO_CODE = [
        'College of Engineering and Architecture (CEA)' => 'CEA',
        'College of Computer Studies (CCS)' => 'CCS',
        'College of Health Sciences (CHS)' => 'CHS',
        'College of Tourism, Hospitality and Business Management (CTHBM)' => 'CTHBM',
        'College of Tourism, Hospitality and Business Managament (CTHBM)' => 'CTHBM',
        'College of Technological and Developmental Education (CTDE)' => 'CTDE',
        'College of Teacher Development and Education (CTDE)' => 'CTDE',
        'College of Arts and Sciences (CAS)' => 'CAS',
        'Buhi Campus' => 'BUHI',
    ];

    /**
     * Resolve a stored department value to a canonical code.
     */
    public static function resolveCode(?string $value): ?string
    {
        if ($value === null || trim($value) === '') {
            return null;
        }

        $trimmed = trim($value);
        $upper = strtoupper($trimmed);

        if (in_array($upper, self::CODES, true)) {
            return $upper;
        }

        if (isset(self::STUDENT_LABEL_TO_CODE[$trimmed])) {
            return self::STUDENT_LABEL_TO_CODE[$trimmed];
        }

        if (preg_match('/\(([^)]+)\)\s*$/', $trimmed, $matches) === 1) {
            $code = strtoupper(trim($matches[1]));

            if (in_array($code, self::CODES, true)) {
                return $code;
            }
        }

        foreach (self::LABELS as $code => $label) {
            if ($trimmed === $label) {
                return $code;
            }
        }

        return null;
    }

    /**
     * @param  list<string>  $codes
     * @return list<string>
     */
    public static function labelsFor(array $codes): array
    {
        return array_values(array_map(
            fn (string $code) => self::label($code),
            $codes,
        ));
    }

    /**
     * Get human-readable label for a department code.
     */
    public static function label(string $code): string
    {
        return self::LABELS[$code] ?? $code;
    }

    /**
     * @return list<array{code: string, label: string, programs: list<array{code: string, name: string}>}>
     */
    public static function options(): array
    {
        return array_map(
            fn (string $code) => [
                'code' => $code,
                'label' => self::LABELS[$code],
                'programs' => CourseCatalog::programsForDepartmentCode($code),
            ],
            self::CODES,
        );
    }

    /**
     * Build a student-facing restriction message for the given department and program codes.
     *
     * @param  list<string>  $codes
     * @param  list<string>  $programCodes
     */
    public static function restrictionMessage(array $codes, array $programCodes = []): string
    {
        $labels = self::labelsFor($codes);

        if (! empty($programCodes)) {
            $programNames = array_map(
                fn (string $p) => CourseCatalog::nameForCode($p) ?? $p,
                $programCodes,
            );

            if (count($labels) === 1) {
                return 'This event is limited to '.$labels[0].' students in: '.implode(', ', $programNames).'.';
            }

            return 'This event is limited to: '.implode(', ', $programNames).' students in '.implode(', ', $labels).'.';
        }

        if (count($labels) === 1) {
            return 'This event is limited to '.$labels[0].' students.';
        }

        return 'This event is limited to students from: '.implode(', ', $labels).'.';
    }
}
