<?php

namespace Database\Factories;

use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<Student>
 */
class StudentFactory extends Factory
{
    protected $model = Student::class;

    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $departments = ['CEA', 'CHS', 'CCS', 'CTHBM', 'CTDE', 'CAS', 'BUHI'];

        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'profile_completed_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
            'department' => fake()->randomElement($departments),
            'student_number' => fake()->numerify('####-####'),
            'year_level' => fake()->randomElement(['1st', '2nd', '3rd', '4th']),
            'section' => fake()->randomElement(['A', 'B', 'C']),
            'course' => fake()->randomElement(['BSCS', 'BSIT', 'BSN', 'BSCE']),
            'google_id' => null,
            'avatar' => null,
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ];
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }

    /**
     * Indicate that the student has not completed their profile.
     */
    public function incompleteProfile(): static
    {
        return $this->state(fn (array $attributes) => [
            'profile_completed_at' => null,
        ]);
    }

    /**
     * Indicate that the user signed up with Google.
     */
    public function withGoogle(): static
    {
        return $this->state(fn (array $attributes) => [
            'google_id' => fake()->unique()->numerify('####################'),
            'avatar' => fake()->imageUrl(96, 96, 'people'),
            'password' => null,
        ]);
    }

    /**
     * Indicate that the user has two-factor authentication configured.
     */
    public function withTwoFactor(): static
    {
        return $this->state(fn (array $attributes) => [
            'two_factor_secret' => encrypt('secret'),
            'two_factor_recovery_codes' => encrypt(json_encode(['recovery-code-1'])),
            'two_factor_confirmed_at' => now(),
        ]);
    }
}
