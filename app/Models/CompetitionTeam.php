<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Parent-event declared team shared across sport entries and cultural contestants.
 * Code/department support tally identity fallbacks; name, colour, and logo supply
 * consistent presentation. Provisioning individual category entries is handled by
 * DeclaredTeamRosterService rather than automatic model events.
 */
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
