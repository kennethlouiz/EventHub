<?php

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertOk();
});

test('new students can register', function () {
    $response = $this->post('/register', [
        'name' => 'Test Student',
        'email' => 'student@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'student',
    ]);

    $this->assertAuthenticatedAs(
        \App\Models\Student::where('email', 'student@example.com')->first(),
        'student'
    );
    $response->assertRedirect('/student/dashboard');
});

test('new organizations can register', function () {
    $response = $this->post('/register', [
        'name' => 'Org Admin',
        'email' => 'org@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'organization',
        'organization_name' => 'Test Org',
        'acronym' => 'TO',
    ]);

    $this->assertAuthenticatedAs(
        \App\Models\Organization::where('email', 'org@example.com')->first(),
        'organization'
    );
    $response->assertRedirect('/organization/dashboard');
});
