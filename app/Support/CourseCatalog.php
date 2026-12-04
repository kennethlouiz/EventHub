<?php

namespace App\Support;

final class CourseCatalog
{
    /** @return array<string, list<string>> */
    public static function byDepartment(bool $activeOnly = false): array
    {
        $result = [];
        foreach (app(AcademicCatalog::class)->colleges($activeOnly) as $college) {
            $result[$college['code']] = array_column(app(AcademicCatalog::class)->programs($college['code'], $activeOnly), 'name');
        }

        return $result;
    }

    /** @return array<string, array{code: string, name: string}> */
    public static function all(): array
    {
        $result = [];
        foreach (app(AcademicCatalog::class)->programs() as $program) {
            $result[mb_strtolower($program['name'])] = ['code' => $program['code'], 'name' => $program['name']];
        }

        return $result;
    }

    /** @return list<string> */
    public static function forDepartment(?string $department): array
    {
        return $department === null ? [] : array_column(app(AcademicCatalog::class)->programs($department), 'name');
    }

    /** @return list<string> */
    public static function acceptedForDepartment(?string $department): array
    {
        return collect(app(AcademicCatalog::class)->programs($department))->flatMap(fn (array $program): array => [
            $program['code'], $program['name'], ...$program['aliases'],
        ])->unique()->values()->all();
    }

    /** @return array{code: string, name: string, search: string}|null */
    public static function resolve(?string $course): ?array
    {
        if ($course === null || trim($course) === '') {
            return null;
        }

        $program = app(AcademicCatalog::class)->program($course);
        $value = trim($course);

        return [
            'code' => $program['code'] ?? $value,
            'name' => $program['name'] ?? $value,
            'search' => $program === null ? $value : $program['code'].' '.$program['name'].' '.$value,
        ];
    }

    /** @return list<string> */
    public static function allProgramCodes(bool $activeOnly = false): array
    {
        return array_column(app(AcademicCatalog::class)->programs(activeOnly: $activeOnly), 'code');
    }

    /** @return array<string, list<array{code: string, name: string}>> */
    public static function programsByDepartmentCode(bool $activeOnly = false): array
    {
        $result = [];
        foreach (app(AcademicCatalog::class)->colleges($activeOnly) as $college) {
            $result[$college['code']] = self::programsForDepartmentCode($college['code'], $activeOnly);
        }

        return $result;
    }

    /** @return list<array{code: string, name: string}> */
    public static function programsForDepartmentCode(?string $deptCode, bool $activeOnly = false): array
    {
        if ($deptCode === null) {
            return [];
        }

        return array_map(fn (array $program): array => ['code' => $program['code'], 'name' => $program['name']], app(AcademicCatalog::class)->programs($deptCode, $activeOnly));
    }

    /** @return list<string> */
    public static function programCodesForDepartmentCode(?string $deptCode): array
    {
        return array_column(self::programsForDepartmentCode($deptCode), 'code');
    }

    public static function resolveCode(?string $course): ?string
    {
        return self::resolve($course)['code'] ?? null;
    }

    public static function nameForCode(?string $code): ?string
    {
        return $code === null || trim($code) === '' ? null : (app(AcademicCatalog::class)->program($code)['name'] ?? $code);
    }
}
