<?php

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertOk();
});

test('manual email and password registration is disabled', function () {
    // Registration is handled exclusively through Google OAuth, so the
    // manual POST /register endpoint should no longer exist.
    $this->post('/register', [
        'name' => 'Test Student',
        'email' => 'student@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'student',
    ])->assertStatus(405);
});
