<?php

namespace App\Models;

use App\Support\CspcIntramuralsRules;
use Database\Factories\SportEventFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Sport category configuration, qualification state, scheduling limits, and champion.
 * League points are integers; match duration and participant rest are minutes.
 * Swiss categories use a separate tournament/roster, while bracket sports use teams
 * and matches. Services enforce format transitions and result-dependent edit limits.
 */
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
        'rules_guidelines',
        'format',
        'sport_venue',
        'schedule',
        'officials',
        'bracket_format',
        'has_third_place_match',
        'allow_draws',
        'win_points',
        'placement_points',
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
        'locked_disciplines',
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
            'placement_points' => 'array',
            'draw_points' => 'integer',
            'loss_points' => 'integer',
            'tie_breakers' => 'array',
            'schedule_venues' => 'array',
            'match_duration_minutes' => 'integer',
            'minimum_rest_minutes' => 'integer',
            'qualification_finalized_at' => 'datetime',
            'locked_disciplines' => 'array',
            'champion_team_id' => 'integer',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function isSwiss(): bool
    {
        return $this->bracket_format === 'swiss';
    }

    public function swissTournament(): HasOne
    {
        return $this->hasOne(SwissTournament::class);
    }

    public function teams(): HasMany
    {
        return $this->hasMany(SportTeam::class);
    }

    public function matches(): HasMany
    {
        return $this->hasMany(SportMatch::class);
    }

    public function athleticsResults(): HasMany
    {
        return $this->hasMany(AthleticsResult::class);
    }

    /**
     * Athletics disciplines or combat weight classes whose roster is frozen, keyed to ISO 8601 lock times.
     *
     * @return array<string, string>
     */
    public function lockedDisciplineTimes(): array
    {
        return $this->locked_disciplines ?? [];
    }

    public function isDisciplineLocked(?string $discipline): bool
    {
        return $discipline !== null && array_key_exists($discipline, $this->lockedDisciplineTimes());
    }

    /**
     * The lockable category ("100m", "63kg") a team entry belongs to, read from the "Name (100m)" suffix.
     */
    public static function disciplineOfTeamName(string $teamName): ?string
    {
        if (preg_match('/\(([^)]+)\)\s*$/', $teamName, $matches) !== 1) {
            return null;
        }

        $category = $matches[1];

        return array_key_exists($category, CspcIntramuralsRules::ATHLETICS_DISCIPLINES)
            || in_array($category, CspcIntramuralsRules::allWeightDivisions(), true)
            ? $category
            : null;
    }

    public function champion(): BelongsTo
    {
        return $this->belongsTo(SportTeam::class, 'champion_team_id');
    }

    public function hasPlayoffs(): bool
    {
        return $this->bracket_format === 'round_robin'
            && in_array($this->playoff_format, ['single_elimination', 'double_elimination'], true);
    }
}
