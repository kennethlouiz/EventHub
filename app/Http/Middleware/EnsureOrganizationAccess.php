<?php

namespace App\Http\Middleware;

use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureOrganizationAccess
{
    /**
     * Allow the organization guard, or a student officer in a workspace with the route duty.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (Auth::guard('organization')->check()) {
            return $next($request);
        }

        if (! Auth::guard('student')->check()) {
            if ($this->isGuest()) {
                return redirect()->guest(route('login'));
            }

            abort(403, 'Unauthorized. You do not have the required role.');
        }

        if (! session()->has(OrganizationContext::SESSION_KEY)) {
            return redirect()->route('student.organizations.index')->with('toast_error', 'Please enter an organization workspace from My Organization first.');
        }

        $context = app(OrganizationContext::class);
        $context->organization();

        $duty = OfficerDuties::forRoute($request->route()?->getName());

        if ($duty !== null && ! $context->hasDuty($duty)) {
            $dutyLabel = OfficerDuties::LABELS[$duty] ?? $duty;
            $message = "Access Restricted: You are not assigned the '{$dutyLabel}' duty.";

            $previousUrl = url()->previous();
            $currentUrl = $request->fullUrl();

            if ($previousUrl === $currentUrl || empty($previousUrl)) {
                return redirect()->route('student.organizations.index')->with('toast_error', $message);
            }

            return back()->with('toast_error', $message);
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
