<?php

namespace App\Models;

use Database\Factories\EventScheduleDayFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One selected local-calendar day and start/end window for a specific-days event.
 * The immutable date is paired with clock-time strings interpreted by scheduling
 * services in the application timezone, rather than an independent UTC interval.
 */
class EventScheduleDay extends Model
{
    /** @use HasFactory<EventScheduleDayFactory> */
    use HasFactory;

    protected $fillable = ['date', 'start_time', 'end_time'];

    protected function casts(): array
    {
        return ['date' => 'immutable_date'];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
