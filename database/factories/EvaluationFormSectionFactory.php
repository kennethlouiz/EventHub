<?php

namespace Database\Factories;

use App\Models\EvaluationForm;
use App\Models\EvaluationFormSection;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<EvaluationFormSection> */
class EvaluationFormSectionFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'evaluation_form_id' => EvaluationForm::factory(),
            'title' => fake()->sentence(3),
            'description' => fake()->sentence(),
            'order' => 0,
        ];
    }
}
