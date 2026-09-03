<?php

namespace Database\Factories;

use App\Models\EvaluationForm;
use App\Models\Event;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EvaluationForm>
 */
class EvaluationFormFactory extends Factory
{
    protected $model = EvaluationForm::class;

    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'title' => 'Event Evaluation Form',
            'description' => 'Please take a moment to share your feedback about this event.',
            'is_active' => true,
        ];
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['is_active' => false]);
    }
}
