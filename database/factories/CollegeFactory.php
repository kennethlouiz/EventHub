<?php

namespace Database\Factories;

use App\Models\College;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<College> */
class CollegeFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'code' => strtoupper(fake()->unique()->bothify('X????###')),
            'name' => fake()->unique()->sentence(4),
            'aliases' => [],
            'is_active' => true,
        ];
    }
}
