<?php

namespace Database\Factories;

use App\Models\SportEvent;
use App\Models\SportTeam;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SportTeam>
 */
class SportTeamFactory extends Factory
{
    protected $model = SportTeam::class;

    private static array $departments = ['CEA', 'CHS', 'CCS', 'CTHBM', 'CTDE', 'CAS', 'BUHI'];

    public function definition(): array
    {
        $department = fake()->randomElement(self::$departments);

        return [
            'sport_event_id' => SportEvent::factory(),
            'name' => "{$department} Team",
            'department' => $department,
            'seed' => null,
            'qualification_status' => SportTeam::QUALIFICATION_PENDING,
        ];
    }
}
