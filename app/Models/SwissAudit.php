<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * Service-written Swiss action history with actor snapshots, reason, and before/after payloads.
 * These records document mutations; the model itself does not enforce append-only access.
 */
class SwissAudit extends Model
{
    use HasFactory;

    protected $fillable = ['swiss_tournament_id', 'action', 'actor_type', 'actor_id', 'actor_name', 'reason', 'before', 'after'];

    protected function casts(): array
    {
        return ['before' => 'array', 'after' => 'array'];
    }
}
