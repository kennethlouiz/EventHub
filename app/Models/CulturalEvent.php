<?php

namespace App\Models;

use Database\Factories\CulturalEventFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Judged cultural category or legacy Swiss owner within a parent event.
 * Rubrics and placement-point overrides belong to the category; entry participation
 * and results belong to CulturalEntry. Finalization gates championship point awards.
 */
class CulturalEvent extends Model
{
    /** @use HasFactory<CulturalEventFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'competition_format',
        'cultural_type',
        'venue',
        'schedule',
        'max_slots',
        'rules_guidelines',
        'rubrics',
        'placement_points',
        'finalized_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'max_slots' => 'integer',
            'rubrics' => 'array',
            'placement_points' => 'array',
            'finalized_at' => 'datetime',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function isSwiss(): bool
    {
        return $this->competition_format === 'swiss';
    }

    public function swissTournament(): HasOne
    {
        return $this->hasOne(SwissTournament::class);
    }

    public function entries(): HasMany
    {
        return $this->hasMany(CulturalEntry::class);
    }

    /** Use tournament state for legacy Swiss categories, otherwise the judged finalization timestamp. */
    public function isFinalized(): bool
    {
        return $this->isSwiss() ? $this->swissTournament?->status === 'finalized' : $this->finalized_at !== null;
    }
}
