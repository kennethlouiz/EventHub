<?php

namespace App\Support;

use VoltTest\Laravel\Scenarios\LaravelScenario;

/**
 * Build authenticated synthetic HTTP scenarios with CSRF and workflow verification.
 *
 * Keep fixture credentials/requests isolated; never reuse real accounts or
 * print captured session/CSRF values in documentation or operational logs.
 */
class StressTestScenario
{
    public static function login(LaravelScenario $scenario, string $role, string $email = '${email}', string $password = '${password}'): void
    {
        $scenario->step('Load Login Form')->get('/login')->expectStatus(200)
            ->extractCsrfToken('csrf_token', 'meta[name=csrf-token]', 'content');
        $scenario->step('Authenticate '.$role)->post('/login', [
            '_token' => '${csrf_token}', 'email' => $email, 'password' => $password, 'role' => $role,
        ], ['Content-Type' => 'application/x-www-form-urlencoded'])->expectStatus(302);
        $scenario->step('Load authenticated '.$role.' dashboard')->get(route($role.'.dashboard', absolute: false))->expectStatus(200)
            ->extractCsrfToken('csrf_token', 'meta[name=csrf-token]', 'content');
    }

    /** @param array<string, string> $data */
    public static function verify(LaravelScenario $scenario, int $eventId, string $workflow, array $data = []): void
    {
        $scenario->step('Verify '.$workflow.' persisted correctly')
            ->post(route('stress.verify', ['event' => $eventId, 'workflow' => $workflow], false), [
                '_token' => '${csrf_token}', ...$data,
            ], ['Content-Type' => 'application/json', 'Accept' => 'application/json'])->expectStatus(204);
    }

    public static function logout(LaravelScenario $scenario): void
    {
        $scenario->step('Logout')->post('/logout', ['_token' => '${csrf_token}'], [
            'Content-Type' => 'application/x-www-form-urlencoded',
        ])->expectStatus(302);
    }
}
