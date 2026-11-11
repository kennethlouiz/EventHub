<?php

use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\Student;

test('organization can create and update overview only officers', function () {
    $organization = Organization::factory()->create();
    $student = Student::factory()->create();
    $this->actingAs($organization, 'organization')
        ->post(route('organization.officers.store'), ['student_id' => $student->id, 'position' => 'Secretary', 'duties' => []])
        ->assertSessionHasNoErrors()->assertRedirect();
    $officer = $organization->officerMemberships()->sole();
    expect($officer->assignedDuties())->toBe([]);
    $this->patch(route('organization.officers.update', $officer), ['position' => 'Secretary', 'duties' => ['registration_form', 'announcements']])
        ->assertSessionHasNoErrors()->assertRedirect();
    expect($officer->fresh()->assignedDuties())->toBe(['registration_form', 'announcements']);
    $this->patch(route('organization.officers.update', $officer), ['position' => 'Secretary', 'duties' => []])
        ->assertSessionHasNoErrors()->assertRedirect();
    expect($officer->fresh()->assignedDuties())->toBe([]);
});

test('organization can search students for officers', function () {
    $organization = Organization::factory()->create();
    $match = Student::factory()->create([
        'name' => 'Juan Dela Cruz',
        'email' => 'juan.search@cspc.edu.ph',
        'student_number' => '2024-9999',
    ]);
    Student::factory()->create(['name' => 'Someone Else']);

    $this->actingAs($organization, 'organization')
        ->getJson(route('organization.officers.students', ['q' => 'Juan']))
        ->assertOk()
        ->assertJsonPath('data.0.id', $match->id)
        ->assertJsonCount(1, 'data');
});

test('organization student search excludes existing officers', function () {
    $organization = Organization::factory()->create();
    $existing = Student::factory()->create(['name' => 'Maria Santos']);
    OrganizationOfficer::factory()->create([
        'organization_id' => $organization->id,
        'student_id' => $existing->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->getJson(route('organization.officers.students', ['q' => 'Maria']))
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

test('organization student search requires at least two characters', function () {
    $organization = Organization::factory()->create();
    Student::factory()->create(['name' => 'Ab']);

    $this->actingAs($organization, 'organization')
        ->getJson(route('organization.officers.students', ['q' => 'A']))
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

test('organization can add an officer', function () {
    $organization = Organization::factory()->create();
    $student = Student::factory()->create();

    $this->actingAs($organization, 'organization')
        ->post(route('organization.officers.store'), [
            'student_id' => $student->id,
            'position' => 'President',
            'duties' => ['events', 'attendance'],
        ])
        ->assertRedirect();

    $officer = OrganizationOfficer::query()
        ->where('organization_id', $organization->id)
        ->where('student_id', $student->id)
        ->first();

    expect($officer)->not->toBeNull()
        ->and($officer->position)->toBe('President')
        ->and($officer->assignedDuties())->toBe(['events', 'attendance']);

    expect($student->notifications()->count())->toBe(1)
        ->and($student->notifications()->first()->data['type'])->toBe('officer_assigned');
});

test('organization cannot add the same student as officer twice', function () {
    $organization = Organization::factory()->create();
    $student = Student::factory()->create();
    OrganizationOfficer::factory()->create([
        'organization_id' => $organization->id,
        'student_id' => $student->id,
        'position' => 'Secretary',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.officers.store'), [
            'student_id' => $student->id,
            'position' => 'President',
        ])
        ->assertSessionHasErrors('student_id');
});

test('organization can update an officer position', function () {
    $organization = Organization::factory()->create();
    $officer = OrganizationOfficer::factory()->create([
        'organization_id' => $organization->id,
        'position' => 'Secretary',
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.officers.update', $officer), [
            'position' => 'Vice President',
            'duties' => ['participants'],
        ])
        ->assertRedirect();

    $officer->refresh();

    expect($officer->position)->toBe('Vice President')
        ->and($officer->assignedDuties())->toBe(['participants']);

    expect($officer->student->notifications()->count())->toBe(1)
        ->and($officer->student->notifications()->first()->data['type'])->toBe('officer_updated');
});

test('organization officer update with the same duties does not notify', function () {
    $organization = Organization::factory()->create();
    $officer = OrganizationOfficer::factory()->create([
        'organization_id' => $organization->id,
        'position' => 'Secretary',
        'duties' => ['participants'],
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.officers.update', $officer), [
            'position' => 'Secretary',
            'duties' => ['participants'],
        ])
        ->assertRedirect();

    expect($officer->student->notifications()->count())->toBe(0);
});

test('organization can remove an officer', function () {
    $organization = Organization::factory()->create();
    $officer = OrganizationOfficer::factory()->create([
        'organization_id' => $organization->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.officers.destroy', $officer))
        ->assertRedirect();

    $this->assertDatabaseMissing('organization_officers', [
        'id' => $officer->id,
    ]);
});

test('organization cannot manage another organizations officer', function () {
    $organization = Organization::factory()->create();
    $otherOfficer = OrganizationOfficer::factory()->create();

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.officers.update', $otherOfficer), [
            'position' => 'Hacker',
        ])
        ->assertNotFound();

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.officers.destroy', $otherOfficer))
        ->assertNotFound();
});

test('organization profile page includes linked officers', function () {
    $organization = Organization::factory()->create();
    $student = Student::factory()->create(['name' => 'Officer One']);
    OrganizationOfficer::factory()->create([
        'organization_id' => $organization->id,
        'student_id' => $student->id,
        'position' => 'President',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.profile'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/profile')
            ->has('officers', 1)
            ->where('officers.0.position', 'President')
            ->where('officers.0.student.name', 'Officer One')
            ->where('stats.officers', 1)
        );
});
