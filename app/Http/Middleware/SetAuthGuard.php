<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class SetAuthGuard
{
    /**
     * Detect which guard the current user is authenticated with
     * and set it as the default guard. This ensures $request->user()
     * returns the correct model across all controllers.
     */
    public function handle(Request $request, Closure $next): Response
    {
        foreach (['admin', 'organization', 'student'] as $guard) {
            if (Auth::guard($guard)->check()) {
                Auth::shouldUse($guard);
                break;
            }
        }

        return $next($request);
    }
}
