<?php

namespace Database\Factories;

use App\Models\SportEvent;
use App\Models\SportTeam;
use App\Support\Departments;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SportTeam>
 */
class SportTeamFactory extends Factory
{
    protected $model = SportTeam::class;

    public function definition(): array
    {
        $department = fake()->randomElement(Departments::codes(true));

        return [
            'sport_event_id' => SportEvent::factory(),
            'name' => "{$department} Team",
            'department' => $department,
            'seed' => null,
            'qualification_status' => SportTeam::QUALIFICATION_PENDING,
        ];
    }
}
