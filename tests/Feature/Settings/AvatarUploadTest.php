<?php

use App\Models\Organization;
use App\Models\Student;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('student can upload avatar', function () {
    Storage::fake('public');
    $user = Student::factory()->create();

    $response = $this
        ->actingAs($user, 'student')
        ->post(route('student.avatar.store'), [
            'avatar' => UploadedFile::fake()->image('avatar.jpg', 10, 10),
        ]);

    $response->assertSessionHasNoErrors();
    $response->assertRedirect();

    $user->refresh();
    expect($user->avatar_type)->toBe('uploaded');
    expect($user->avatar)->toContain('/storage/avatars/');
});

test('organization can upload avatar', function () {
    Storage::fake('public');
    $user = Organization::factory()->create();

    $response = $this
        ->actingAs($user, 'organization')
        ->post(route('organization.avatar.store'), [
            'avatar' => UploadedFile::fake()->image('avatar.jpg', 10, 10),
        ]);

    $response->assertSessionHasNoErrors();
    $response->assertRedirect();

    $user->refresh();
    expect($user->avatar_type)->toBe('uploaded');
    expect($user->avatar)->toContain('/storage/avatars/');
});

test('student avatar must be an image', function () {
    Storage::fake('public');
    $user = Student::factory()->create();

    $response = $this
        ->actingAs($user, 'student')
        ->post(route('student.avatar.store'), [
            'avatar' => UploadedFile::fake()->create('document.pdf', 100, 'application/pdf'),
        ]);

    $response->assertSessionHasErrors('avatar');
});

test('student can delete uploaded avatar', function () {
    Storage::fake('public');
    $user = Student::factory()->create(['avatar_type' => 'uploaded', 'avatar' => '/storage/avatars/test.jpg']);

    $response = $this
        ->actingAs($user, 'student')
        ->delete(route('student.avatar.destroy'));

    $response->assertSessionHasNoErrors();
    $response->assertRedirect();

    $user->refresh();
    expect($user->avatar_type)->toBe('google');
    expect($user->avatar)->toBeNull();
});

test('organization can delete uploaded avatar', function () {
    Storage::fake('public');
    $user = Organization::factory()->create(['avatar_type' => 'uploaded', 'avatar' => '/storage/avatars/test.jpg']);

    $response = $this
        ->actingAs($user, 'organization')
        ->delete(route('organization.avatar.destroy'));

    $response->assertSessionHasNoErrors();
    $response->assertRedirect();

    $user->refresh();
    expect($user->avatar_type)->toBe('google');
    expect($user->avatar)->toBeNull();
});

test('old uploaded avatar is deleted when uploading a new one', function () {
    Storage::fake('public');
    $user = Student::factory()->create(['avatar_type' => 'uploaded', 'avatar' => '/storage/avatars/old-avatar.jpg']);

    $response = $this
        ->actingAs($user, 'student')
        ->post(route('student.avatar.store'), [
            'avatar' => UploadedFile::fake()->image('new-avatar.jpg', 10, 10),
        ]);

    $response->assertSessionHasNoErrors();

    $user->refresh();
    expect($user->avatar)->not->toContain('old-avatar.jpg');
});

test('uploaded avatar path is absolute and usable as image src', function () {
    Storage::fake('public');
    $user = Student::factory()->create();

    $this->actingAs($user, 'student')
        ->post(route('student.avatar.store'), [
            'avatar' => UploadedFile::fake()->image('avatar.jpg', 10, 10),
        ]);

    $user->refresh();
    expect($user->avatar)->toStartWith('/');
    expect($user->avatar)->toContain('/storage/avatars/');
    expect($user->avatar)->not->toStartWith('avatars/');
});
