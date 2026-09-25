<?php

namespace Database\Factories;

use App\Http\Requests\Organization\StoreEventRequest;
use App\Models\CulturalEvent;
use App\Models\Event;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CulturalEvent>
 */
class CulturalEventFactory extends Factory
{
    protected $model = CulturalEvent::class;

    public function definition(): array
    {
        return [
            'event_id' => Event::factory()->competition()->state(['competition_kind' => 'cultural']),
            'cultural_type' => fake()->randomElement(StoreEventRequest::CULTURAL_TYPES),
            'venue' => fake()->optional()->randomElement([
                'CSPC Gymnasium',
                'CSPC Auditorium',
                'NCPS Field',
                'CSPC Library',
                'AVR Room',
            ]),
            'schedule' => fake()->optional()->paragraph(),
        ];
    }
}
