<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\Student;
use Illuminate\Support\Facades\Validator;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Validate and create a newly registered user.
     *
     * Note: Registration is handled by App\Http\Controllers\Auth\RegisterController.
     * This retained action is not registered by FortifyServiceProvider. If explicitly
     * invoked, it validates the shared profile/password rules and creates a Student;
     * it does not perform Google identity verification or organization OTP registration.
     *
     * @param  array<string, string>  $input
     */
    public function create(array $input): Student
    {
        Validator::make($input, [
            ...$this->profileRules(),
            'password' => $this->passwordRules(),
        ])->validate();

        return Student::create([
            'name' => $input['name'],
            'email' => $input['email'],
            'password' => $input['password'],
        ]);
    }
}
