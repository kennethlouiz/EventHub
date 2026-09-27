<?php

namespace Tests\Unit;

use App\Support\TurnstileVerifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class TurnstileVerifierTest extends TestCase
{
    public function test_enabled_returns_false_in_testing_environment(): void
    {
        $this->assertTrue(app()->environment('testing'));
        $this->assertFalse(TurnstileVerifier::enabled());
        $this->assertNull(TurnstileVerifier::siteKey());
    }

    public function test_validate_request_is_noop_when_disabled(): void
    {
        $request = Request::create('/login', 'POST', [
            'email' => 'student@my.cspc.edu.ph',
            // No turnstile_token provided
        ]);

        // Should not throw any exception when disabled
        TurnstileVerifier::validateRequest($request);
        $this->assertTrue(true);
    }

    public function test_exempts_automated_stress_test_accounts(): void
    {
        $previousEnv = app()['env'];
        app()['env'] = 'production';
        config(['services.turnstile.enabled' => true]);

        try {
            $request = Request::create('/login', 'POST', [
                'email' => 'stress_user_1@eventhub.test',
                // No token provided
            ]);

            // Should exempt without throwing ValidationException
            TurnstileVerifier::validateRequest($request);
            $this->assertTrue(true);
        } finally {
            app()['env'] = $previousEnv;
        }
    }

    public function test_fails_when_token_is_missing_in_production(): void
    {
        $previousEnv = app()['env'];
        app()['env'] = 'production';
        config(['services.turnstile.enabled' => true]);

        try {
            $request = Request::create('/login', 'POST', [
                'email' => 'student@my.cspc.edu.ph',
            ]);

            $this->expectException(ValidationException::class);
            TurnstileVerifier::validateRequest($request);
        } finally {
            app()['env'] = $previousEnv;
        }
    }

    public function test_passes_when_turnstile_api_returns_success(): void
    {
        $previousEnv = app()['env'];
        app()['env'] = 'production';
        config([
            'services.turnstile.enabled' => true,
            'services.turnstile.secret_key' => 'dummy_secret_key',
        ]);

        Http::fake([
            'https://challenges.cloudflare.com/turnstile/v0/siteverify' => Http::response([
                'success' => true,
            ], 200),
        ]);

        try {
            $request = Request::create('/login', 'POST', [
                'email' => 'student@my.cspc.edu.ph',
                'turnstile_token' => 'valid_token_xyz',
            ]);

            TurnstileVerifier::validateRequest($request);
            $this->assertTrue(true);
        } finally {
            app()['env'] = $previousEnv;
        }
    }

    public function test_throws_validation_exception_when_turnstile_api_returns_failure(): void
    {
        $previousEnv = app()['env'];
        app()['env'] = 'production';
        config([
            'services.turnstile.enabled' => true,
            'services.turnstile.secret_key' => 'dummy_secret_key',
        ]);

        Http::fake([
            'https://challenges.cloudflare.com/turnstile/v0/siteverify' => Http::response([
                'success' => false,
                'error-codes' => ['invalid-input-response'],
            ], 200),
        ]);

        try {
            $request = Request::create('/login', 'POST', [
                'email' => 'student@my.cspc.edu.ph',
                'turnstile_token' => 'bad_token_abc',
            ]);

            $this->expectException(ValidationException::class);
            TurnstileVerifier::validateRequest($request);
        } finally {
            app()['env'] = $previousEnv;
        }
    }
}
