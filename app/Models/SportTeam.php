<?php

namespace App\Models;

use App\Concerns\HasLastActor;
use App\Support\PublicStoragePath;
use Database\Factories\SportTeamFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Category entrant representing a team, individual, relay, or weight-class entry.
 * Disqualified is also the withdrawal state used by fixture advancement; eliminated
 * league entrants remain eligible for recorded matchups. Declared-team logos take
 * precedence over this entrant's own logo.
 */
class SportTeam extends Model
{
    /** @use HasFactory<SportTeamFactory> */
    use HasFactory, HasLastActor;

    public const QUALIFICATION_PENDING = 'pending';

    public const QUALIFICATION_QUALIFIED = 'qualified';

    public const QUALIFICATION_ELIMINATED = 'eliminated';

    public const QUALIFICATION_DISQUALIFIED = 'disqualified';

    public const QUALIFICATION_STATUSES = [
        self::QUALIFICATION_PENDING,
        self::QUALIFICATION_QUALIFIED,
        self::QUALIFICATION_ELIMINATED,
        self::QUALIFICATION_DISQUALIFIED,
    ];

    protected $attributes = [
        'qualification_status' => self::QUALIFICATION_PENDING,
    ];

    /**
     * @var list<string>
     */
    protected $fillable = [
        'sport_event_id',
        'competition_team_id',
        'name',
        'logo_path',
        'department',
        'seed',
        'qualification_status',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'seed' => 'integer',
        ];
    }

    public function isWithdrawn(): bool
    {
        return $this->qualification_status === self::QUALIFICATION_DISQUALIFIED;
    }

    /** Exclude withdrawal/disqualification only; roster completeness is checked by callers. */
    public function scopeEligibleForMatchups(Builder $query): void
    {
        $query->where('qualification_status', '!=', self::QUALIFICATION_DISQUALIFIED);
    }

    public function sportEvent(): BelongsTo
    {
        return $this->belongsTo(SportEvent::class);
    }

    public function competitionTeam(): BelongsTo
    {
        return $this->belongsTo(CompetitionTeam::class);
    }

    public function effectiveLogoUrl(): ?string
    {
        $declaredLogo = $this->competition_team_id === null ? null : $this->competitionTeam?->logo_path;

        return PublicStoragePath::toUrl($declaredLogo) ?? PublicStoragePath::toUrl($this->logo_path);
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(SportTeamMember::class);
    }

    public function students(): BelongsToMany
    {
        return $this->belongsToMany(Student::class, 'sport_team_members');
    }

    public function matchesAsHome(): HasMany
    {
        return $this->hasMany(SportMatch::class, 'home_team_id');
    }

    public function matchesAsAway(): HasMany
    {
        return $this->hasMany(SportMatch::class, 'away_team_id');
    }
}
