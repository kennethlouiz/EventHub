<?php

namespace App\Rules;

use App\Models\Organization;
use App\Models\Student;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Translation\PotentiallyTranslatedString;

class InstitutionalEmail implements ValidationRule
{
    public const STUDENT_DOMAIN = '@my.cspc.edu.ph';

    public const STUDENT_EMAIL_MESSAGE = 'Student accounts (@my.cspc.edu.ph) must sign in with Google.';

    /**
     * Create a new rule instance.
     *
     * @param  string  $role  The user role: 'student' or 'organization'
     */
    public function __construct(private string $role) {}

    /**
     * Determine whether the given email belongs to the student (Google-only) domain.
     */
    public static function isStudentEmail(?string $email): bool
    {
        return str_ends_with(strtolower(trim((string) $email)), self::STUDENT_DOMAIN);
    }

    /**
     * Run the validation rule.
     *
     * @param  Closure(string): PotentiallyTranslatedString  $fail
     */
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $normalizedEmail = strtolower((string) $value);

        if ($this->role === 'organization') {
            if (self::isStudentEmail($normalizedEmail)) {
                $fail(self::STUDENT_EMAIL_MESSAGE);

                return;
            }

            if (Student::where('email', $normalizedEmail)->exists()) {
                $fail('This email belongs to a registered student. Student accounts cannot register as an organization.');

                return;
            }

            if (Organization::where('email', $normalizedEmail)->exists()) {
                $fail('This email is already registered as an organization.');

                return;
            }

            return;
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
