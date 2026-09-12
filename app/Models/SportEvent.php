<?php

namespace App\Models;

use Database\Factories\SportEventFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SportEvent extends Model
{
    /** @use HasFactory<SportEventFactory> */
    use HasFactory;

    protected $attributes = [
        'allow_draws' => true,
        'playoff_format' => 'none',
        'tie_breakers' => '["head_to_head","point_diff","points_for","wins","organizer_decision"]',
        'match_duration_minutes' => 60,
        'minimum_rest_minutes' => 30,
    ];

    public const TIE_BREAKERS = [
        'head_to_head',
        'point_diff',
        'points_for',
        'wins',
        'organizer_decision',
    ];

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'sport_type',
        'format',
        'sport_venue',
        'schedule',
        'officials',
        'bracket_format',
        'has_third_place_match',
        'allow_draws',
        'win_points',
        'draw_points',
        'loss_points',
        'tie_breakers',
        'playoff_format',
        'playoff_qualifiers',
        'schedule_start_time',
        'schedule_end_time',
        'match_duration_minutes',
        'minimum_rest_minutes',
        'schedule_venues',
        'qualification_finalized_at',
        'champion_team_id',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'allow_draws' => 'boolean',
            'has_third_place_match' => 'boolean',
            'playoff_qualifiers' => 'integer',
            'win_points' => 'integer',
            'draw_points' => 'integer',
            'loss_points' => 'integer',
            'tie_breakers' => 'array',
            'schedule_venues' => 'array',
            'match_duration_minutes' => 'integer',
            'minimum_rest_minutes' => 'integer',
            'qualification_finalized_at' => 'datetime',
            'champion_team_id' => 'integer',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function teams(): HasMany
    {
        return $this->hasMany(SportTeam::class);
    }

    public function matches(): HasMany
    {
        return $this->hasMany(SportMatch::class);
    }

    public function champion(): BelongsTo
    {
        return $this->belongsTo(SportTeam::class, 'champion_team_id');
    }

    public function protests(): HasMany
    {
        return $this->hasMany(CompetitionProtest::class);
    }

    public function hasPlayoffs(): bool
    {
        return $this->bracket_format === 'round_robin'
            && in_array($this->playoff_format, ['single_elimination', 'double_elimination'], true);
    }
}
