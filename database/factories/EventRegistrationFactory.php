<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EventRegistration>
 */
class EventRegistrationFactory extends Factory
{
    protected $model = EventRegistration::class;

    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'student_id' => Student::factory(),
            'status' => 'registered',
            'registered_at' => fake()->dateTimeBetween('-1 month', 'now'),
        ];
    }

    public function waitlisted(): static
    {
        return $this->state(fn () => ['status' => 'waitlisted']);
    }

    public function cancelled(): static
    {
        return $this->state(fn () => ['status' => 'cancelled']);
    }

    public function feePaid(): static
    {
        return $this->state(fn () => ['fee_paid_at' => now()]);
    }
}
