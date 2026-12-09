<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Validation\ValidationException;

/**
 * Campus Swiss aggregate owned by exactly one sport or legacy cultural category.
 * Configuration stores decimal point strings; revision is the optimistic-write token
 * consumed under locks by SwissTournamentService. Rounds/audits preserve publication history.
 */
class SwissTournament extends Model
{
    use HasFactory;

    protected $fillable = ['cultural_event_id', 'sport_event_id', 'configuration', 'status', 'revision', 'tie_decisions', 'finalized_at', 'finish_reason'];

    protected function casts(): array
    {
        return ['configuration' => 'array', 'tie_decisions' => 'array', 'revision' => 'integer', 'finalized_at' => 'datetime'];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(CulturalEvent::class, 'cultural_event_id');
    }

    /** Reject saves with both owner references populated or both missing. */
    protected static function booted(): void
    {
        static::saving(function (self $tournament): void {
            if (($tournament->sport_event_id === null) === ($tournament->cultural_event_id === null)) {
                throw ValidationException::withMessages(['swiss' => 'A Swiss tournament must have exactly one sport or legacy cultural owner.']);
            }
        });
    }

    public function sportEvent(): BelongsTo
    {
        return $this->belongsTo(SportEvent::class);
    }

    public function owner(): SportEvent|CulturalEvent
    {
        return $this->sport_event_id !== null ? $this->sportEvent : $this->category;
    }

    public function players(): HasMany
    {
        return $this->hasMany(SwissPlayer::class)->orderBy('seed')->orderBy('id');
    }

    public function rounds(): HasMany
    {
        return $this->hasMany(SwissRound::class)->orderBy('number');
    }

    public function audits(): HasMany
    {
        return $this->hasMany(SwissAudit::class)->latest('id');
    }

    public function hasRecords(): bool
    {
        return $this->players()->exists() || $this->rounds()->exists();
    }

    /** Publication history remains locked even when a published round's status becomes completed. */
    public function hasPublishedRounds(): bool
    {
        return $this->rounds()->whereNotNull('published_at')->exists();
    }
}
