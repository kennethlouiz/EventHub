<?php

namespace Database\Factories;

use App\Models\Attendance;
use App\Models\Event;
use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Attendance>
 */
class AttendanceFactory extends Factory
{
    protected $model = Attendance::class;

    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'student_id' => Student::factory(),
            'checked_in_at' => fake()->dateTimeBetween('-1 month', 'now'),
            'method' => fake()->randomElement(['qr_code', 'manual']),
            'checked_in_by_type' => null,
            'checked_in_by_id' => null,
        ];
    }

    public function viaQrCode(): static
    {
        return $this->state(fn () => ['method' => 'qr_code']);
    }

    public function viaManual(): static
    {
        return $this->state(fn () => ['method' => 'manual']);
    }
}
