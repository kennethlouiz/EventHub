<?php

namespace App\Models;

use Database\Factories\AthleticsResultFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One athlete's (or relay team's) result in a single athletics discipline.
 * Marks use seconds for track and metres for field disciplines; relay results omit
 * an individual member reference. DNS earns no points; DNF/no-mark may earn participation.
 */
class AthleticsResult extends Model
{
    /** @use HasFactory<AthleticsResultFactory> */
    use HasFactory;

    public const STATUS_FINISHED = 'finished';

    public const STATUS_DID_NOT_FINISH = 'dnf';

    public const STATUS_NO_MARK = 'nm';

    public const STATUS_DID_NOT_START = 'dns';

    public const STATUSES = [
        self::STATUS_FINISHED,
        self::STATUS_DID_NOT_FINISH,
        self::STATUS_NO_MARK,
        self::STATUS_DID_NOT_START,
    ];

    /**
     * @var list<string>
     */
    protected $fillable = [
        'sport_event_id',
        'sport_team_id',
        'sport_team_member_id',
        'discipline',
        'status',
        'place',
        'mark',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'place' => 'integer',
            'mark' => 'float',
        ];
    }

    public function sportEvent(): BelongsTo
    {
        return $this->belongsTo(SportEvent::class);
    }

    public function team(): BelongsTo
    {
        return $this->belongsTo(SportTeam::class, 'sport_team_id');
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(SportTeamMember::class, 'sport_team_member_id');
    }

    /**
     * Athletes who started the discipline "competed" and earn at least participation points.
     */
    public function hasCompeted(): bool
    {
        return $this->status !== self::STATUS_DID_NOT_START;
    }
}
