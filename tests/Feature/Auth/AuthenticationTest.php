<?php

use App\Models\Student;

test('login screen can be rendered', function () {
    $response = $this->get(route('login'));

    $response->assertOk();
});

test('students can authenticate using the login screen', function () {
    $user = Student::factory()->create();

    $response = $this->post('/login', [
        'email' => $user->email,
        'password' => 'password',
        'role' => 'student',
    ]);

    $this->assertAuthenticatedAs($user, 'student');
    $response->assertRedirect('/student/dashboard');
});

test('users can not authenticate with invalid password', function () {
    $user = Student::factory()->create();

    $this->post('/login', [
        'email' => $user->email,
        'password' => 'wrong-password',
        'role' => 'student',
    ]);

    $this->assertGuest('student');
});

test('users can logout', function () {
    $user = Student::factory()->create();

    $response = $this->actingAs($user, 'student')->post(route('logout'));

    $this->assertGuest('student');
    $response->assertRedirect('/');
});
