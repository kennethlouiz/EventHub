<?php

namespace Database\Factories;

use App\Models\AcademicProgram;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * Creates a program without college offerings; tests selecting it must attach an active offering.
 *
 * @extends Factory<AcademicProgram>
 */
class AcademicProgramFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'code' => strtoupper(fake()->unique()->bothify('X????###')),
            'name' => fake()->unique()->sentence(4),
            'aliases' => [],
            'is_active' => true,
            'year_levels' => ['1st', '2nd', '3rd', '4th'],
            'sections' => ['A', 'B', 'C', 'D'],
        ];
    }
}
