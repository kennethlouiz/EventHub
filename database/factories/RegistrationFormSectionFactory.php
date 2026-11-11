<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\RegistrationFormSection;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<RegistrationFormSection> */
class RegistrationFormSectionFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'title' => fake()->sentence(3),
            'description' => fake()->sentence(),
            'order' => 0,
        ];
    }
}
