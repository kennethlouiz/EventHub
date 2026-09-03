<?php

namespace Database\Factories;

use App\Models\EvaluationForm;
use App\Models\EvaluationResponse;
use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EvaluationResponse>
 */
class EvaluationResponseFactory extends Factory
{
    protected $model = EvaluationResponse::class;

    public function definition(): array
    {
        return [
            'evaluation_form_id' => EvaluationForm::factory(),
            'student_id' => Student::factory(),
            'submitted_at' => fake()->dateTimeBetween('-1 month', 'now'),
        ];
    }
}
