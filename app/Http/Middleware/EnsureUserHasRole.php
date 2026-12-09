<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    /**
     * @var list<string>
     */
    private const GUARDS = ['admin', 'organization', 'student'];

    /**
     * Handle an incoming request.
     *
     * Checks if the user is authenticated via one of the specified guards.
     * Guards map directly to roles: 'admin', 'organization', 'student'.
     *
     * Guests are redirected to login; authenticated users with the wrong role get 403.
     * Authorized responses receive no-store headers. This tests the named guards
     * directly and does not choose the request's default guard or validate workspace duties.
     *
     * @param  Closure(Request): (Response)  $next
     * @param  string  ...$roles  Guard/role names to allow (e.g., 'admin', 'student')
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        foreach ($roles as $role) {
            if (Auth::guard($role)->check()) {
                $response = $next($request);

                $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
                $response->headers->set('Pragma', 'no-cache');
                $response->headers->set('Expires', '0');

                return $response;
            }
        }

        if ($this->isGuest()) {
            return redirect()->guest(route('login'));
        }

        abort(403, 'Unauthorized. You do not have the required role.');
    }

    private function isGuest(): bool
    {
        foreach (self::GUARDS as $guard) {
            if (Auth::guard($guard)->check()) {
                return false;
            }
        }

        return true;
    }
}
