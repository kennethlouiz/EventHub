<?php

use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;
use Inertia\Testing\AssertableInertia as Assert;

test('shared inertia props include inactivity timeout of 1 minute and warning of 30 seconds', function () {
    $student = Student::factory()->create();

    $this->actingAs($student, 'student')
        ->get(route('student.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('inactivityTimeoutMinutes', 1)
            ->where('inactivityWarningSeconds', 30)
        );
});

test('shared inertia props provide inactivity settings for organization user', function () {
    $organization = Organization::factory()->create();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('inactivityTimeoutMinutes', 30)
            ->where('inactivityWarningSeconds', 30)
        );
});

test('shared inertia props provide inactivity settings for admin user', function () {
    $admin = Admin::factory()->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('inactivityTimeoutMinutes', 30)
            ->where('inactivityWarningSeconds', 30)
        );
});

test('keep alive route returns ok status for active sessions', function () {
    $this->get('/keep-alive')
        ->assertOk()
        ->assertJson(['status' => 'ok']);
});

test('auto logout endpoint logs out authenticated user', function () {
    $student = Student::factory()->create();

    $this->actingAs($student, 'student')
        ->post(route('logout'))
        ->assertRedirect('/');

    $this->assertGuest('student');
});
