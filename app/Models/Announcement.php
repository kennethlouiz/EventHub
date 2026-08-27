<?php

namespace App\Models;

use Database\Factories\AnnouncementFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Announcement extends Model
{
    /** @use HasFactory<AnnouncementFactory> */
    use HasFactory;

    protected $table = 'event_announcements';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'title',
        'body',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
