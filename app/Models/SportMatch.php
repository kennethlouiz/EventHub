<?php

namespace App\Models;

use App\Concerns\HasLastActor;
use App\Support\SportScoring\SportScoringEngine;
use Database\Factories\SportMatchFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Match result and its directed winner/loser feeds in a sport's fixture graph.
 * Scores are integers; profile-specific score_details retain sets, rounds, boards,
 * metrics, or series data. Results/advancement services coordinate updates rather
 * than an automatic model save hook.
 */
class SportMatch extends Model
{
    /** @use HasFactory<SportMatchFactory> */
    use HasFactory, HasLastActor;

    protected $attributes = [
        'phase' => self::PHASE_MAIN,
        'result_type' => self::RESULT_NORMAL,
    ];

    public const STATUS_SCHEDULED = 'scheduled';

    public const STATUS_IN_PROGRESS = 'in_progress';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_CANCELLED = 'cancelled';

    public const PHASE_MAIN = 'main';

    public const PHASE_ROUND_ROBIN = 'round_robin';

    public const PHASE_WINNERS_BRACKET = 'winners_bracket';

    public const PHASE_LOSERS_BRACKET = 'losers_bracket';

    public const PHASE_GRAND_FINAL = 'grand_final';

    public const PHASE_GRAND_FINAL_RESET = 'grand_final_reset';

    public const PHASE_THIRD_PLACE = 'third_place';

    public const RESULT_NORMAL = 'normal';

    public const RESULT_FORFEIT = 'forfeit';

    public const RESULT_BYE = 'bye';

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
    public const PHASES = [
        self::PHASE_MAIN,
        self::PHASE_ROUND_ROBIN,
        self::PHASE_WINNERS_BRACKET,
        self::PHASE_LOSERS_BRACKET,
        self::PHASE_GRAND_FINAL,
        self::PHASE_GRAND_FINAL_RESET,
        self::PHASE_THIRD_PLACE,
    ];

    /**
     * @var list<string>
     */
    public const RESULT_TYPES = [
        self::RESULT_NORMAL,
        self::RESULT_FORFEIT,
        self::RESULT_BYE,
    ];

    /**
     * @var list<string>
     */
    protected $fillable = [
        'sport_event_id',
        'home_team_id',
        'away_team_id',
        'round',
        'phase',
        'scheduled_at',
        'venue',
        'status',
        'home_score',
        'away_score',
        'result_type',
        'awarded_winner_team_id',
        'bracket_key',
        'winner_to_match_id',
        'winner_to_slot',
        'loser_to_match_id',
        'loser_to_slot',
        'score_details',
    ];

    public function scopeInTournamentOrder(Builder $query): void
    {
        $query->orderBy('round')
            ->orderByRaw("
                CASE phase
                    WHEN 'round_robin' THEN 1
                    WHEN 'main' THEN 1
                    WHEN 'winners_bracket' THEN 2
                    WHEN 'losers_bracket' THEN 3
                    WHEN 'third_place' THEN 4
                    WHEN 'grand_final' THEN 5
                    WHEN 'grand_final_reset' THEN 6
                    ELSE 99
                END ASC
            ")
            ->orderBy('id');
    }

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
            'score_details' => 'array',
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

    public function awardedWinnerTeam(): BelongsTo
    {
        return $this->belongsTo(SportTeam::class, 'awarded_winner_team_id');
    }

    /**
     * Resolve only completed outcomes: explicit award, single populated side, exact
     * chess board points, then scalar scores. Null represents unfinished/tied results;
     * rounded chess storage scores must not override fractional board winners.
     */
    public function winnerTeamId(): ?int
    {
        if ($this->status !== self::STATUS_COMPLETED) {
            return null;
        }

        if ($this->awarded_winner_team_id !== null) {
            return $this->awarded_winner_team_id;
        }

        if ($this->home_team_id !== null && $this->away_team_id === null) {
            return $this->home_team_id;
        }

        if ($this->away_team_id !== null && $this->home_team_id === null) {
            return $this->away_team_id;
        }

        if (is_array($this->score_details)) {
            $boardSummary = SportScoringEngine::chessBoardPoints($this->score_details);
            if ($boardSummary !== null) {
                if (abs($boardSummary['home'] - $boardSummary['away']) < 0.001) {
                    return null;
                }

                return $boardSummary['home'] > $boardSummary['away']
                    ? $this->home_team_id
                    : $this->away_team_id;
            }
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

    /** Hash result-bearing attributes for stale-edit detection; schedule fields are excluded. */
    public function resultRevision(): string
    {
        return hash('sha256', json_encode($this->only([
            'id',
            'home_team_id',
            'away_team_id',
            'status',
            'home_score',
            'away_score',
            'result_type',
            'awarded_winner_team_id',
            'score_details',
        ]), JSON_THROW_ON_ERROR));
    }

    public function loserTeamId(): ?int
    {
        $winnerId = $this->winnerTeamId();

        if ($winnerId === null || $this->home_team_id === null || $this->away_team_id === null) {
            return null;
        }

        return $winnerId === $this->home_team_id
            ? $this->away_team_id
            : $this->home_team_id;
    }

    /** A forfeiting withdrawn loser does not enter its configured losers-bracket feed. */
    public function loserSlotVacated(): bool
    {
        if ($this->loser_to_match_id === null || $this->result_type !== self::RESULT_FORFEIT) {
            return false;
        }

        $loserId = $this->loserTeamId();
        if ($loserId === null) {
            return false;
        }

        $loser = $loserId === $this->home_team_id ? $this->homeTeam : $this->awayTeam;

        return $loser?->isWithdrawn() ?? false;
    }

    /** Cancelled bye/forfeit outcomes represent a known vacant feed rather than an unresolved game. */
    public function hasNoAdvancingParticipant(): bool
    {
        return $this->status === self::STATUS_CANCELLED
            && in_array($this->result_type, [self::RESULT_FORFEIT, self::RESULT_BYE], true);
    }

    public function isPlayoff(): bool
    {
        return in_array($this->phase, [
            self::PHASE_WINNERS_BRACKET,
            self::PHASE_LOSERS_BRACKET,
            self::PHASE_GRAND_FINAL,
            self::PHASE_GRAND_FINAL_RESET,
            self::PHASE_THIRD_PLACE,
        ], true);
    }

    public function scoringProfile(): string
    {
        return app(SportScoringEngine::class)
            ->resolveProfile($this->sportEvent?->sport_type);
    }

    public function scoreDisplay(): ?string
    {
        return app(SportScoringEngine::class)->formatScore(
            $this->sportEvent?->sport_type,
            $this->home_score,
            $this->away_score,
            $this->score_details,
        );
    }
}
