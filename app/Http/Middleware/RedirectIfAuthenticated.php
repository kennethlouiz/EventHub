<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class RedirectIfAuthenticated
{
    /**
     * Redirect the first authenticated supplied guard to its dashboard. With no
     * guards supplied, inspect the default guard and redirect authenticated users
     * to the root because no explicit role was selected.
     *
     * @param  Closure(Request): mixed  $next
     */
    public function handle(Request $request, Closure $next, string ...$guards): mixed
    {
        $guards = empty($guards) ? [null] : $guards;

        foreach ($guards as $guard) {
            if (Auth::guard($guard)->check()) {
                return match ($guard) {
                    'admin' => redirect('/admin/dashboard'),
                    'organization' => redirect('/organization/dashboard'),
                    'student' => redirect('/student/dashboard'),
                    default => redirect('/'),
                };
            }
        }

        return $next($request);
    }
}
