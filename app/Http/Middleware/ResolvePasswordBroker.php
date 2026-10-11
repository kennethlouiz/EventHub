<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolvePasswordBroker
{
    /**
     * Select the password broker for Fortify's forgot/reset password routes.
     * Students sign in with Google only, so resets target organizations,
     * falling back to admins when the email belongs to an admin account.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->routeIs('password.email', 'password.update')) {
            $email = strtolower(trim((string) $request->input('email')));

            $isAdminEmail = $email !== '' && Admin::where('email', $email)->exists();

            config(['fortify.passwords' => $isAdminEmail ? 'admins' : 'organizations']);
        }

        return $next($request);
    }
}
