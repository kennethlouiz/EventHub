<?php

namespace App\Http\Resources;

use App\Models\SportMatch;
use App\Support\AppDateTime;
use App\Support\LiveSportScore;
use App\Support\SportScoring\SportScoringEngine;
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
        $liveScore = app(LiveSportScore::class)->get($this->resource);

        return [
            'id' => $this->id,
            'round' => (int) $this->round,
            'phase' => $this->phase,
            'scheduled_at' => AppDateTime::toAppString($this->scheduled_at),
            'venue' => $this->venue,
            'status' => $this->status,
            'home_score' => $liveScore['home_score'] ?? $this->home_score,
            'away_score' => $liveScore['away_score'] ?? $this->away_score,
            'score_details' => $liveScore !== null ? $liveScore['score_details'] : $this->score_details,
            'score_display' => $liveScore !== null ? $liveScore['score_display'] : $this->scoreDisplay(),
            'scoring_profile' => $this->scoringProfile(),
            'direct_score_rules' => $this->sportEvent === null
                ? null
                : app(SportScoringEngine::class)->directScoreRules($this->sportEvent, $this->resource),
            'result_revision' => $this->resultRevision(),
            'sport_type' => $this->sportEvent?->sport_type,
            'division' => $this->score_details['division'] ?? $this->score_details['discipline'] ?? null,
            'result_type' => $this->result_type,
            'awarded_winner_team_id' => $this->awarded_winner_team_id,
            'bracket_key' => $this->bracket_key,
            'winner_to_match_id' => $this->winner_to_match_id,
            'winner_to_slot' => $this->winner_to_slot,
            'loser_to_match_id' => $this->loser_to_match_id,
            'loser_to_slot' => $this->loser_to_slot,
            'loser_slot_vacated' => $this->loserSlotVacated(),
            'home_team_id' => $this->home_team_id,
            'away_team_id' => $this->away_team_id,
            'home_team' => new SportTeamResource($this->whenLoaded('homeTeam')),
            'away_team' => new SportTeamResource($this->whenLoaded('awayTeam')),
            'winner_team_id' => $this->winnerTeamId(),
            'last_actor' => $this->lastActorPayload(),
        ];
    }
}
