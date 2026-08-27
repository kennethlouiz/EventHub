<?php

use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;
use App\Support\HelpFaqs;

test('guests are redirected to the login page', function () {
    $this->get(route('help'))
        ->assertRedirect(route('login'));
});

test('authenticated users see role-specific help faqs', function (string $guard, string $model) {
    $user = $model::factory()->create();
    $expected = HelpFaqs::forRole($guard);
    $otherRoles = array_values(array_filter(
        ['student', 'organization', 'admin'],
        fn (string $role): bool => $role !== $guard,
    ));

    $this->actingAs($user, $guard)
        ->get(route('help'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('help')
            ->where('role', $guard)
            ->where('faqs.0.question', $expected[0]['question'])
            ->has('faqs', count($expected))
            ->has('support_email')
            ->where('faqs', function ($faqs) use ($otherRoles) {
                $questions = collect($faqs)->pluck('question');

                return collect($otherRoles)->every(
                    fn (string $role) => $questions->doesntContain(HelpFaqs::forRole($role)[0]['question'])
                );
            })
        );
})->with([
    'student' => ['student', Student::class],
    'organization' => ['organization', Organization::class],
    'admin' => ['admin', Admin::class],
]);
