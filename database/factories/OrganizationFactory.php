<?php

namespace Database\Factories;

use App\Models\Organization;
use App\Support\Departments;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<Organization>
 */
class OrganizationFactory extends Factory
{
    protected $model = Organization::class;

    protected static ?string $password;

    /**
     * Define the model's default state.
     * Defaults to approved, email-verified, profile-complete college affiliation and
     * requires active catalog colleges. Use pending/incompleteProfile/institutional
     * states to exercise those gates rather than assuming registration defaults.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $departments = Departments::codes(true);
        $orgName = fake()->company();

        return [
            'name' => $orgName,
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'profile_completed_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
            'department' => fake()->randomElement($departments),
            'affiliation_type' => Organization::AFFILIATION_COLLEGE,
            'acronym' => strtoupper(Str::substr($orgName, 0, 3)),
            'description' => fake()->sentence(),
            'office_location' => fake()->randomElement(['Student Center Rm 204', 'Academic Building III Rm 102', 'OSAS Hub Desk 3', null]),
            'logo' => null,
            'status' => 'approved',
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
     * Indicate that the organization has not completed its profile.
     */
    public function incompleteProfile(): static
    {
        return $this->state(fn (array $attributes) => [
            'profile_completed_at' => null,
        ]);
    }

    /**
     * Set the organization status to pending.
     */
    public function pending(): static
    {
        return $this->state(fn () => [
            'status' => 'pending',
        ]);
    }

    public function institutional(): static
    {
        return $this->state(fn () => [
            'affiliation_type' => Organization::AFFILIATION_INSTITUTIONAL,
            'department' => null,
        ]);
    }

    /**
     * Populate a historical Google-linked account state; current organization OAuth is disabled.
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
