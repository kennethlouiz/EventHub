<?php

use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;

test('login screen can be rendered', function () {
    $response = $this->get(route('login'));

    $response->assertOk();
});

test('organizations can authenticate without selecting a role', function () {
    $user = Organization::factory()->create();

    $response = $this->post('/login', [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticatedAs($user, 'organization');
    $response->assertRedirect('/organization/dashboard');
});

test('admins can authenticate without selecting a role', function () {
    $user = Admin::factory()->create();

    $response = $this->post('/login', [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticatedAs($user, 'admin');
    $response->assertRedirect('/admin/dashboard');
});

test('students can not authenticate with email and password', function () {
    $user = Student::factory()->create();

    $this->post('/login', [
        'email' => $user->email,
        'password' => 'password',
    ])->assertSessionHasErrors('email');

    $this->assertGuest('student');
});

test('login rejects student domain emails with a google sign-in message', function () {
    Organization::factory()->create(['email' => 'someone@my.cspc.edu.ph']);

    $this->post('/login', [
        'email' => 'Someone@MY.CSPC.EDU.PH',
        'password' => 'password',
    ])->assertSessionHasErrors(['email' => 'Student accounts (@my.cspc.edu.ph) must sign in with Google.']);

    $this->assertGuest('organization');
});

test('users can not authenticate with invalid password', function () {
    $user = Organization::factory()->create();

    $this->post('/login', [
        'email' => $user->email,
        'password' => 'wrong-password',
    ])->assertSessionHasErrors('email');

    $this->assertGuest('organization');
});

test('users can logout', function () {
    $user = Student::factory()->create();

    $response = $this->actingAs($user, 'student')->post(route('logout'));

    $this->assertGuest('student');
    $response->assertRedirect('/');
    $response->assertSessionHas('inertia.clear_history', true);
});

test('login rejects email exceeding 255 characters or password exceeding 128 characters', function () {
    $longEmail = str_repeat('a', 250).'@example.com';
    $longPassword = str_repeat('a', 129);

    $this->post('/login', [
        'email' => $longEmail,
        'password' => $longPassword,
    ])->assertSessionHasErrors(['email', 'password']);
});
