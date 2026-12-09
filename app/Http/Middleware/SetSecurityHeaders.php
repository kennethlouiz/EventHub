<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class SetSecurityHeaders
{
    /**
     * Apply the application's CSP, browser capability, transport, and cache headers.
     *
     * CSP permits Turnstile, Bunny fonts, Google avatars, and WebSocket connections.
     * Local mode additionally admits Vite development origins and unsafe-eval.
     * HTTPS/proxy/ngrok detection enables HSTS and insecure-request upgrading;
     * authenticated responses are marked no-store across all three guards.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $response->headers->set('X-Frame-Options', 'SAMEORIGIN');
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->headers->set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');

        $isLocal = app()->environment('local');
        $host = $request->getHost();

        $scriptSources = [
            "'self'",
            "'unsafe-inline'",
            'https://challenges.cloudflare.com',
        ];

        $styleSources = [
            "'self'",
            "'unsafe-inline'",
            'https://fonts.bunny.net',
        ];

        $fontSources = [
            "'self'",
            'https://fonts.bunny.net',
            'data:',
        ];

        $imgSources = [
            "'self'",
            'data:',
            'blob:',
            'https://*.googleusercontent.com',
        ];

        $connectSources = [
            "'self'",
            'https://challenges.cloudflare.com',
            'ws:',
            'wss:',
        ];

        if ($isLocal) {
            $scriptSources[] = "'unsafe-eval'";
            $scriptSources[] = 'http://localhost:5173';
            $scriptSources[] = 'http://127.0.0.1:5173';
            $styleSources[] = 'http://localhost:5173';
            $styleSources[] = 'http://127.0.0.1:5173';
            $connectSources[] = 'http://localhost:5173';
            $connectSources[] = 'http://127.0.0.1:5173';
            $connectSources[] = 'ws://localhost:5173';
            $connectSources[] = 'ws://127.0.0.1:5173';

            if ($host && $host !== 'localhost' && $host !== '127.0.0.1') {
                $scriptSources[] = "https://{$host}";
                $scriptSources[] = "http://{$host}";
                $styleSources[] = "https://{$host}";
                $styleSources[] = "http://{$host}";
                $fontSources[] = "https://{$host}";
                $fontSources[] = "http://{$host}";
                $imgSources[] = "https://{$host}";
                $imgSources[] = "http://{$host}";
                $connectSources[] = "https://{$host}";
                $connectSources[] = "http://{$host}";
                $connectSources[] = "wss://{$host}";
                $connectSources[] = "ws://{$host}";
            }
        }

        $cspDirectives = [
            "default-src 'self'",
            'script-src '.implode(' ', array_unique($scriptSources)),
            'style-src '.implode(' ', array_unique($styleSources)),
            'font-src '.implode(' ', array_unique($fontSources)),
            'img-src '.implode(' ', array_unique($imgSources)),
            'connect-src '.implode(' ', array_unique($connectSources)),
            "frame-src 'self' https://challenges.cloudflare.com",
            $response->headers->get('Content-Type') === 'application/pdf' ? "object-src 'self'" : "object-src 'none'",
            "frame-ancestors 'self'",
            "base-uri 'self'",
            "form-action 'self'",
        ];

        $isSecure = $request->isSecure()
            || $request->server('HTTP_X_FORWARDED_PROTO') === 'https'
            || $request->header('x-forwarded-proto') === 'https'
            || $request->header('x-forwarded-ssl') === 'on'
            || str_contains((string) $host, 'ngrok');

        if ($isSecure) {
            $cspDirectives[] = 'upgrade-insecure-requests';
        }

        $response->headers->set('Content-Security-Policy', implode('; ', $cspDirectives));

        if ($isSecure) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        $isAuthenticated = Auth::guard('admin')->check()
            || Auth::guard('organization')->check()
            || Auth::guard('student')->check();

        if ($isAuthenticated) {
            $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
            $response->headers->set('Pragma', 'no-cache');
            $response->headers->set('Expires', '0');
        }

        return $response;
    }
}
