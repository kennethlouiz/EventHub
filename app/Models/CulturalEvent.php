<?php

namespace App\Models;

use Database\Factories\CulturalEventFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CulturalEvent extends Model
{
    /** @use HasFactory<CulturalEventFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'cultural_type',
        'venue',
        'schedule',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
