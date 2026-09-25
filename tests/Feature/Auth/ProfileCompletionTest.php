<?php

use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;

test('student with incomplete profile is redirected to completion form', function () {
    $student = Student::factory()->incompleteProfile()->create();

    $this->actingAs($student, 'student')
        ->get(route('student.dashboard'))
        ->assertRedirect(route('student.profile.complete'));
});

test('student can view the completion form', function () {
    $student = Student::factory()->incompleteProfile()->create();

    $this->actingAs($student, 'student')
        ->get(route('student.profile.complete'))
        ->assertOk();
});

test('student can complete their profile and gain access', function () {
    $student = Student::factory()->incompleteProfile()->create();

    $this->actingAs($student, 'student')
        ->post(route('student.profile.complete.store'), [
            'name' => 'Juan Dela Cruz',
            'student_number' => '2024-1234',
            'department' => 'College of Computer Studies (CCS)',
            'course' => 'BSCS',
            'year_level' => '2nd',
            'section' => 'A',
        ])
        ->assertRedirect(route('student.dashboard'));

    $student->refresh();

    expect($student->profile_completed_at)->not->toBeNull();
    expect($student->student_number)->toBe('2024-1234');
    expect($student->course)->toBe('BSCS');
});

test('student profile completion requires all fields', function () {
    $student = Student::factory()->incompleteProfile()->create();

    $this->actingAs($student, 'student')
        ->post(route('student.profile.complete.store'), [])
        ->assertSessionHasErrors(['student_number', 'department', 'course', 'year_level', 'section']);

    expect($student->fresh()->profile_completed_at)->toBeNull();
});

test('student profile completion rejects a course outside the selected department', function () {
    $student = Student::factory()->incompleteProfile()->create();

    $this->actingAs($student, 'student')
        ->post(route('student.profile.complete.store'), [
            'student_number' => '2024-1234',
            'department' => 'College of Computer Studies (CCS)',
            'course' => 'Bachelor of Science in Nursing',
            'year_level' => '2nd',
            'section' => 'A',
        ])
        ->assertSessionHasErrors('course');

    expect($student->fresh()->profile_completed_at)->toBeNull();
});

test('student profile completion rejects 5th year for non-architecture programs', function () {
    $student = Student::factory()->incompleteProfile()->create();

    $this->actingAs($student, 'student')
        ->post(route('student.profile.complete.store'), [
            'student_number' => '2024-1234',
            'department' => 'College of Computer Studies (CCS)',
            'course' => 'BSCS',
            'year_level' => '5th',
            'section' => 'A',
        ])
        ->assertSessionHasErrors('year_level');

    expect($student->fresh()->profile_completed_at)->toBeNull();
});

test('student profile completion allows 5th year for CEA architecture program', function () {
    $student = Student::factory()->incompleteProfile()->create();

    $this->actingAs($student, 'student')
        ->post(route('student.profile.complete.store'), [
            'student_number' => '2024-5555',
            'department' => 'College of Engineering and Architecture (CEA)',
            'course' => 'Bachelor of Science in Architecture',
            'year_level' => '5th',
            'section' => 'A',
        ])
        ->assertRedirect(route('student.dashboard'));

    $student->refresh();
    expect($student->profile_completed_at)->not->toBeNull();
    expect($student->year_level)->toBe('5th');
    expect($student->course)->toBe('Bachelor of Science in Architecture');
});

test('student cannot change email through the completion form', function () {
    $student = Student::factory()->incompleteProfile()->create(['email' => 'original@my.cspc.edu.ph']);

    $this->actingAs($student, 'student')
        ->post(route('student.profile.complete.store'), [
            'name' => 'Juan Dela Cruz',
            'email' => 'hacker@my.cspc.edu.ph',
            'student_number' => '2024-1234',
            'department' => 'College of Computer Studies (CCS)',
            'course' => 'BSCS',
            'year_level' => '2nd',
            'section' => 'A',
        ]);

    expect($student->fresh()->email)->toBe('original@my.cspc.edu.ph');
});

test('student cannot change name through the completion form', function () {
    $student = Student::factory()->incompleteProfile()->create(['name' => 'Original Name']);

    $this->actingAs($student, 'student')
        ->post(route('student.profile.complete.store'), [
            'name' => 'Fake Name',
            'student_number' => '2024-1234',
            'department' => 'College of Computer Studies (CCS)',
            'course' => 'BSCS',
            'year_level' => '2nd',
            'section' => 'A',
        ]);

    expect($student->fresh()->name)->toBe('Original Name');
});

test('student with completed profile is not gated', function () {
    $student = Student::factory()->create();

    $this->actingAs($student, 'student')
        ->get(route('student.dashboard'))
        ->assertOk();
});

test('organization with incomplete profile is redirected to completion form', function () {
    $organization = Organization::factory()->incompleteProfile()->create();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.dashboard'))
        ->assertRedirect(route('organization.profile.complete'));
});

test('organization can complete its profile and gain access', function () {
    $organization = Organization::factory()->incompleteProfile()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.profile.complete.store'), [
            'name' => 'Computer Science Society',
            'acronym' => 'CSS',
            'department' => 'CCS',
            'description' => 'We build things.',
            'office_location' => 'CCS Building Rm 201',
        ])
        ->assertRedirect(route('organization.dashboard'));

    $organization->refresh();

    expect($organization->profile_completed_at)->not->toBeNull();
    expect($organization->name)->toBe('Computer Science Society');
    expect($organization->acronym)->toBe('CSS');
    expect($organization->affiliation_type)->toBe('college');
    expect($organization->department)->toBe('CCS');
    expect($organization->office_location)->toBe('CCS Building Rm 201');
});

test('organization can complete an institutional profile without a department', function () {
    $organization = Organization::factory()->incompleteProfile()->institutional()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.profile.complete.store'), [
            'name' => 'Supreme Student Council',
            'acronym' => 'SSC',
            'affiliation_type' => 'institutional',
            'description' => 'Campus-wide student government.',
        ])
        ->assertRedirect(route('organization.dashboard'));

    $organization->refresh();

    expect($organization->profile_completed_at)->not->toBeNull();
    expect($organization->affiliation_type)->toBe('institutional');
    expect($organization->department)->toBeNull();
});

test('institutional profile completion rejects a college department', function () {
    $organization = Organization::factory()->incompleteProfile()->institutional()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.profile.complete.store'), [
            'name' => 'Supreme Student Council',
            'acronym' => 'SSC',
            'affiliation_type' => 'institutional',
            'department' => 'CCS',
        ])
        ->assertSessionHasErrors('department');

    expect($organization->fresh()->profile_completed_at)->toBeNull();
});

test('organization profile completion requires core fields', function () {
    $organization = Organization::factory()->incompleteProfile()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.profile.complete.store'), [])
        ->assertSessionHasErrors(['name', 'acronym', 'affiliation_type', 'department']);

    expect($organization->fresh()->profile_completed_at)->toBeNull();
});

test('admin is not affected by the profile completion gate', function () {
    $admin = Admin::factory()->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.dashboard'))
        ->assertOk();
});
