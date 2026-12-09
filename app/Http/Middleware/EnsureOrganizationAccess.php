<?php

namespace App\Http\Middleware;

use App\Exceptions\OfficerDutyDenied;
use App\Models\Event;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

class EnsureOrganizationAccess
{
    /**
     * Allow the organization guard, or a student officer in a workspace with the route duty.
     *
     * Organization logins must be approved. Student workspace membership is resolved
     * through OrganizationContext; duties are checked against the route mapping.
     * If a duty is missing on an event route, first verify event visibility before
     * raising OfficerDutyDenied. Event-specific collaborator grants are enforced by
     * the subsequent EnsureEventDuty layer.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (Auth::guard('organization')->check()) {
            $org = Auth::guard('organization')->user();
            if ($org->status !== 'approved') {
                return redirect()->route('organization.pending');
            }

            return $next($request);
        }

        if (! Auth::guard('student')->check()) {
            if ($this->isGuest()) {
                return redirect()->guest(route('login'));
            }

            abort(403, 'Unauthorized. You do not have the required role.');
        }

        if (! session()->has(OrganizationContext::SESSION_KEY)) {
            abort(403, 'Please enter an organization workspace from My Organization first.');
        }

        $context = app(OrganizationContext::class);
        $organization = $context->organization();

        $duty = OfficerDuties::forRoute($request->route()?->getName());
        if (in_array($request->route()?->getName(), ['organization.sports.edit', 'organization.sports.update'], true)
            && $context->hasDuty(OfficerDuties::EVENTS)) {
            $duty = OfficerDuties::EVENTS;
        }

        if ($duty !== null && ! $context->hasDuty($duty)) {
            $event = $request->route('event');
            if ($event instanceof Event) {
                Gate::forUser($organization)->authorize('view', $event);
            }

            throw new OfficerDutyDenied($duty, $event instanceof Event ? $event : null);
        }

        return $next($request);
    }

    private function isGuest(): bool
    {
        foreach (['admin', 'organization', 'student'] as $guard) {
            if (Auth::guard($guard)->check()) {
                return false;
            }
        }

        return true;
    }
}
