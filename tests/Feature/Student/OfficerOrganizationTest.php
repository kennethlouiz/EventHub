<?php

use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\Student;

test('officer student sees shared officer organizations on inertia pages', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create([
        'name' => 'CCS Student Council',
        'acronym' => 'CCSSC',
    ]);
    OrganizationOfficer::factory()->create([
        'organization_id' => $organization->id,
        'student_id' => $student->id,
        'position' => 'President',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.dashboard'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('auth.officer_organizations', 1)
            ->where('auth.officer_organizations.0.id', $organization->id)
            ->where('auth.officer_organizations.0.position', 'President')
            ->where('auth.officer_organizations.0.acronym', 'CCSSC')
        );
});

test('non-officer student has empty officer organizations', function () {
    $student = Student::factory()->create();

    $this->actingAs($student, 'student')
        ->get(route('student.dashboard'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('auth.officer_organizations', [])
        );
});

test('officer student can view organizations index and detail', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create([
        'name' => 'Chess Club',
        'description' => 'We love chess.',
    ]);
    OrganizationOfficer::factory()->create([
        'organization_id' => $organization->id,
        'student_id' => $student->id,
        'position' => 'Secretary',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.organizations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/organizations/index')
            ->has('organizations', 1)
            ->where('organizations.0.position', 'Secretary')
        );

    $this->actingAs($student, 'student')
        ->get(route('student.organizations.show', $organization))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/organizations/show')
            ->where('organization.name', 'Chess Club')
            ->where('my_position', 'Secretary')
            ->where('my_duties', [])
            ->has('duty_options')
            ->has('officers', 1)
        );
});

test('non-officer student cannot view organization officer page', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    $this->actingAs($student, 'student')
        ->get(route('student.organizations.show', $organization))
        ->assertForbidden();
});

test('officer student can open organizations index even with no memberships listed after removal', function () {
    $student = Student::factory()->create();

    $this->actingAs($student, 'student')
        ->get(route('student.organizations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/organizations/index')
            ->has('organizations', 0)
        );
});
