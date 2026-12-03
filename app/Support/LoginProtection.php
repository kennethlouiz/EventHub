<?php

namespace App\Support;

use App\Models\Organization;
use App\Notifications\OrganizationLoginAlert;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class LoginProtection
{
    private const MAX_FAILURES = 5;

    private const FAILURE_WINDOW_SECONDS = 900;

    private const COOLDOWN_SECONDS = 900;

    public function email(Request $request): string
    {
        $email = $request->input('email');

        return is_string($email) ? Str::lower(trim($email)) : '';
    }

    public function key(Request $request): string
    {
        return hash('sha256', $this->email($request).'|'.$request->ip());
    }

    public function limit(Request $request): Limit|Response
    {
        if ($this->cooldownRemaining($request) > 0) {
            return $this->response($request);
        }

        return Limit::perMinute(5)->by($this->key($request))
            ->response(fn (Request $request, array $headers): Response => $this->response($request, $headers));
    }

    public function cooldownRemaining(Request $request): int
    {
        return max(0, (int) Cache::get('login:cooldown:'.$this->key($request), 0) - now()->timestamp);
    }

    public function ensureNotCoolingDown(Request $request): void
    {
        if ($this->cooldownRemaining($request) > 0) {
            throw new HttpResponseException($this->response($request));
        }
    }

    public function recordFailure(Request $request): void
    {
        $failures = RateLimiter::hit('login:failures:'.$this->key($request), self::FAILURE_WINDOW_SECONDS);

        if ($failures < self::MAX_FAILURES) {
            return;
        }

        $attemptedAt = now()->toImmutable();
        $expiresAt = $attemptedAt->addSeconds(self::COOLDOWN_SECONDS);

        if (! Cache::add('login:cooldown:'.$this->key($request), $expiresAt->timestamp, self::COOLDOWN_SECONDS)) {
            return;
        }

        $this->clearFailures($request);

        try {
            $organization = Organization::query()->where('email', $this->email($request))->first();

            if ($organization !== null && Cache::add('login:alert:organization:'.$organization->getKey(), true, 3600)) {
                $organization->notify(new OrganizationLoginAlert((string) $request->ip(), $attemptedAt, $expiresAt));
            }
        } catch (Throwable $exception) {
            report($exception);
        }
    }

    public function clearFailures(Request $request): void
    {
        RateLimiter::clear('login:failures:'.$this->key($request));
    }

    /**
     * @param  array<string, int|string>  $headers
     */
    public function response(Request $request, array $headers = []): Response
    {
        $seconds = max(1, (int) ($headers['Retry-After'] ?? 0), $this->cooldownRemaining($request));
        $message = 'Too many login attempts. Please try again in '.$seconds.' seconds.';
        $headers['Retry-After'] = $seconds;
        $headers['X-RateLimit-Reset'] = now()->timestamp + $seconds;

        if ($request->expectsJson()) {
            return response()->json([
                'message' => $message,
                'errors' => ['email' => [$message]],
            ], 429, $headers);
        }

        return redirect()->route('login')
            ->withErrors(['email' => $message])
            ->withInput(['email' => $this->email($request)])
            ->withHeaders($headers);
    }
}
