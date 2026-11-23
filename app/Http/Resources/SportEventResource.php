<?php

namespace App\Http\Resources;

use App\Models\SportEvent;
use App\Support\CspcIntramuralsRules;
use App\Support\SwissTournamentService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin SportEvent
 */
class SportEventResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'sport_type' => $this->sport_type,
            ...CspcIntramuralsRules::placementPointsData($this->sport_type, $this->placement_points),
            'format' => $this->format,
            'sport_venue' => $this->sport_venue,
            'schedule' => $this->schedule,
            'officials' => $this->officials,
            'bracket_format' => $this->bracket_format,
            'is_swiss' => $this->isSwiss(),
            'rules_guidelines' => $this->rules_guidelines,
            'swiss' => $this->isSwiss() && $this->swissTournament ? app(SwissTournamentService::class)->summary($this->swissTournament, ! $request->routeIs('student.*')) : null,
            'workspace_url' => $this->isSwiss() ? route($request->routeIs('student.*') ? 'student.events.tournament.swiss.show' : 'organization.events.tournament.swiss.show', [$this->event_id, $this->id]) : null,
            'has_third_place_match' => (bool) $this->has_third_place_match,
            'allow_draws' => $this->allow_draws,
            'win_points' => $this->win_points,
            'draw_points' => $this->draw_points,
            'loss_points' => $this->loss_points,
            'tie_breakers' => $this->tie_breakers ?? SportEvent::TIE_BREAKERS,
            'playoff_format' => $this->playoff_format,
            'playoff_qualifiers' => $this->playoff_qualifiers,
            'schedule_start_time' => $this->schedule_start_time,
            'schedule_end_time' => $this->schedule_end_time,
            'match_duration_minutes' => $this->match_duration_minutes,
            'minimum_rest_minutes' => $this->minimum_rest_minutes,
            'schedule_venues' => $this->schedule_venues ?? [],
            'qualification_finalized_at' => optional($this->qualification_finalized_at)->toIso8601String(),
            'champion_team_id' => $this->champion_team_id,
            'champion' => new SportTeamResource($this->whenLoaded('champion')),
            'teams_count' => $this->whenCounted('teams'),
            'matches_count' => $this->whenCounted('matches'),
        ];
    }
}
