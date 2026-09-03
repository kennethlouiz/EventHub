<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Translation\PotentiallyTranslatedString;

class InstitutionalEmail implements ValidationRule
{
    /**
     * Create a new rule instance.
     *
     * @param  string  $role  The user role: 'student' or 'organization'
     */
    public function __construct(private string $role) {}

    /**
     * Run the validation rule.
     *
     * @param  Closure(string): PotentiallyTranslatedString  $fail
     */
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $allowedDomains = match ($this->role) {
            'student' => '@my.cspc.edu.ph',
            'organization' => '@cspc.edu.ph',
            default => null,
        };

        if ($allowedDomains === null || ! str_ends_with($value, $allowedDomains)) {
            $fail("The {$attribute} must use an institutional email address ({$allowedDomains}) for {$this->role}s.");
        }
    }
}
