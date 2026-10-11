<?php

use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\Facades\Notification;

test('reset password link screen can be rendered', function () {
    $response = $this->get(route('password.request'));

    $response->assertOk();
});

test('reset password link can be requested', function () {
    Notification::fake();

    $user = Organization::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetPassword::class);
});

test('reset password link can be requested by an admin', function () {
    Notification::fake();

    $admin = Admin::factory()->create();

    $this->post(route('password.email'), ['email' => $admin->email]);

    Notification::assertSentTo($admin, ResetPassword::class);
});

test('reset password screen can be rendered', function () {
    Notification::fake();

    $user = Organization::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetPassword::class, function ($notification) {
        $response = $this->get(route('password.reset', $notification->token));

        $response->assertOk();

        return true;
    });
});

test('password can be reset with valid token', function () {
    Notification::fake();

    $user = Organization::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetPassword::class, function ($notification) use ($user) {
        $response = $this->post(route('password.update'), [
            'token' => $notification->token,
            'email' => $user->email,
            'password' => 'password',
            'password_confirmation' => 'password',
        ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('login'));

        return true;
    });
});

test('admin password can be reset with valid token', function () {
    Notification::fake();

    $admin = Admin::factory()->create();

    $this->post(route('password.email'), ['email' => $admin->email]);

    Notification::assertSentTo($admin, ResetPassword::class, function ($notification) use ($admin) {
        $response = $this->post(route('password.update'), [
            'token' => $notification->token,
            'email' => $admin->email,
            'password' => 'newpassword123',
            'password_confirmation' => 'newpassword123',
        ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('login'));

        return true;
    });
});

test('password cannot be reset with invalid token', function () {
    $user = Organization::factory()->create();

    $response = $this->post(route('password.update'), [
        'token' => 'invalid-token',
        'email' => $user->email,
        'password' => 'newpassword123',
        'password_confirmation' => 'newpassword123',
    ]);

    $response->assertSessionHasErrors('email');
});

test('password reset is rejected for student domain emails', function () {
    Notification::fake();

    $student = Student::factory()->create(['email' => 'juan@my.cspc.edu.ph']);

    $this->post(route('password.email'), ['email' => 'juan@my.cspc.edu.ph'])
        ->assertSessionHasErrors('email');

    $this->post(route('password.update'), [
        'token' => 'any-token',
        'email' => 'JUAN@my.cspc.edu.ph',
        'password' => 'newpassword123',
        'password_confirmation' => 'newpassword123',
    ])->assertSessionHasErrors('email');

    Notification::assertNotSentTo($student, ResetPassword::class);
});
