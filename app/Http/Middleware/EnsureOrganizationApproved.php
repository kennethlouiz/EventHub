<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureOrganizationApproved
{
    /**
     * Ensure the authenticated organization is approved by the admin.
     * Pending or rejected organizations are redirected to their status notice screen.
     * Notice and logout routes pass through to avoid redirect loops. Other statuses
     * and non-organization guards pass unchanged; organization workspace access has
     * its own stricter approved-status check in EnsureOrganizationAccess.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (Auth::guard('organization')->check()) {
            $organization = Auth::guard('organization')->user();

            if ($organization->status === 'pending') {
                if ($request->routeIs('organization.pending') || $request->routeIs('logout')) {
                    return $next($request);
                }

                return redirect()->route('organization.pending');
            }

            if ($organization->status === 'rejected') {
                if ($request->routeIs('organization.pending') || $request->routeIs('logout')) {
                    return $next($request);
                }

                return redirect()->route('organization.pending');
            }
        }

        return $next($request);
    }
}
