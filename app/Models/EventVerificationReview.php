<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * Event proposal review history with action, remarks, proposal path, and actor snapshot.
 * Proposal storage/access rules live in EventVerification; the polymorphic actor
 * relation may be unavailable later while actor_name retains the recorded label.
 */
class EventVerificationReview extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'action',
        'remarks',
        'proposal_path',
        'actor_type',
        'actor_id',
        'actor_name',
    ];

    /**
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * @return MorphTo<Model, $this>
     */
    public function actor(): MorphTo
    {
        return $this->morphTo();
    }
}
