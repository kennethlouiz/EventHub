<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\EventScheduleDay;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EventScheduleDay>
 */
class EventScheduleDayFactory extends Factory
{
    /**
     * Define the model's default state.
     * A generated day does not switch its parent event to specific_days or adjust
     * the parent's date range. Set those together in schedule-validation tests.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'date' => fake()->dateTimeBetween('+1 day', '+1 month')->format('Y-m-d'),
            'start_time' => '09:00',
            'end_time' => '17:00',
        ];
    }
}
