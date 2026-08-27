<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class RecaptchaVerifier
{
    public static function enabled(): bool
    {
        if (app()->environment('testing')) {
            return false;
        }

        return (bool) config('services.recaptcha.enabled', true);
    }

    public static function siteKey(): ?string
    {
        if (! self::enabled()) {
            return null;
        }

        $siteKey = config('services.recaptcha.site_key');

        return is_string($siteKey) && $siteKey !== '' ? $siteKey : null;
    }

    /**
     * @throws ValidationException
     */
    public static function validateRequest(Request $request, string $tokenKey = 'recaptcha_token'): void
    {
        if (! self::enabled()) {
            return;
        }

        $request->validate([
            $tokenKey => ['required', 'string'],
        ]);

        $response = Http::asForm()->post('https://www.google.com/recaptcha/api/siteverify', [
            'secret' => config('services.recaptcha.secret_key'),
            'response' => $request->input($tokenKey),
            'remoteip' => $request->ip(),
        ])->json();

        if (! ($response['success'] ?? false)) {
            throw ValidationException::withMessages([
                $tokenKey => 'reCAPTCHA verification failed.',
            ]);
        }
    }
}
