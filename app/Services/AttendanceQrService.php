<?php

namespace App\Services;

use App\Models\AttendanceSession;
use App\Models\EventRegistration;

/**
 * Sign registration/session identifiers for the current server-clock window.
 *
 * Tokens are base64 JSON envelopes, not encrypted data. HMAC uses app.key;
 * rotating that key invalidates outstanding tokens. Controllers must separately
 * enforce registration, event, session, and scanner authorization.
 */
class AttendanceQrService
{
    public const WINDOW_SECONDS = 10;

    /**
     * Generate a token valid only until the current ten-second boundary.
     *
     * The caller supplies an eligible registration and matching open session.
     *
     * @return array{token: string, expires_in: int, window_seconds: int} Remaining seconds are 1–10, not a fresh ten-second lifetime.
     */
    public function generate(EventRegistration $registration, AttendanceSession $session): array
    {
        $window = $this->currentWindow();
        $payload = [
            'registration_id' => $registration->id,
            'event_id' => $registration->event_id,
            'student_id' => $registration->student_id,
            'attendance_session_id' => $session->id,
            'window' => $window,
        ];

        $payloadJson = json_encode($payload, JSON_THROW_ON_ERROR);
        $signature = hash_hmac('sha256', $payloadJson, (string) config('app.key'));

        $token = base64_encode(json_encode([
            'payload' => $payload,
            'signature' => $signature,
        ], JSON_THROW_ON_ERROR));

        return [
            'token' => $token,
            'expires_in' => $this->expiresIn(),
            'window_seconds' => self::WINDOW_SECONDS,
        ];
    }

    /**
     * Check the envelope signature and exact current window, without DB queries.
     *
     * No previous-window tolerance is accepted. A non-null result authenticates
     * signed payload content, not attendance eligibility. Malformed/untrusted
     * input is not guaranteed to be fully schema-validated by this method.
     *
     * @return array<string, mixed>|null
     */
    public function validate(string $token): ?array
    {
        try {
            $decoded = json_decode(base64_decode($token, true), true, 512, JSON_THROW_ON_ERROR);
        } catch (\Throwable) {
            return null;
        }

        if (! is_array($decoded) || ! isset($decoded['payload'], $decoded['signature']) || ! is_array($decoded['payload'])) {
            return null;
        }

        $payloadJson = json_encode($decoded['payload'], JSON_THROW_ON_ERROR);
        $expected = hash_hmac('sha256', $payloadJson, (string) config('app.key'));

        if (! hash_equals($expected, $decoded['signature'])) {
            return null;
        }

        if (($decoded['payload']['window'] ?? null) !== $this->currentWindow()) {
            return null;
        }

        return $decoded['payload'];
    }

    private function currentWindow(): int
    {
        return (int) floor(now()->timestamp / self::WINDOW_SECONDS);
    }

    private function expiresIn(): int
    {
        $now = now()->timestamp;
        $windowStart = $this->currentWindow() * self::WINDOW_SECONDS;

        return self::WINDOW_SECONDS - ($now - $windowStart);
    }
}
