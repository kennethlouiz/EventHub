<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Ordered draft/published/completed Swiss round with its pairing-time standings snapshot.
 * published_at distinguishes immutable publication history from replaceable drafts;
 * board ordering is local to this round, not a competition-wide match number.
 */
class SwissRound extends Model
{
    use HasFactory;

    protected $fillable = ['swiss_tournament_id', 'number', 'status', 'published_at', 'pairing_snapshot'];

    protected function casts(): array
    {
        return ['number' => 'integer', 'published_at' => 'datetime', 'pairing_snapshot' => 'array'];
    }

    public function tournament(): BelongsTo
    {
        return $this->belongsTo(SwissTournament::class, 'swiss_tournament_id');
    }

    public function pairings(): HasMany
    {
        return $this->hasMany(SwissPairing::class)->orderBy('board');
    }
}
