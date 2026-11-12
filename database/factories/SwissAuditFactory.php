<?php

namespace Database\Factories;

use App\Models\Organization;
use App\Models\SwissAudit;
use App\Models\SwissTournament;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<SwissAudit> */
class SwissAuditFactory extends Factory
{
    protected $model = SwissAudit::class;

    public function definition(): array
    {
        return ['swiss_tournament_id' => SwissTournament::factory(), 'action' => 'configuration_created', 'actor_type' => Organization::class, 'actor_id' => Organization::factory(), 'actor_name' => fake()->company(), 'before' => [], 'after' => []];
    }
}
