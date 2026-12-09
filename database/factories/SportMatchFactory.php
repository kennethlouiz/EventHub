<?php

namespace Database\Factories;

use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SportMatch>
 */
class SportMatchFactory extends Factory
{
    protected $model = SportMatch::class;

    /**
     * Match and side-team factories have independent sport parents by default.
     * Supply aligned sport/team IDs for fixture, authorization, and scheduling tests.
     * completed() records scalar scores but does not invoke bracket advancement.
     */
    public function definition(): array
    {
        return [
            'sport_event_id' => SportEvent::factory(),
            'home_team_id' => SportTeam::factory(),
            'away_team_id' => SportTeam::factory(),
            'round' => 1,
            'phase' => SportMatch::PHASE_MAIN,
            'scheduled_at' => fake()->dateTimeBetween('+1 day', '+2 weeks'),
            'venue' => fake()->optional()->randomElement(['Court A', 'Court B', 'Main Gym']),
            'status' => SportMatch::STATUS_SCHEDULED,
            'home_score' => null,
            'away_score' => null,
            'result_type' => SportMatch::RESULT_NORMAL,
        ];
    }

    public function completed(int $homeScore = 10, int $awayScore = 8): static
    {
        return $this->state(fn () => [
            'status' => SportMatch::STATUS_COMPLETED,
            'home_score' => $homeScore,
            'away_score' => $awayScore,
        ]);
    }

    public function inProgress(int $homeScore = 0, int $awayScore = 0): static
    {
        return $this->state(fn () => [
            'status' => SportMatch::STATUS_IN_PROGRESS,
            'home_score' => $homeScore,
            'away_score' => $awayScore,
        ]);
    }
}
