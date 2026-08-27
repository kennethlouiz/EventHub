<?php

namespace App\Concerns;

use App\Support\OrganizationContext;
use Illuminate\Support\Facades\Auth;

trait AuthorizesOrganizationTools
{
    public function authorize(): bool
    {
        return Auth::guard('organization')->check()
            || (Auth::guard('student')->check() && session()->has(OrganizationContext::SESSION_KEY));
    }
}
