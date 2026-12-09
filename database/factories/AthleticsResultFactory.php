<?php

namespace Database\Factories;

use App\Models\AthleticsResult;
use App\Models\SportEvent;
use App\Models\SportTeam;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AthleticsResult>
 */
class AthleticsResultFactory extends Factory
{
    protected $model = AthleticsResult::class;

    /**
     * Default event and team factories are independent. Override/recycle the owning
     * sport and roster member for normalizer tests; the default 100m row has no
     * athlete-member reference and does not pass entry validation by itself.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'sport_event_id' => SportEvent::factory(),
            'sport_team_id' => SportTeam::factory(),
            'sport_team_member_id' => null,
            'discipline' => '100m',
            'status' => AthleticsResult::STATUS_FINISHED,
            'place' => 1,
            'mark' => null,
        ];
    }

    public function placed(int $place): static
    {
        return $this->state(fn (): array => [
            'status' => AthleticsResult::STATUS_FINISHED,
            'place' => $place,
        ]);
    }

    public function withStatus(string $status): static
    {
        return $this->state(fn (): array => [
            'status' => $status,
            'place' => null,
            'mark' => null,
        ]);
    }
}
