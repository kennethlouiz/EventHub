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
            'allow_draws' => true,
            'win_points' => 3,
            'draw_points' => 1,
            'loss_points' => 0,
            'tie_breakers' => SportEvent::TIE_BREAKERS,
            'playoff_format' => 'none',
            'playoff_qualifiers' => null,
            'schedule_start_time' => null,
            'schedule_end_time' => null,
            'match_duration_minutes' => 60,
            'minimum_rest_minutes' => 30,
            'schedule_venues' => [],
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
