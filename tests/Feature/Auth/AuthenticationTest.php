<?php

use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;
use App\Notifications\OrganizationLoginAlert;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    Notification::fake();
    $this->freezeTime();
});

test('login screen can be rendered', function () {
    $response = $this->get(route('login'));

    $response->assertOk();
});

test('login submissions are limited to five per minute including stress accounts', function (string $email) {
    $user = Organization::factory()->create(['email' => $email]);

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->postJson('/login', ['email' => $email])->assertUnprocessable();
    }

    $this->postJson('/login', ['email' => strtoupper($email), 'password' => 'password'])
        ->assertTooManyRequests()
        ->assertHeader('Retry-After', '60')
        ->assertJsonPath('errors.email.0', 'Too many login attempts. Please try again in 60 seconds.');

    $this->travel(61)->seconds();

    $this->post('/login', ['email' => strtoupper($email), 'password' => 'password'])
        ->assertRedirect('/organization/dashboard');

    $this->assertAuthenticatedAs($user, 'organization');
    Notification::assertNothingSent();
})->with(['organization@example.com', 'organization@eventhub.test']);

test('five wrong passwords block correct credentials without extending the cooldown', function () {
    $user = Organization::factory()->create();

    for ($attempt = 0; $attempt < 4; $attempt++) {
        $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong'])->assertUnprocessable();
    }

    $this->postJson('/login', ['email' => strtoupper($user->email), 'password' => 'wrong'])
        ->assertTooManyRequests()
        ->assertHeader('Retry-After', '900');

    $this->postJson('/login', ['email' => $user->email, 'password' => 'password'])
        ->assertTooManyRequests()
        ->assertHeader('Retry-After', '900');

    $this->travel(61)->seconds();

    $this->postJson('/login', ['email' => $user->email, 'password' => 'password'])
        ->assertTooManyRequests()
        ->assertHeader('Retry-After', '839');

    $this->assertGuest('organization');
    Notification::assertSentToTimes($user, OrganizationLoginAlert::class, 1);

    $this->travel(840)->seconds();

    $this->post('/login', ['email' => $user->email, 'password' => 'password'])
        ->assertRedirect('/organization/dashboard');
    $this->assertAuthenticatedAs($user, 'organization');
    expect($user->fresh()->suspended_at)->toBeNull();
});

test('browser and inertia lockouts return the retry message without flashing secrets', function (bool $inertia) {
    $email = 'unknown@example.com';

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->post('/login', ['email' => $email, 'password' => 'wrong']);
    }

    if ($inertia) {
        $this->withHeaders(['X-Inertia' => 'true', 'Accept' => 'text/html, application/xhtml+xml']);
    }

    $this->post('/login', [
        'email' => $email,
        'password' => 'secret-password',
        'turnstile_token' => 'secret-token',
    ])->assertRedirect(route('login'))
        ->assertHeader('Retry-After', '900')
        ->assertSessionHasErrors(['email' => 'Too many login attempts. Please try again in 900 seconds.'])
        ->assertSessionHas('_old_input', ['email' => $email]);

    Notification::assertNothingSent();
})->with([false, true]);

test('minute throttling returns errors on the browser login form', function () {
    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->post('/login', ['email' => 'unknown@example.com'])->assertSessionHasErrors('password');
    }

    $this->post('/login', ['email' => 'unknown@example.com'])
        ->assertRedirect(route('login'))
        ->assertHeader('Retry-After', '60')
        ->assertSessionHasErrors(['email' => 'Too many login attempts. Please try again in 60 seconds.']);
});

test('cooldowns isolate email and source ip', function () {
    $user = Organization::factory()->create();
    $otherUser = Organization::factory()->create();

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong']);
    }

    $this->postJson('/login', ['email' => $otherUser->email, 'password' => 'wrong'])
        ->assertUnprocessable();

    $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.2'])
        ->post('/login', ['email' => $user->email, 'password' => 'password'])
        ->assertRedirect('/organization/dashboard');
    $this->assertAuthenticatedAs($user, 'organization');
});

test('a late fifth failure starts a full cooldown and expired counting windows reset', function () {
    $user = Organization::factory()->create();

    for ($attempt = 0; $attempt < 4; $attempt++) {
        $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong'])->assertUnprocessable();
    }

    $this->travel(14)->minutes();

    $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong'])
        ->assertTooManyRequests()
        ->assertHeader('Retry-After', '900');

    $this->travel(901)->seconds();

    for ($attempt = 0; $attempt < 4; $attempt++) {
        $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong'])->assertUnprocessable();
    }

    $this->travel(901)->seconds();

    $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong'])->assertUnprocessable();
});

test('valid passwords reset failures before authentication or a two factor challenge', function (string $accountType) {
    $user = $accountType === 'admin' ? Admin::factory()->create() : Organization::factory()->create();

    if ($accountType === 'two-factor') {
        $user->forceFill([
            'two_factor_secret' => encrypt('test-secret'),
            'two_factor_confirmed_at' => now(),
        ])->save();
    }

    for ($attempt = 0; $attempt < 4; $attempt++) {
        $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong'])->assertUnprocessable();
    }

    $response = $this->post('/login', ['email' => strtoupper($user->email), 'password' => 'password']);

    if ($accountType === 'two-factor') {
        $response->assertRedirect(route('two-factor.login'));
        $this->assertGuest('organization');
    } else {
        $guard = $accountType === 'admin' ? 'admin' : 'organization';
        $response->assertRedirect('/'.$guard.'/dashboard');
        $this->assertAuthenticatedAs($user, $guard);
        $this->post('/logout')->assertRedirect('/');
    }

    $this->travel(61)->seconds();

    $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong'])->assertUnprocessable();
    Notification::assertNothingSent();
})->with(['organization', 'admin', 'two-factor']);

test('suspended accounts stay blocked and valid passwords do not reset their failures', function () {
    $user = Organization::factory()->create(['suspended_at' => now()]);

    for ($attempt = 0; $attempt < 4; $attempt++) {
        $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong'])->assertUnprocessable();
    }

    $this->post('/login', ['email' => $user->email, 'password' => 'password'])
        ->assertSessionHasErrors(['email' => 'This account has been suspended. Please contact the administrator.']);

    $this->travel(61)->seconds();

    $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong'])->assertTooManyRequests();
    $this->assertGuest('organization');
});

test('captcha failures do not count as wrong passwords', function () {
    $user = Organization::factory()->create(['email' => 'organization@example.com']);
    $this->app['env'] = 'local';
    config(['services.turnstile.enabled' => true]);
    Http::fakeSequence('challenges.cloudflare.com/*')
        ->push(['success' => false])
        ->push(['success' => false])
        ->push(['success' => false])
        ->push(['success' => false])
        ->whenEmpty(Http::response(['success' => true]));

    for ($attempt = 0; $attempt < 4; $attempt++) {
        $this->postJson('/login', [
            'email' => $user->email,
            'password' => 'wrong',
            'turnstile_token' => 'invalid-token',
        ])->assertUnprocessable()->assertJsonValidationErrors('turnstile_token');
    }

    $this->travel(61)->seconds();

    for ($attempt = 0; $attempt < 4; $attempt++) {
        $this->postJson('/login', [
            'email' => $user->email,
            'password' => 'wrong',
            'turnstile_token' => 'valid-token',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    Notification::assertNothingSent();

    $this->postJson('/login', [
        'email' => $user->email,
        'password' => 'wrong',
        'turnstile_token' => 'valid-token',
    ])->assertTooManyRequests()->assertHeader('Retry-After', '900');
});

test('organization alerts contain source details and recovery instructions with an hourly cap across ips', function () {
    $user = Organization::factory()->create();
    $attemptedAt = now()->toImmutable();

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->postJson('/login', ['email' => strtoupper($user->email), 'password' => 'wrong']);
    }

    Notification::assertSentTo($user, OrganizationLoginAlert::class, function ($notification, array $channels) use ($user, $attemptedAt) {
        $mail = $notification->toMail($user);
        $content = implode(' ', $mail->introLines);

        expect($channels)->toBe(['mail'])
            ->and($notification)->toBeInstanceOf(ShouldQueue::class)
            ->and($notification->ipAddress)->toBe('127.0.0.1')
            ->and($notification->attemptedAt->equalTo($attemptedAt))->toBeTrue()
            ->and($notification->expiresAt->equalTo($attemptedAt->addMinutes(15)))->toBeTrue()
            ->and($notification->viaConnections())->toBe(['mail' => config('mail.notification_queue')])
            ->and($mail->actionUrl)->toBe(route('password.request'))
            ->and($content)->toContain('127.0.0.1', '+08:00', '15 minutes')
            ->and($content)->not->toContain('wrong');

        return true;
    });

    $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.2']);

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong']);
    }

    Notification::assertSentToTimes($user, OrganizationLoginAlert::class, 1);

    $this->travel(3601)->seconds();

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong']);
    }

    Notification::assertSentToTimes($user, OrganizationLoginAlert::class, 2);
});

test('admin and unknown email cooldowns do not send organization alerts', function () {
    $admin = Admin::factory()->create();

    foreach ([$admin->email, 'unknown@example.com'] as $email) {
        for ($attempt = 0; $attempt < 4; $attempt++) {
            $this->postJson('/login', ['email' => $email, 'password' => 'wrong'])->assertUnprocessable();
        }

        $this->postJson('/login', ['email' => $email, 'password' => 'wrong'])
            ->assertTooManyRequests()
            ->assertHeader('Retry-After', '900');
    }

    Notification::assertNothingSent();
});

test('alert delivery failures do not break the response or remove cooldowns', function () {
    $user = Organization::factory()->create();
    Notification::shouldReceive('send')->once()->andThrow(new RuntimeException('Mail unavailable'));
    Exceptions::fake();

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $response = $this->postJson('/login', ['email' => $user->email, 'password' => 'wrong']);
    }

    $response->assertTooManyRequests()->assertHeader('Retry-After', '900');

    $this->postJson('/login', ['email' => $user->email, 'password' => 'password'])
        ->assertTooManyRequests()->assertHeader('Retry-After', '900');

    Exceptions::assertReported(RuntimeException::class);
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
