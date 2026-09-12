<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CompetitionTeam extends Model
{
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'name',
        'code',
        'color',
        'department',
        'logo_path',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function sportTeams(): HasMany
    {
        return $this->hasMany(SportTeam::class);
    }

    public function culturalEntries(): HasMany
    {
        return $this->hasMany(CulturalEntry::class);
    }
}
