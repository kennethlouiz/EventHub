<?php

namespace App\Models;

use Database\Factories\SportMatchFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SportMatch extends Model
{
    /** @use HasFactory<SportMatchFactory> */
    use HasFactory;

    public const STATUS_SCHEDULED = 'scheduled';

    public const STATUS_IN_PROGRESS = 'in_progress';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_CANCELLED = 'cancelled';

    /**
     * @var list<string>
     */
    public const STATUSES = [
        self::STATUS_SCHEDULED,
        self::STATUS_IN_PROGRESS,
        self::STATUS_COMPLETED,
        self::STATUS_CANCELLED,
    ];

    /**
     * @var list<string>
     */
    protected $fillable = [
        'sport_event_id',
        'home_team_id',
        'away_team_id',
        'round',
        'scheduled_at',
        'venue',
        'status',
        'home_score',
        'away_score',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'scheduled_at' => 'datetime',
            'round' => 'integer',
            'home_score' => 'integer',
            'away_score' => 'integer',
        ];
    }

    public function sportEvent(): BelongsTo
    {
        return $this->belongsTo(SportEvent::class);
    }

    public function homeTeam(): BelongsTo
    {
        return $this->belongsTo(SportTeam::class, 'home_team_id');
    }

    public function awayTeam(): BelongsTo
    {
        return $this->belongsTo(SportTeam::class, 'away_team_id');
    }

    public function winnerTeamId(): ?int
    {
        if ($this->status !== self::STATUS_COMPLETED) {
            return null;
        }

        if ($this->home_team_id !== null && $this->away_team_id === null) {
            return $this->home_team_id;
        }

        if ($this->away_team_id !== null && $this->home_team_id === null) {
            return $this->away_team_id;
        }

        if ($this->home_score === null || $this->away_score === null) {
            return null;
        }

        if ($this->home_score === $this->away_score) {
            return null;
        }

        return $this->home_score > $this->away_score
            ? $this->home_team_id
            : $this->away_team_id;
    }
}
