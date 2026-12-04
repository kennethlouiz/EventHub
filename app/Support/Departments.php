<?php

namespace App\Support;

use App\Models\Event;

class Departments
{
    /** @return list<string> */
    public static function codes(bool $activeOnly = false): array
    {
        return array_column(app(AcademicCatalog::class)->colleges($activeOnly), 'code');
    }

    /** @return array<string, string> */
    public static function labels(): array
    {
        return array_column(app(AcademicCatalog::class)->colleges(), 'name', 'code');
    }

    public static function resolveCode(?string $value): ?string
    {
        return app(AcademicCatalog::class)->college($value)['code'] ?? null;
    }

    /** @return list<string> */
    public static function storedValues(string $value): array
    {
        $code = self::resolveCode($value);

        return $code === null ? [$value] : app(AcademicCatalog::class)->collegeValues($code);
    }

    /** @param list<string> $codes
     * @return list<string>
     */
    public static function labelsFor(array $codes): array
    {
        return array_map(fn (string $code): string => self::label($code), $codes);
    }

    public static function label(string $code): string
    {
        return app(AcademicCatalog::class)->college($code)['name'] ?? $code;
    }

    /** @return list<array{code: string, label: string, programs: list<array{code: string, name: string}>}> */
    public static function options(bool $activeOnly = false): array
    {
        return array_map(fn (array $college): array => [
            'code' => $college['code'],
            'label' => $college['name'],
            'programs' => CourseCatalog::programsForDepartmentCode($college['code'], $activeOnly),
        ], app(AcademicCatalog::class)->colleges($activeOnly));
    }

    /** @return list<array{code: string, label: string, programs: list<array{code: string, name: string}>}> */
    public static function optionsForEvent(?Event $event = null): array
    {
        $savedColleges = [...($event?->allowed_departments ?? []), ...($event?->fee_exempted_departments ?? [])];
        $savedPrograms = [...($event?->allowed_programs ?? []), ...($event?->fee_exempted_programs ?? [])];
        $activeCodes = self::codes(true);
        $activePrograms = CourseCatalog::programsByDepartmentCode(true);

        return array_values(array_map(function (array $option) use ($activePrograms, $savedPrograms): array {
            $allowed = [...array_column($activePrograms[$option['code']] ?? [], 'code'), ...$savedPrograms];
            $option['programs'] = array_values(array_filter($option['programs'], fn (array $program): bool => in_array($program['code'], $allowed, true)));

            return $option;
        }, array_filter(self::options(), fn (array $option): bool => in_array($option['code'], [...$activeCodes, ...$savedColleges], true))));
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
