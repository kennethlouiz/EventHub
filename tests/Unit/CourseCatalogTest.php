<?php

namespace Tests\Unit;

use App\Support\CourseCatalog;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Tests\UsesAcademicCatalogFixture;

class CourseCatalogTest extends TestCase
{
    use UsesAcademicCatalogFixture;

    public function test_all_returns_valid_course_entries(): void
    {
        $all = CourseCatalog::all();

        $this->assertNotEmpty($all);

        foreach ($all as $key => $entry) {
            $this->assertArrayHasKey('code', $entry);
            $this->assertArrayHasKey('name', $entry);
            $this->assertNotEmpty($entry['code']);
            $this->assertNotEmpty($entry['name']);
        }
    }

    public function test_all_program_codes_returns_unique_codes(): void
    {
        $codes = CourseCatalog::allProgramCodes();

        $this->assertNotEmpty($codes);
        $this->assertSame(count($codes), count(array_unique($codes)));
        $this->assertContains('BSIT', $codes);
        $this->assertContains('BSCS', $codes);
        $this->assertContains('BSN', $codes);
    }

    #[DataProvider('courseResolutionDataProvider')]
    public function test_resolve_and_resolve_code(?string $input, ?string $expectedCode, ?string $expectedName): void
    {
        $resolved = CourseCatalog::resolve($input);
        $resolvedCode = CourseCatalog::resolveCode($input);

        if ($expectedCode === null) {
            $this->assertNull($resolved);
            $this->assertNull($resolvedCode);
        } else {
            $this->assertNotNull($resolved);
            $this->assertSame($expectedCode, $resolved['code']);
            $this->assertSame($expectedName, $resolved['name']);
            $this->assertSame($expectedCode, $resolvedCode);
        }
    }

    public static function courseResolutionDataProvider(): array
    {
        return [
            'null course returns null' => [null, null, null],
            'empty string returns null' => ['', null, null],
            'whitespace returns null' => ['   ', null, null],
            'exact code BSIT' => ['BSIT', 'BSIT', 'Bachelor of Science in Information Technology'],
            'exact code lowercase bsit' => ['bsit', 'BSIT', 'Bachelor of Science in Information Technology'],
            'exact full name' => [
                'Bachelor of Science in Computer Science',
                'BSCS',
                'Bachelor of Science in Computer Science',
            ],
            'keyword matching civil engineering' => [
                'civil engineering student',
                'BSCE',
                'Bachelor of Science in Civil Engineering',
            ],
            'keyword matching nursing' => [
                'nursing program',
                'BSN',
                'Bachelor of Science in Nursing',
            ],
            'keyword matching hospitality' => [
                'hospitality',
                'BSHM',
                'Bachelor of Science in Hospitality Management',
            ],
        ];
    }

    public function test_name_for_code_returns_full_degree_title(): void
    {
        $this->assertSame('Bachelor of Science in Information Technology', CourseCatalog::nameForCode('BSIT'));
        $this->assertSame('Bachelor of Science in Computer Science', CourseCatalog::nameForCode('bscs'));
        $this->assertSame('UNKNOWN_CODE', CourseCatalog::nameForCode('UNKNOWN_CODE'));
        $this->assertNull(CourseCatalog::nameForCode(null));
        $this->assertNull(CourseCatalog::nameForCode(''));
    }

    public function test_for_department_returns_course_names(): void
    {
        $courses = CourseCatalog::forDepartment('College of Computer Studies (CCS)');

        $this->assertNotEmpty($courses);
        $this->assertContains('Bachelor of Science in Information Technology', $courses);
        $this->assertContains('Bachelor of Science in Computer Science', $courses);

        $empty = CourseCatalog::forDepartment('Nonexistent Department');
        $this->assertSame([], $empty);
    }

    public function test_programs_for_department_code(): void
    {
        $programs = CourseCatalog::programsForDepartmentCode('CCS');

        $this->assertNotEmpty($programs);
        $codes = array_column($programs, 'code');
        $this->assertContains('BSIT', $codes);
        $this->assertContains('BSCS', $codes);
        $this->assertContains('BLIS', $codes);
        $this->assertContains('BSIS', $codes);

        $this->assertSame([], CourseCatalog::programsForDepartmentCode(null));
        $this->assertSame([], CourseCatalog::programsForDepartmentCode('INVALID'));
    }

    public function test_program_codes_for_department_code(): void
    {
        $codes = CourseCatalog::programCodesForDepartmentCode('CCS');

        $this->assertSame(['BSIT', 'BSCS', 'BLIS', 'BSIS'], $codes);
    }
}
