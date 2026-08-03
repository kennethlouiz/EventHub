<?php

namespace Database\Factories;

use App\Models\AttendanceSession;
use App\Models\Event;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AttendanceSession>
 */
class AttendanceSessionFactory extends Factory
{
    protected $model = AttendanceSession::class;

    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'name' => fake()->randomElement(['Morning', 'Noon', 'Afternoon']),
            'status' => AttendanceSession::STATUS_SCHEDULED,
            'opened_at' => null,
            'closed_at' => null,
            'sort_order' => 0,
        ];
    }

    public function open(): static
    {
        return $this->state(fn () => [
            'status' => AttendanceSession::STATUS_OPEN,
            'opened_at' => now(),
            'closed_at' => null,
        ]);
    }

    public function closed(): static
    {
        return $this->state(fn () => [
            'status' => AttendanceSession::STATUS_CLOSED,
            'opened_at' => now()->subHour(),
            'closed_at' => now(),
        ]);
    }
}
