<?php

namespace App\Models;

use Database\Factories\CulturalEventFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CulturalEvent extends Model
{
    /** @use HasFactory<CulturalEventFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'cultural_type',
        'venue',
        'schedule',
        'max_slots',
        'rules_guidelines',
        'rubrics',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'max_slots' => 'integer',
            'rubrics' => 'array',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function entries(): HasMany
    {
        return $this->hasMany(CulturalEntry::class);
    }
}
