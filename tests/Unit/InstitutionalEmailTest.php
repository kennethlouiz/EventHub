<?php

namespace Tests\Unit;

use App\Models\Organization;
use App\Models\Student;
use App\Rules\InstitutionalEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Validator;
use Tests\TestCase;

class InstitutionalEmailTest extends TestCase
{
    use RefreshDatabase;

    public function test_student_role_accepts_valid_cspc_student_email(): void
    {
        $rule = new InstitutionalEmail('student');
        $failed = false;

        $rule->validate('email', 'juan.delacruz@my.cspc.edu.ph', function () use (&$failed) {
            $failed = true;
        });

        $this->assertFalse($failed);
    }

    public function test_student_role_rejects_non_institutional_email(): void
    {
        $rule = new InstitutionalEmail('student');
        $errorMessage = null;

        $rule->validate('email', 'juan.delacruz@gmail.com', function ($message) use (&$errorMessage) {
            $errorMessage = $message;
        });

        $this->assertNotNull($errorMessage);
        $this->assertStringContainsString('must use an institutional email address (@my.cspc.edu.ph)', (string) $errorMessage);
    }

    public function test_student_role_rejects_general_cspc_domain(): void
    {
        $rule = new InstitutionalEmail('student');
        $failed = false;

        $rule->validate('email', 'faculty@cspc.edu.ph', function () use (&$failed) {
            $failed = true;
        });

        $this->assertTrue($failed);
    }

    public function test_student_role_rejects_email_already_registered_to_organization(): void
    {
        Organization::factory()->create([
            'email' => 'acm@my.cspc.edu.ph',
        ]);

        $rule = new InstitutionalEmail('student');
        $errorMessage = null;

        $rule->validate('email', 'acm@my.cspc.edu.ph', function ($message) use (&$errorMessage) {
            $errorMessage = $message;
        });

        $this->assertNotNull($errorMessage);
        $this->assertStringContainsString('already registered as an organization', (string) $errorMessage);
    }

    public function test_organization_role_accepts_fresh_email(): void
    {
        $rule = new InstitutionalEmail('organization');
        $failed = false;

        $rule->validate('email', 'newclub@cspc.edu.ph', function () use (&$failed) {
            $failed = true;
        });

        $this->assertFalse($failed);
    }

    public function test_organization_role_rejects_email_belonging_to_student(): void
    {
        Student::factory()->create([
            'email' => 'student.officer@my.cspc.edu.ph',
        ]);

        $rule = new InstitutionalEmail('organization');
        $errorMessage = null;

        $rule->validate('email', 'student.officer@my.cspc.edu.ph', function ($message) use (&$errorMessage) {
            $errorMessage = $message;
        });

        $this->assertNotNull($errorMessage);
        $this->assertStringContainsString('belongs to a registered student', (string) $errorMessage);
    }

    public function test_organization_role_rejects_duplicate_organization_email(): void
    {
        Organization::factory()->create([
            'email' => 'existing.org@gmail.com',
        ]);

        $rule = new InstitutionalEmail('organization');
        $errorMessage = null;

        $rule->validate('email', 'existing.org@gmail.com', function ($message) use (&$errorMessage) {
            $errorMessage = $message;
        });

        $this->assertNotNull($errorMessage);
        $this->assertStringContainsString('already registered as an organization', (string) $errorMessage);
    }

    public function test_validator_integration(): void
    {
        $validator = Validator::make(
            ['email' => 'student@my.cspc.edu.ph'],
            ['email' => ['required', new InstitutionalEmail('student')]]
        );

        $this->assertTrue($validator->passes());

        $failingValidator = Validator::make(
            ['email' => 'student@yahoo.com'],
            ['email' => ['required', new InstitutionalEmail('student')]]
        );

        $this->assertTrue($failingValidator->fails());
    }
}
