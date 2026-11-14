<?php

namespace App\Models;

use Database\Factories\EventScheduleDayFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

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
