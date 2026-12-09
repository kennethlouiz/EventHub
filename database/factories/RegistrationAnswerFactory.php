<?php

namespace Database\Factories;

use App\Models\EventRegistration;
use App\Models\RegistrationAnswer;
use App\Models\RegistrationQuestion;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<RegistrationAnswer>
 */
class RegistrationAnswerFactory extends Factory
{
    protected $model = RegistrationAnswer::class;

    /** Align registration/question event IDs explicitly when testing valid form submissions. */
    public function definition(): array
    {
        return [
            'event_registration_id' => EventRegistration::factory(),
            'registration_question_id' => RegistrationQuestion::factory(),
            'answer_text' => fake()->sentence(),
        ];
    }
}
