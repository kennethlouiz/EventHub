<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureProfileComplete
{
    /**
     * Redirect students and organizations with an incomplete profile to their
     * profile completion form. Admins and already-completed users pass through.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        foreach (['student', 'organization'] as $guard) {
            if (! Auth::guard($guard)->check()) {
                continue;
            }

            $user = Auth::guard($guard)->user();

            if (method_exists($user, 'hasCompletedProfile') && ! $user->hasCompletedProfile()) {
                return redirect()->route("{$guard}.profile.complete");
            }

            break;
        }

        return $next($request);
    }
}
