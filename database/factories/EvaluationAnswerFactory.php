<?php

namespace Database\Factories;

use App\Models\EvaluationAnswer;
use App\Models\EvaluationQuestion;
use App\Models\EvaluationResponse;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EvaluationAnswer>
 */
class EvaluationAnswerFactory extends Factory
{
    protected $model = EvaluationAnswer::class;

    /**
     * Response/question factories create independent forms by default. Tests of
     * submissions or reporting must align both with the same evaluation form.
     */
    public function definition(): array
    {
        return [
            'evaluation_response_id' => EvaluationResponse::factory(),
            'evaluation_question_id' => EvaluationQuestion::factory(),
            'answer_text' => null,
            'answer_rating' => fake()->numberBetween(1, 5),
        ];
    }

    public function textAnswer(): static
    {
        return $this->state(fn () => [
            'answer_text' => fake()->sentence(),
            'answer_rating' => null,
        ]);
    }

    public function ratingAnswer(): static
    {
        return $this->state(fn () => [
            'answer_text' => null,
            'answer_rating' => fake()->numberBetween(1, 5),
        ]);
    }
}
