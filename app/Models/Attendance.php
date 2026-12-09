<?php

namespace App\Models;

use Database\Factories\AttendanceFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * One student's recorded check-in for an event attendance session.
 * Lateness is a stored status determined during scanning; this model does not
 * dynamically reclassify it when the session's timing changes.
 */
class Attendance extends Model
{
    /** @use HasFactory<AttendanceFactory> */
    use HasFactory;

    public const STATUS_CHECKED_IN = 'checked_in';

    public const STATUS_LATE = 'late';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'attendance_session_id',
        'student_id',
        'checked_in_at',
        'status',
        'method',
        'checked_in_by_type',
        'checked_in_by_id',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'checked_in_at' => 'datetime',
        ];
    }

    public function isLate(): bool
    {
        return $this->status === self::STATUS_LATE;
    }

    public function statusLabel(): string
    {
        return $this->isLate() ? 'Check-in, Late' : 'Check-in';
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(AttendanceSession::class, 'attendance_session_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    /** Polymorphic recorder identity; officer scans retain the acting Student rather than workspace owner. */
    public function checkedInBy(): MorphTo
    {
        return $this->morphTo();
    }
}
