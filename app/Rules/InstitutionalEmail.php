<?php

namespace App\Rules;

use App\Models\Organization;
use App\Models\Student;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Translation\PotentiallyTranslatedString;

class InstitutionalEmail implements ValidationRule
{
    /**
     * Set to true to temporarily allow @my.cspc.edu.ph for organization registrations.
     */
    public const ALLOW_STUDENT_DOMAIN_FOR_ORGS = true;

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
        $normalizedEmail = strtolower((string) $value);

        if ($this->role === 'organization') {
            $allowedDomains = self::ALLOW_STUDENT_DOMAIN_FOR_ORGS
                ? ['@cspc.edu.ph', '@my.cspc.edu.ph']
                : ['@cspc.edu.ph'];

            $hasValidDomain = false;
            foreach ($allowedDomains as $domain) {
                if (str_ends_with($normalizedEmail, $domain)) {
                    $hasValidDomain = true;
                    break;
                }
            }

            if (! $hasValidDomain) {
                $domainList = implode(' or ', $allowedDomains);
                $fail("The {$attribute} must use an institutional email address ({$domainList}) for organizations.");

                return;
            }

            // Check if this email is already registered to a student
            if (Student::where('email', $normalizedEmail)->exists()) {
                $fail('This email belongs to a registered student. Student accounts cannot register as an organization.');

                return;
            }

            // Check if this email is already registered to an organization
            if (Organization::where('email', $normalizedEmail)->exists()) {
                $fail('This email is already registered as an organization.');

                return;
            }
        } elseif ($this->role === 'student') {
            if (! str_ends_with($normalizedEmail, '@my.cspc.edu.ph')) {
                $fail("The {$attribute} must use an institutional email address (@my.cspc.edu.ph) for students.");

                return;
            }

            if (Organization::where('email', $normalizedEmail)->exists()) {
                $fail('This email is already registered as an organization.');

                return;
            }
        }
    }
}
