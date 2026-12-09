<?php

namespace App\Models;

use App\Support\CspcIntramuralsRules;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Cultural contestant/declared-team entry with participation, score, and placing state.
 * Entry identity or participation changes reopen judged-category finalization; code
 * saving scoring/ranking changes separately owns their authorization and validation.
 */
class CulturalEntry extends Model
{
    use HasFactory;

    public const PARTICIPATION_PENDING = 'pending';

    public const PARTICIPATED = 'participated';

    public const DID_NOT_PARTICIPATE = 'did_not_participate';

    protected $attributes = ['participation_status' => self::PARTICIPATION_PENDING];

    protected $fillable = [
        'cultural_event_id',
        'competition_team_id',
        'department',
        'contestant_name',
        'entry_number',
        'materials_submitted',
        'deductions',
        'deduction_details',
        'quiz_scores',
        'final_score',
        'rank',
        'notes',
        'participation_status',
    ];

    protected function casts(): array
    {
        return [
            'entry_number' => 'integer',
            'materials_submitted' => 'boolean',
            'deductions' => 'decimal:2',
            'deduction_details' => 'array',
            'quiz_scores' => 'array',
            'final_score' => 'decimal:2',
            'rank' => 'integer',
        ];
    }

    /**
     * Lock and reopen the judged category when entry identity/participation changes.
     * Nonparticipating entries lose their rank. save() supplies the transaction so
     * this hook's category lock and entry write share a transaction boundary.
     */
    protected static function booted(): void
    {
        static::saving(function (CulturalEntry $entry): void {
            if (! $entry->exists || $entry->isDirty(['participation_status', 'contestant_name', 'competition_team_id', 'department'])) {
                $category = CulturalEvent::query()->lockForUpdate()->find($entry->cultural_event_id);
                if ($category !== null && ! $category->isSwiss()) {
                    $category->update(['finalized_at' => null]);
                }
                if ($entry->participation_status !== self::PARTICIPATED) {
                    $entry->rank = null;
                }
            }
        });
    }

    public function save(array $options = []): bool
    {
        return $this->getConnection()->transaction(fn (): bool => parent::save($options));
    }

    /** Award podium/participation points only for confirmed participants in a finalized category. */
    public function resultPoints(CulturalEvent $category): int
    {
        if (! $category->isFinalized() || $this->participation_status !== self::PARTICIPATED) {
            return 0;
        }

        if ($this->rank !== null && $this->rank <= 3) {
            return CspcIntramuralsRules::getGeneralPoints($category->cultural_type, $this->rank, $category->placement_points);
        }

        return CspcIntramuralsRules::generalPointsTable($category->cultural_type, $category->placement_points)['participation'] ?? 0;
    }

    public function resultLabel(CulturalEvent $category): string
    {
        if ($this->participation_status === self::PARTICIPATION_PENDING) {
            return 'Pending confirmation';
        }
        if ($this->participation_status === self::DID_NOT_PARTICIPATE) {
            return 'Did not participate';
        }
        if (! $category->isFinalized()) {
            return 'Awaiting finalization';
        }

        return match ($this->rank) {
            1 => '1st Place',
            2 => '2nd Place',
            3 => '3rd Place',
            default => 'Participation',
        };
    }

    public function culturalEvent(): BelongsTo
    {
        return $this->belongsTo(CulturalEvent::class);
    }

    public function competitionTeam(): BelongsTo
    {
        return $this->belongsTo(CompetitionTeam::class);
    }

    public function scores(): HasMany
    {
        return $this->hasMany(CulturalScore::class);
    }

    public function students(): BelongsToMany
    {
        return $this->belongsToMany(Student::class, 'cultural_entry_student')->withTimestamps();
    }

    /**
     * Compute the final score minus entry-level deductions: the quiz total for Quiz Bowl, otherwise the average judge score.
     * Clamp to zero, round to two decimals, and persist final_score as a side effect.
     * Any quiz_scores total takes precedence. Without judge rows, retain a previously
     * stored final score rather than overwriting it with zero.
     */
    public function calculateFinalScore(): ?float
    {
        if (is_array($this->quiz_scores) && isset($this->quiz_scores['total'])) {
            $final = max(0, round((float) $this->quiz_scores['total'] - (float) $this->deductions, 2));
            $this->update(['final_score' => $final]);

            return $final;
        }

        $scores = $this->scores;
        if ($scores->isEmpty()) {
            return $this->final_score !== null ? (float) $this->final_score : null;
        }

        $averageJudgeScore = (float) $scores->avg('total_score');
        $deductions = (float) $this->deductions;

        $final = max(0, round($averageJudgeScore - $deductions, 2));
        $this->update(['final_score' => $final]);

        return $final;
    }
}
