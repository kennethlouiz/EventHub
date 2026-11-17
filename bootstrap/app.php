<?php

use App\Http\Middleware\EnsureEventDuty;
use App\Http\Middleware\EnsureOrganizationAccess;
use App\Http\Middleware\EnsureOrganizationApproved;
use App\Http\Middleware\EnsureProfileComplete;
use App\Http\Middleware\EnsureUserHasRole;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SetAuthGuard;
use App\Http\Middleware\SetSecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withBroadcasting(__DIR__.'/../routes/channels.php', [
        'middleware' => ['web', 'role:student,organization,admin', 'profile.complete'],
    ])
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        // Trust reverse proxies (ngrok, Cloudflare, load balancers) so HTTPS
        // is detected correctly and asset URLs are not generated as http://.
        $middleware->trustProxies(at: '*');

        $middleware->validateCsrfTokens(except: [
            'login',
            'student/events/*',
        ]);

        $middleware->web(append: [
            HandleAppearance::class,
            SetAuthGuard::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
            SetSecurityHeaders::class,
        ]);

        $middleware->alias([
            'role' => EnsureUserHasRole::class,
            'profile.complete' => EnsureProfileComplete::class,
            'organization.access' => EnsureOrganizationAccess::class,
            'organization.approved' => EnsureOrganizationApproved::class,
            'event.duty' => EnsureEventDuty::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
