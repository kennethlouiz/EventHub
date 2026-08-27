<?php

use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;

test('guests are redirected to the login page', function () {
    $response = $this->get(route('dashboard'));
    $response->assertRedirect(route('login'));
});

test('authenticated students can visit the dashboard', function () {
    $user = Student::factory()->create();

    $response = $this->actingAs($user, 'student')->get(route('dashboard'));
    $response->assertRedirect(route('student.dashboard'));
});

test('authenticated organizations can visit the dashboard', function () {
    $user = Organization::factory()->create();

    $response = $this->actingAs($user, 'organization')->get(route('dashboard'));
    $response->assertRedirect(route('organization.dashboard'));
});

test('authenticated admins can visit the dashboard', function () {
    $user = Admin::factory()->create();

    $response = $this->actingAs($user, 'admin')->get(route('dashboard'));
    $response->assertRedirect(route('admin.dashboard'));
});
