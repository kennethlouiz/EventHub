<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\RegistrationQuestion;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<RegistrationQuestion>
 */
class RegistrationQuestionFactory extends Factory
{
    protected $model = RegistrationQuestion::class;

    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'question_text' => fake()->sentence().'?',
            'type' => RegistrationQuestion::TYPE_TEXT,
            'options' => null,
            'is_required' => true,
            'order' => 0,
        ];
    }

    public function text(): static
    {
        return $this->state(fn () => [
            'type' => RegistrationQuestion::TYPE_TEXT,
            'options' => null,
        ]);
    }

    public function multipleChoice(?array $options = null): static
    {
        return $this->state(fn () => [
            'type' => RegistrationQuestion::TYPE_MULTIPLE_CHOICE,
            'options' => $options ?? ['Option A', 'Option B', 'Option C'],
        ]);
    }

    public function dropdown(?array $options = null): static
    {
        return $this->state(fn () => [
            'type' => RegistrationQuestion::TYPE_DROPDOWN,
            'options' => $options ?? ['Option A', 'Option B', 'Option C'],
        ]);
    }

    public function checkbox(?array $options = null): static
    {
        return $this->state(fn () => [
            'type' => RegistrationQuestion::TYPE_CHECKBOX,
            'options' => $options ?? ['Option A', 'Option B', 'Option C'],
        ]);
    }

    public function optional(): static
    {
        return $this->state(fn () => [
            'is_required' => false,
        ]);
    }
}
