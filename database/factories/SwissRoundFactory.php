<?php

namespace Database\Factories;

use App\Models\SwissRound;
use App\Models\SwissTournament;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<SwissRound> */
class SwissRoundFactory extends Factory
{
    protected $model = SwissRound::class;

    public function definition(): array
    {
        return ['swiss_tournament_id' => SwissTournament::factory(), 'number' => 1, 'status' => 'draft'];
    }
}
