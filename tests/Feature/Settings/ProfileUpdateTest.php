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

test('admin profile name can be updated without changing email', function () {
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

    $user->refresh();

    expect($user->name)->toBe('Test User');
    expect($user->email_verified_at)->not->toBeNull();
});

test('admin email cannot be changed through the shared profile route', function () {
    $admin = Admin::factory()->create(['email' => 'current@example.com']);

    $this->actingAs($admin, 'admin')
        ->patch(route('profile.update'), ['name' => 'Changed', 'email' => 'other@example.com'])
        ->assertSessionHasErrors('email');

    expect($admin->fresh()->email)->toBe('current@example.com')
        ->and($admin->fresh()->name)->not->toBe('Changed');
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
