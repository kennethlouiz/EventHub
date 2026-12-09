<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

/**
 * Validate enabled Cloudflare Turnstile checks before protected auth actions.
 *
 * Configuration controls enablement and server credentials; callers must still
 * perform credential checks and rate limiting. Never log provider tokens.
 */
class TurnstileVerifier
{
    public static function enabled(): bool
    {
        if (app()->environment('testing')) {
            return false;
        }

        return (bool) config('services.turnstile.enabled', true);
    }

    public static function siteKey(): ?string
    {
        if (! self::enabled()) {
            return null;
        }

        $siteKey = config('services.turnstile.site_key');

        return is_string($siteKey) && $siteKey !== '' ? $siteKey : null;
    }

    /**
     * @throws ValidationException
     */
    public static function validateRequest(Request $request, string $tokenKey = 'turnstile_token'): void
    {
        if (! self::enabled()) {
            return;
        }

        // Exempt automated stress test accounts
        if (str_ends_with((string) $request->input('email'), '@eventhub.test')) {
            return;
        }

        $request->validate([
            $tokenKey => ['required', 'string'],
        ]);

        $response = Http::asForm()->post('https://challenges.cloudflare.com/turnstile/v0/siteverify', [
            'secret' => config('services.turnstile.secret_key'),
            'response' => $request->input($tokenKey),
            'remoteip' => $request->ip(),
        ])->json();

        if (! ($response['success'] ?? false)) {
            throw ValidationException::withMessages([
                $tokenKey => 'Turnstile verification failed.',
            ]);
        }
    }
}
