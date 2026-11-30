<?php

namespace App\Models;

use Database\Factories\CulturalEventFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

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

    public function isFinalized(): bool
    {
        return $this->isSwiss() ? $this->swissTournament?->status === 'finalized' : $this->finalized_at !== null;
    }
}
