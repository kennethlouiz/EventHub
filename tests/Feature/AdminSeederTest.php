<?php

use App\Models\Admin;
use Database\Seeders\AdminSeeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    config([
        'bootstrap-admin.name' => 'ICTU Administrator',
        'bootstrap-admin.email' => 'ictu-admin@example.test',
        'bootstrap-admin.password' => 'Initial-Admin-2026!',
        'services.turnstile.enabled' => false,
    ]);
});

test('admin seeding creates usable normalized credentials without demo data', function () {
    config(['bootstrap-admin.email' => '  ICTU-Admin@Example.Test  ']);

    $this->seed(AdminSeeder::class);

    $admin = Admin::query()->sole();

    expect($admin->email)->toBe('ictu-admin@example.test')
        ->and($admin->name)->toBe('ICTU Administrator')
        ->and($admin->email_verified_at)->not->toBeNull()
        ->and($admin->password)->not->toBe('Initial-Admin-2026!')
        ->and(Hash::check('Initial-Admin-2026!', $admin->password))->toBeTrue();

    $this->assertDatabaseCount('organizations', 0);
    $this->assertDatabaseCount('students', 0);
    $this->assertDatabaseCount('events', 0);

    $this->post(route('login'), [
        'email' => 'ictu-admin@example.test',
        'password' => 'Initial-Admin-2026!',
    ])->assertRedirect(route('admin.dashboard'));

    $this->assertAuthenticatedAs($admin, 'admin');
});

test('repeating admin seeding preserves existing credentials and two factor setup', function () {
    $admin = Admin::factory()->withTwoFactor()->create([
        'email' => 'ictu-admin@example.test',
        'name' => 'Existing Administrator',
    ]);
    $original = $admin->fresh()->getRawOriginal();

    $this->seed(AdminSeeder::class);
    config(['bootstrap-admin.password' => null, 'bootstrap-admin.name' => null]);
    $this->seed(AdminSeeder::class);

    expect($admin->fresh()->getRawOriginal())->toBe($original);
    $this->assertDatabaseCount('admins', 1);
});

test('admin seeding can be repeated after successful provisioning', function () {
    $this->seed(AdminSeeder::class);
    $admin = Admin::query()->sole();
    $original = $admin->fresh()->getRawOriginal();

    config(['bootstrap-admin.password' => null]);
    $this->seed(AdminSeeder::class);

    expect($admin->fresh()->getRawOriginal())->toBe($original);
    $this->assertDatabaseCount('admins', 1);
});

test('admin seeding rejects missing or unusable credentials', function (string $field, mixed $value) {
    config(['bootstrap-admin.'.$field => $value]);

    expect(fn () => $this->seed(AdminSeeder::class))
        ->toThrow(ValidationException::class);

    $this->assertDatabaseCount('admins', 0);
    $this->assertDatabaseCount('organizations', 0);
    $this->assertDatabaseCount('students', 0);
})->with([
    'missing email' => ['email', null],
    'invalid email' => ['email', 'invalid-address'],
    'student email cannot use password sign in' => ['email', 'admin@my.cspc.edu.ph'],
    'missing name' => ['name', null],
    'missing password' => ['password', null],
    'short password' => ['password', 'Weak-1!'],
    'password without mixed case' => ['password', 'initial-admin-2026!'],
    'password without a number' => ['password', 'Initial-Admin-Only!'],
    'password without a symbol' => ['password', 'InitialAdmin2026'],
    'password beyond login maximum' => ['password', str_repeat('A', 129).'1!'],
]);
