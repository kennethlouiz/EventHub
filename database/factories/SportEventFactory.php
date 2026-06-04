<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\SportEvent;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SportEvent>
 */
class SportEventFactory extends Factory
{
    protected $model = SportEvent::class;

    private static array $sportTypes = ['Basketball', 'Volleyball', 'Badminton', 'Table Tennis', 'Chess', 'Sepak Takraw'];

    public function definition(): array
    {
        return [
            'event_id' => Event::factory()->sports(),
            'sport_type' => fake()->randomElement(self::$sportTypes),
            'format' => fake()->randomElement(['individual', 'team']),
        ];
    }

    public function team(): static
    {
        return $this->state(fn () => ['format' => 'team']);
    }

    public function individual(): static
    {
        return $this->state(fn () => ['format' => 'individual']);
    }
}
