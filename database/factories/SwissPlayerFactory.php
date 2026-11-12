<?php

namespace Database\Factories;

use App\Models\Student;
use App\Models\SwissPlayer;
use App\Models\SwissTournament;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<SwissPlayer> */
class SwissPlayerFactory extends Factory
{
    protected $model = SwissPlayer::class;

    public function definition(): array
    {
        return ['swiss_tournament_id' => SwissTournament::factory(), 'student_id' => Student::factory(), 'name' => fake()->name(), 'department' => 'CCS', 'seed' => 1, 'withdrawn' => false];
    }
}
