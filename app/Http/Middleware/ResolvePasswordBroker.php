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
     * Normalize the submitted email for lookup and select admins when it exists
     * there; otherwise use organizations. There is no student password broker path,
     * including for the test-domain student credential exception in LoginController.
     * The selected broker changes Fortify configuration for the current request.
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
