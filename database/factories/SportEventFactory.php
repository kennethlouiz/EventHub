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

    private static array $sportTypes = [
        "Basketball (Men's)",
        "Basketball (Women's)",
        "Volleyball (Men's)",
        "Volleyball (Women's)",
        "Badminton (Men's)",
        "Badminton (Women's)",
        "Table Tennis (Men's)",
        "Table Tennis (Women's)",
        "Lawn Tennis (Men's)",
        "Lawn Tennis (Women's)",
        "Chess (Men's)",
        "Chess (Women's)",
        "Taekwondo (Men's)",
        "Taekwondo (Women's)",
        "Arnis (Men's)",
        "Arnis (Women's)",
        "Athletics (Men's)",
        "Athletics (Women's)",
        'Mobile Legends: Bang Bang',
        'Call of Duty Mobile',
        'Call of Duty: Mobile',
        'E-Games (Mobile Legends: Bang Bang)',
        'E-Games (Call of Duty: Mobile)',
        'VALORANT',
        'Honor of Kings',
    ];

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
