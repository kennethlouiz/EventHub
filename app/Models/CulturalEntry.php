<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CulturalEntry extends Model
{
    use HasFactory;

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
