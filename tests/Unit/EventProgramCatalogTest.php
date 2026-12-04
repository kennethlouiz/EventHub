<?php

namespace Tests\Unit;

use App\Models\Event;
use PHPUnit\Framework\TestCase;
use Tests\UsesAcademicCatalogFixture;

class EventProgramCatalogTest extends TestCase
{
    use UsesAcademicCatalogFixture;

    public function test_allowed_program_labels_resolves_using_course_catalog(): void
    {
        $event = new Event([
            'allowed_programs' => ['BSIT', 'BSCS'],
        ]);

        $labels = $event->allowedProgramLabels();

        $this->assertIsArray($labels);
        $this->assertNotEmpty($labels);
        $this->assertContains('Bachelor of Science in Information Technology', $labels);
        $this->assertContains('Bachelor of Science in Computer Science', $labels);
    }

    public function test_allowed_program_labels_returns_empty_when_no_allowed_programs(): void
    {
        $event = new Event([
            'allowed_programs' => [],
        ]);

        $this->assertSame([], $event->allowedProgramLabels());
    }
}
