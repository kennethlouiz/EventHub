<?php

namespace Database\Factories;

use App\Models\CulturalEvent;
use App\Models\SwissTournament;
use App\Support\SwissConfiguration;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<SwissTournament> */
class SwissTournamentFactory extends Factory
{
    protected $model = SwissTournament::class;

    public function definition(): array
    {
        return ['cultural_event_id' => CulturalEvent::factory()->state(['competition_format' => 'swiss']), 'configuration' => [...SwissConfiguration::defaults(), 'max_players' => 32], 'revision' => 0, 'status' => 'setup'];
    }
}
