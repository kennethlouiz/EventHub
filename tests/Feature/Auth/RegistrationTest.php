<?php

use App\Models\Student;

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertOk();
});

test('a student can register with user-provided credentials', function () {
    $response = $this->post('/register', [
        'name' => 'Test Student',
        'email' => 'student@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'student',
    ]);

    $response->assertRedirect('/student/dashboard');
    $this->assertDatabaseHas('students', [
        'name' => 'Test Student',
        'email' => 'student@example.com',
    ]);
    $this->assertAuthenticatedAs(Student::where('email', 'student@example.com')->first(), 'student');
});

test('registration requires matching passwords', function () {
    $this->from('/register')->post('/register', [
        'name' => 'Test Student',
        'email' => 'student@example.com',
        'password' => 'password',
        'password_confirmation' => 'different-password',
        'role' => 'student',
    ])->assertRedirect('/register')
        ->assertSessionHasErrors('password');
});
