<?php

namespace App\Concerns;

use Illuminate\Contracts\Validation\Rule;
use Illuminate\Validation\Rules\Password;

trait PasswordValidationRules
{
    /**
     * Require confirmation and the centrally configured Password::default() policy.
     * The 128-character maximum applies in every environment; policy complexity
     * may differ by environment according to the application's provider configuration.
     *
     * @return array<int, Rule|array<mixed>|string>
     */
    protected function passwordRules(): array
    {
        return ['required', 'string', Password::default(), 'max:128', 'confirmed'];
    }

    /**
     * Verify the current password against an explicit guard, or the active default guard.
     *
     * @return array<int, Rule|array<mixed>|string>
     */
    protected function currentPasswordRules(?string $guard = null): array
    {
        return ['required', 'string', 'max:128', 'current_password'.($guard ? ':'.$guard : '')];
    }
}
