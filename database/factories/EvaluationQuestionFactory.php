<?php

namespace Database\Factories;

use App\Models\EvaluationForm;
use App\Models\EvaluationQuestion;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EvaluationQuestion>
 */
class EvaluationQuestionFactory extends Factory
{
    protected $model = EvaluationQuestion::class;

    private static array $ratingQuestions = [
        'How would you rate the overall event?',
        'How would you rate the event organization?',
        'How satisfied are you with the venue?',
        'How relevant was the content to your interests?',
    ];

    private static array $textQuestions = [
        'What did you enjoy most about the event?',
        'What improvements would you suggest?',
        'Any additional comments?',
    ];

    public function definition(): array
    {
        return [
            'evaluation_form_id' => EvaluationForm::factory(),
            'question_text' => fake()->randomElement(self::$ratingQuestions),
            'type' => EvaluationQuestion::TYPE_RATING,
            'options' => null,
            'is_required' => true,
            'order' => 0,
        ];
    }

    public function rating(): static
    {
        return $this->state(fn () => [
            'type' => EvaluationQuestion::TYPE_RATING,
            'question_text' => fake()->randomElement(self::$ratingQuestions),
            'options' => null,
        ]);
    }

    public function text(): static
    {
        return $this->state(fn () => [
            'type' => EvaluationQuestion::TYPE_TEXT,
            'question_text' => fake()->randomElement(self::$textQuestions),
            'options' => null,
        ]);
    }

    public function multipleChoice(): static
    {
        return $this->state(fn () => [
            'type' => EvaluationQuestion::TYPE_MULTIPLE_CHOICE,
            'question_text' => 'Which part of the event was most valuable?',
            'options' => ['Speakers', 'Workshops', 'Networking', 'Venue'],
        ]);
    }
}
