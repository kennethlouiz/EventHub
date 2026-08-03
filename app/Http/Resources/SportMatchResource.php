<?php

namespace App\Http\Resources;

use App\Models\SportMatch;
use App\Support\AppDateTime;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin SportMatch
 */
class SportMatchResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'round' => (int) $this->round,
            'scheduled_at' => AppDateTime::toAppString($this->scheduled_at),
            'venue' => $this->venue,
            'status' => $this->status,
            'home_score' => $this->home_score,
            'away_score' => $this->away_score,
            'home_team_id' => $this->home_team_id,
            'away_team_id' => $this->away_team_id,
            'home_team' => new SportTeamResource($this->whenLoaded('homeTeam')),
            'away_team' => new SportTeamResource($this->whenLoaded('awayTeam')),
            'winner_team_id' => $this->winnerTeamId(),
        ];
    }
}
