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
        'CTHBM' => 'College of Tourism, Hospitality, and Business Management',
        'CTDE' => 'College of Teacher Development and Education',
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
        'College of Tourism, Hospitality and Business Managament (CTHBM)' => 'CTHBM',
        'College of Technological and Developmental Education (CTDE)' => 'CTDE',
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
            fn (string $code) => self::LABELS[$code] ?? $code,
            $codes,
        ));
    }

    /**
     * @return list<array{code: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            fn (string $code) => ['code' => $code, 'label' => self::LABELS[$code]],
            self::CODES,
        );
    }

    /**
     * Build a student-facing restriction message for the given department codes.
     *
     * @param  list<string>  $codes
     */
    public static function restrictionMessage(array $codes): string
    {
        $labels = self::labelsFor($codes);

        if (count($labels) === 1) {
            return 'This event is limited to '.$labels[0].' students.';
        }

        return 'This event is limited to students from: '.implode(', ', $labels).'.';
    }
}
