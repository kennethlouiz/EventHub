<?php

namespace Tests\Unit;

use App\Support\Departments;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Tests\UsesAcademicCatalogFixture;

class DepartmentsTest extends TestCase
{
    use UsesAcademicCatalogFixture;

    #[DataProvider('departmentCodeResolutionDataProvider')]
    public function test_resolves_department_code_accurately(?string $input, ?string $expectedCode): void
    {
        $this->assertSame($expectedCode, Departments::resolveCode($input));
    }

    public static function departmentCodeResolutionDataProvider(): array
    {
        return [
            'null input returns null' => [null, null],
            'empty string returns null' => ['', null],
            'whitespace only returns null' => ['   ', null],
            'invalid department returns null' => ['Unknown College', null],
            'exact uppercase CEA' => ['CEA', 'CEA'],
            'exact lowercase ccs' => ['ccs', 'CCS'],
            'exact mixed case Cthbm' => ['Cthbm', 'CTHBM'],
            'full student label for CHS' => ['College of Health Sciences (CHS)', 'CHS'],
            'full student label for CTDE' => ['College of Technological and Developmental Education (CTDE)', 'CTDE'],
            'alternate student label for CTDE' => ['College of Teacher Development and Education (CTDE)', 'CTDE'],
            'buhi campus student label' => ['Buhi Campus', 'BUHI'],
            'parenthesized code format' => ['College of Computer Studies (CCS)', 'CCS'],
            'exact college label without abbreviation' => ['College of Arts and Sciences', 'CAS'],
        ];
    }

    public function test_label_returns_college_full_name(): void
    {
        $this->assertSame('College of Engineering and Architecture', Departments::label('CEA'));
        $this->assertSame('College of Computer Studies', Departments::label('CCS'));
        $this->assertSame('Buhi Campus', Departments::label('BUHI'));
        $this->assertSame('UNKNOWN', Departments::label('UNKNOWN'));
    }

    public function test_labels_for_maps_list_of_codes(): void
    {
        $codes = ['CCS', 'CAS'];
        $expected = [
            'College of Computer Studies',
            'College of Arts and Sciences',
        ];

        $this->assertSame($expected, Departments::labelsFor($codes));
    }

    public function test_options_contains_all_departments_with_programs(): void
    {
        $options = Departments::options();

        $this->assertCount(count(Departments::codes()), $options);

        foreach ($options as $option) {
            $this->assertArrayHasKey('code', $option);
            $this->assertArrayHasKey('label', $option);
            $this->assertArrayHasKey('programs', $option);
            $this->assertContains($option['code'], Departments::codes());
            $this->assertIsArray($option['programs']);
        }
    }

    public function test_restriction_message_for_single_department_without_programs(): void
    {
        $message = Departments::restrictionMessage(['CCS']);

        $this->assertSame('This event is limited to College of Computer Studies students.', $message);
    }

    public function test_restriction_message_for_multiple_departments_without_programs(): void
    {
        $message = Departments::restrictionMessage(['CCS', 'CEA']);

        $this->assertSame(
            'This event is limited to students from: College of Computer Studies, College of Engineering and Architecture.',
            $message
        );
    }

    public function test_restriction_message_for_single_department_with_programs(): void
    {
        $message = Departments::restrictionMessage(['CCS'], ['BSIT', 'BSCS']);

        $this->assertSame(
            'This event is limited to College of Computer Studies students in: Bachelor of Science in Information Technology, Bachelor of Science in Computer Science.',
            $message
        );
    }

    public function test_restriction_message_for_multiple_departments_with_programs(): void
    {
        $message = Departments::restrictionMessage(['CCS', 'CEA'], ['BSIT', 'BSCE']);

        $this->assertSame(
            'This event is limited to: Bachelor of Science in Information Technology, Bachelor of Science in Civil Engineering students in College of Computer Studies, College of Engineering and Architecture.',
            $message
        );
    }
}
