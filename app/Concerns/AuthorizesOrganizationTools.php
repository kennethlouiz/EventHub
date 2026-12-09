<?php

namespace App\Concerns;

use App\Support\OrganizationContext;
use Illuminate\Support\Facades\Auth;

/**
 * Form Request prerequisite for organization accounts or students with a selected workspace.
 * Session selection alone is insufficient authorization: organization access middleware
 * must validate current membership, and event policies/duty checks enforce the target tool.
 */
trait AuthorizesOrganizationTools
{
    public function authorize(): bool
    {
        return Auth::guard('organization')->check()
            || (Auth::guard('student')->check() && session()->has(OrganizationContext::SESSION_KEY));
    }
}
