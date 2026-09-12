<?php

use App\Models\Admin;
use App\Models\Student;

test('profile page is displayed', function () {
    $user = Student::factory()->create();

    $response = $this
        ->actingAs($user, 'student')
        ->get(route('profile.edit'));

    $response->assertOk();
});

test('admin profile information can be updated', function () {
    $user = Admin::factory()->create();

    $response = $this
        ->actingAs($user, 'admin')
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => 'test@example.com',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    $user->refresh();

    expect($user->name)->toBe('Test User');
    expect($user->email)->toBe('test@example.com');
    expect($user->email_verified_at)->toBeNull();
});

test('student cannot change profile information', function () {
    $user = Student::factory()->create([
        'name' => 'Original Name',
        'email' => 'original@my.cspc.edu.ph',
    ]);

    $response = $this
        ->actingAs($user, 'student')
        ->patch(route('profile.update'), [
            'name' => 'Fake Name',
            'email' => 'fake@example.com',
        ]);

    $response->assertRedirect(route('profile.edit'));

    $user->refresh();

    expect($user->name)->toBe('Original Name');
    expect($user->email)->toBe('original@my.cspc.edu.ph');
});

test('email verification status is unchanged when the email address is unchanged', function () {
    $user = Admin::factory()->create();

    $response = $this
        ->actingAs($user, 'admin')
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => $user->email,
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    expect($user->refresh()->email_verified_at)->not->toBeNull();
});

test('user can delete their account', function () {
    $user = Student::factory()->create();

    $response = $this
        ->actingAs($user)
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('home'));

    $this->assertGuest();
    expect($user->fresh())->toBeNull();
});

test('correct password must be provided to delete account', function () {
    $user = Student::factory()->create();

    $response = $this
        ->actingAs($user)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'wrong-password',
        ]);

    $response
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('profile.edit'));

    expect($user->fresh())->not->toBeNull();
});
