<?php

use App\Models\Admin;
use App\Models\Event;
use App\Models\Organization;
use App\Models\Student;

test('admin can view the dashboard with platform stats', function () {
    $admin = Admin::factory()->create();
    Organization::factory()->count(2)->create();
    Student::factory()->count(3)->create();
    Event::factory()->count(4)->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.dashboard'))
        ->assertOk();
});

test('admin can view the organizations list', function () {
    $admin = Admin::factory()->create();
    Organization::factory()->count(3)->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.organizations'))
        ->assertOk();
});

test('admin can approve an organization', function () {
    $admin = Admin::factory()->create();
    $organization = Organization::factory()->create(['status' => 'pending']);

    $this->actingAs($admin, 'admin')
        ->patch(route('admin.organizations.update', $organization), ['status' => 'approved'])
        ->assertRedirect();

    expect($organization->fresh()->status)->toBe('approved');
});

test('admin can delete an organization', function () {
    $admin = Admin::factory()->create();
    $organization = Organization::factory()->create();

    $this->actingAs($admin, 'admin')
        ->delete(route('admin.organizations.destroy', $organization))
        ->assertRedirect();

    $this->assertDatabaseMissing('organizations', ['id' => $organization->id]);
});

test('admin can view the users list', function () {
    $admin = Admin::factory()->create();
    Student::factory()->count(2)->create();
    Organization::factory()->count(2)->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.users'))
        ->assertOk();
});

test('admin can delete a student user', function () {
    $admin = Admin::factory()->create();
    $student = Student::factory()->create();

    $this->actingAs($admin, 'admin')
        ->delete(route('admin.users.destroy', ['type' => 'student', 'id' => $student->id]))
        ->assertRedirect();

    $this->assertDatabaseMissing('students', ['id' => $student->id]);
});

test('admin can view all events', function () {
    $admin = Admin::factory()->create();
    Event::factory()->count(5)->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.events'))
        ->assertOk();
});

test('admin can cancel an event', function () {
    $admin = Admin::factory()->create();
    $event = Event::factory()->create(['status' => 'published']);

    $this->actingAs($admin, 'admin')
        ->patch(route('admin.events.update', $event), ['status' => 'cancelled'])
        ->assertRedirect();

    expect($event->fresh()->status)->toBe('cancelled');
});

test('admin can delete an event', function () {
    $admin = Admin::factory()->create();
    $event = Event::factory()->create();

    $this->actingAs($admin, 'admin')
        ->delete(route('admin.events.destroy', $event))
        ->assertRedirect();

    $this->assertDatabaseMissing('events', ['id' => $event->id]);
});

test('non-admin cannot access admin pages', function () {
    $student = Student::factory()->create();

    $this->actingAs($student, 'student')
        ->get(route('admin.dashboard'))
        ->assertForbidden();
});
