<?php

namespace Tests\Unit;

use App\Models\Event;
use App\Models\Student;
use Carbon\Carbon;
use Tests\TestCase;
use Tests\UsesAcademicCatalogFixture;

class EventEligibilityAndLifecycleTest extends TestCase
{
    use UsesAcademicCatalogFixture;

    public function test_has_concluded_based_on_status_and_end_datetime(): void
    {
        $draftEvent = new Event([
            'status' => 'draft',
            'end_datetime' => Carbon::now()->subDays(5),
        ]);
        $this->assertFalse($draftEvent->hasConcluded());

        $cancelledEvent = new Event([
            'status' => 'cancelled',
            'end_datetime' => Carbon::now()->subDays(5),
        ]);
        $this->assertFalse($cancelledEvent->hasConcluded());

        $completedEvent = new Event([
            'status' => 'completed',
        ]);
        $this->assertTrue($completedEvent->hasConcluded());

        $pastEvent = new Event([
            'status' => 'published',
            'end_datetime' => Carbon::now()->subHours(2),
        ]);
        $this->assertTrue($pastEvent->hasConcluded());

        $futureEvent = new Event([
            'status' => 'published',
            'end_datetime' => Carbon::now()->addHours(2),
        ]);
        $this->assertFalse($futureEvent->hasConcluded());
    }

    public function test_apply_schedule_lifecycle_status_transitions(): void
    {
        // Event ended -> completed
        $pastEvent = new Event([
            'status' => 'published',
            'start_datetime' => Carbon::now()->subHours(4),
            'end_datetime' => Carbon::now()->subHour(),
        ]);
        $pastEvent->applyScheduleLifecycleStatus();
        $this->assertSame('completed', $pastEvent->status);

        // Event started and ending in future -> ongoing
        $ongoingEvent = new Event([
            'status' => 'published',
            'start_datetime' => Carbon::now()->subHour(),
            'end_datetime' => Carbon::now()->addHours(2),
        ]);
        $ongoingEvent->applyScheduleLifecycleStatus();
        $this->assertSame('ongoing', $ongoingEvent->status);

        // Event in future -> published
        $futureEvent = new Event([
            'status' => 'ongoing',
            'start_datetime' => Carbon::now()->addHours(1),
            'end_datetime' => Carbon::now()->addHours(3),
        ]);
        $futureEvent->applyScheduleLifecycleStatus();
        $this->assertSame('published', $futureEvent->status);

        // Draft or cancelled ignored
        $draftEvent = new Event([
            'status' => 'draft',
            'start_datetime' => Carbon::now()->subHour(),
            'end_datetime' => Carbon::now()->addHour(),
        ]);
        $draftEvent->applyScheduleLifecycleStatus();
        $this->assertSame('draft', $draftEvent->status);
    }

    public function test_department_and_program_eligibility_for_students(): void
    {
        $openEvent = new Event([
            'allowed_departments' => [],
            'allowed_programs' => [],
        ]);

        $ccsStudent = new Student([
            'department' => 'College of Computer Studies (CCS)',
            'course' => 'Bachelor of Science in Information Technology',
        ]);
        $ceaStudent = new Student([
            'department' => 'College of Engineering and Architecture (CEA)',
            'course' => 'Bachelor of Science in Civil Engineering',
        ]);

        $this->assertTrue($openEvent->allowsStudent($ccsStudent));
        $this->assertTrue($openEvent->allowsStudent($ceaStudent));

        $restrictedDeptEvent = new Event([
            'allowed_departments' => ['CCS'],
            'allowed_programs' => [],
        ]);
        $this->assertTrue($restrictedDeptEvent->allowsStudent($ccsStudent));
        $this->assertFalse($restrictedDeptEvent->allowsStudent($ceaStudent));

        $restrictedProgramEvent = new Event([
            'allowed_departments' => ['CCS'],
            'allowed_programs' => ['BSCS'],
        ]);
        $this->assertFalse($restrictedProgramEvent->allowsStudent($ccsStudent)); // BSIT student

        $bscsStudent = new Student([
            'department' => 'College of Computer Studies (CCS)',
            'course' => 'Bachelor of Science in Computer Science',
        ]);
        $this->assertTrue($restrictedProgramEvent->allowsStudent($bscsStudent)); // BSCS student
    }

    public function test_fee_exemption_rules_for_departments_and_programs(): void
    {
        $paidEvent = new Event([
            'fee' => 150.00,
            'fee_exempted_departments' => ['CCS'],
            'fee_exempted_programs' => ['BSIT'],
        ]);

        $bsitStudent = new Student([
            'department' => 'College of Computer Studies (CCS)',
            'course' => 'Bachelor of Science in Information Technology',
        ]);
        $bscsStudent = new Student([
            'department' => 'College of Computer Studies (CCS)',
            'course' => 'Bachelor of Science in Computer Science',
        ]);
        $ceaStudent = new Student([
            'department' => 'College of Engineering and Architecture (CEA)',
            'course' => 'Bachelor of Science in Civil Engineering',
        ]);

        // BSIT student is exempt
        $this->assertTrue($paidEvent->isStudentFeeExempt($bsitStudent));

        // BSCS student is in CCS but not in exempted programs list
        $this->assertFalse($paidEvent->isStudentFeeExempt($bscsStudent));

        // CEA student is not exempt
        $this->assertFalse($paidEvent->isStudentFeeExempt($ceaStudent));
    }

    public function test_can_manage_evaluation_form_statuses(): void
    {
        $published = new Event(['status' => 'published']);
        $ongoing = new Event(['status' => 'ongoing']);
        $completed = new Event(['status' => 'completed']);
        $draft = new Event(['status' => 'draft']);
        $cancelled = new Event(['status' => 'cancelled']);

        $this->assertTrue($published->canManageEvaluationForm());
        $this->assertTrue($ongoing->canManageEvaluationForm());
        $this->assertTrue($completed->canManageEvaluationForm());
        $this->assertFalse($draft->canManageEvaluationForm());
        $this->assertFalse($cancelled->canManageEvaluationForm());
    }
}
