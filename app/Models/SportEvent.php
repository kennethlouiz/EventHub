<?php

namespace App\Models;

use Database\Factories\SportEventFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SportEvent extends Model
{
    /** @use HasFactory<SportEventFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'sport_type',
        'format',
        'sport_venue',
        'schedule',
        'officials',
        'bracket_format',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function teams(): HasMany
    {
        return $this->hasMany(SportTeam::class);
    }

    public function matches(): HasMany
    {
        return $this->hasMany(SportMatch::class);
    }
}
