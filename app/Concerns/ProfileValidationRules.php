<?php

namespace App\Concerns;

use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

/**
 * Shared name/email rules using the authenticated guard's account table for uniqueness.
 * Unauthenticated use falls back to students; uniqueness is table-local, not a check
 * across every account role or an institutional-domain restriction.
 */
trait ProfileValidationRules
{
    /**
     * Get the validation rules used to validate user profiles.
     *
     * @return array<string, array<int, \Illuminate\Contracts\Validation\Rule|array<mixed>|string>>
     */
    protected function profileRules(?int $userId = null): array
    {
        return [
            'name' => $this->nameRules(),
            'email' => $this->emailRules($userId),
        ];
    }

    /**
     * Get the validation rules used to validate user names.
     *
     * @return array<int, \Illuminate\Contracts\Validation\Rule|array<mixed>|string>
     */
    protected function nameRules(): array
    {
        return ['required', 'string', 'max:255'];
    }

    /**
     * Get the validation rules used to validate user emails.
     *
     * @return array<int, \Illuminate\Contracts\Validation\Rule|array<mixed>|string>
     */
    protected function emailRules(?int $userId = null): array
    {
        // Determine the correct table for uniqueness based on the current guard
        $table = $this->resolveUserTable();

        return [
            'required',
            'string',
            'email',
            'max:255',
            $userId === null
                ? Rule::unique($table)
                : Rule::unique($table)->ignore($userId),
        ];
    }

    /**
     * Resolve the correct database table for the authenticated user.
     */
    private function resolveUserTable(): string
    {
        foreach (['admin', 'organization', 'student'] as $guard) {
            if (Auth::guard($guard)->check()) {
                return Auth::guard($guard)->user()->getTable();
            }
        }

        return 'students';
    }
}
