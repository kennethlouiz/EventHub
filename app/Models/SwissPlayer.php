<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Tournament roster identity with registration linkage and snapshotted display values.
 * Seeds are one-based initial order. Withdrawal excludes future drafts while retaining
 * previous pairings and points; the service prevents postpublication roster deletion.
 */
class SwissPlayer extends Model
{
    use HasFactory;

    protected $fillable = ['swiss_tournament_id', 'student_id', 'event_registration_id', 'name', 'department', 'seed', 'withdrawn'];

    protected function casts(): array
    {
        return ['seed' => 'integer', 'withdrawn' => 'boolean'];
    }

    public function tournament(): BelongsTo
    {
        return $this->belongsTo(SwissTournament::class, 'swiss_tournament_id');
    }
}
