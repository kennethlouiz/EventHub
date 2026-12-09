<?php

namespace Database\Factories;

use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Attendance>
 */
class AttendanceFactory extends Factory
{
    protected $model = Attendance::class;

    /**
     * Create a session under the resolved event ID. Tests overriding the session
     * must also align event/student registration and session timing when exercising
     * scanner or certificate eligibility; the factory does not establish those prerequisites.
     */
    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'attendance_session_id' => fn (array $attributes) => AttendanceSession::factory()->create([
                'event_id' => $attributes['event_id'],
            ])->id,
            'student_id' => Student::factory(),
            'checked_in_at' => fake()->dateTimeBetween('-1 month', 'now'),
            'method' => 'qr_code',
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
