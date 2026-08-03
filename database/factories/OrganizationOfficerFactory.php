<?php

namespace Database\Factories;

use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OrganizationOfficer>
 */
class OrganizationOfficerFactory extends Factory
{
    protected $model = OrganizationOfficer::class;

    public function definition(): array
    {
        return [
            'organization_id' => Organization::factory(),
            'student_id' => Student::factory(),
            'position' => fake()->randomElement(['President', 'Vice President', 'Secretary', 'Treasurer', 'PRO']),
        ];
    }
}
