<?php

use App\Models\Admin;
use App\Models\Organization;
use App\Models\PlatformSetting;
use App\Models\Student;
use Inertia\Testing\AssertableInertia as Assert;

test('public privacy pages receive the configured support contact', function (string $routeName, string $component) {
    PlatformSetting::query()->create(['support_email' => 'eventhub-support@my.cspc.edu.ph']);

    $this->get(route($routeName))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component($component)
            ->where('privacy.supportEmail', 'eventhub-support@my.cspc.edu.ph')
        );
})->with([
    'landing' => ['home', 'welcome'],
    'login' => ['login', 'auth/login'],
    'registration' => ['register', 'auth/register'],
    'full policy' => ['privacy-policy', 'privacy-policy'],
]);

test('privacy contact fallback does not create platform settings on public visits', function (string $routeName) {
    $this->get(route($routeName))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('privacy.supportEmail', 'support@cspc.edu.ph')
        );

    $this->assertDatabaseCount('platform_settings', 0);
})->with(['home', 'login', 'register', 'privacy-policy']);

test('the full privacy policy remains accessible to every guard with incomplete profiles', function (string $guard, string $model) {
    $factory = $model::factory()->unverified();

    if ($guard !== 'admin') {
        $factory = $factory->incompleteProfile();
    }

    $user = $factory->create();

    $this->actingAs($user, $guard)
        ->get(route('privacy-policy'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('privacy-policy'));
})->with([
    'student' => ['student', Student::class],
    'organization' => ['organization', Organization::class],
    'admin' => ['admin', Admin::class],
]);

test('other auth pages do not receive privacy settings', function () {
    $this->get(route('password.request'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('privacy', null));
});
