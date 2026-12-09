<?php

namespace Database\Factories;

use App\Models\Certificate;
use App\Models\Event;
use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Certificate>
 */
class CertificateFactory extends Factory
{
    protected $model = Certificate::class;

    /** Create issuance metadata only; no PDF, attendance, evaluation, or eligibility workflow runs. */
    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'student_id' => Student::factory(),
            'certificate_code' => strtoupper(Str::random(12)),
            'issued_at' => fake()->dateTimeBetween('-1 month', 'now'),
            'file_path' => null,
        ];
    }
}
