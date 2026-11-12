<?php

namespace App\Models;

use App\Concerns\HasLastActor;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Database\Factories\AttendanceSessionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AttendanceSession extends Model
{
    /** @use HasFactory<AttendanceSessionFactory> */
    use HasFactory, HasLastActor;

    public const STATUS_SCHEDULED = 'scheduled';

    public const STATUS_OPEN = 'open';

    public const STATUS_CLOSED = 'closed';

    public const SYSTEM_COMPETITION_ROSTER = 'Competition roster';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'name',
        'status',
        'start_time',
        'end_time',
        'opened_at',
        'closed_at',
        'sort_order',
        'is_system',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'opened_at' => 'datetime',
            'closed_at' => 'datetime',
            'sort_order' => 'integer',
            'is_system' => 'boolean',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function isOpen(): bool
    {
        return $this->status === self::STATUS_OPEN;
    }

    public function isClosed(): bool
    {
        return $this->status === self::STATUS_CLOSED;
    }

    public function normalizedStartTime(): ?string
    {
        return $this->normalizeTimeValue($this->start_time);
    }

    public function normalizedEndTime(): ?string
    {
        return $this->normalizeTimeValue($this->end_time);
    }

    public function formattedTimeframe(): ?string
    {
        $start = $this->formatDisplayTime($this->normalizedStartTime());
        $end = $this->formatDisplayTime($this->normalizedEndTime());

        if ($start !== null && $end !== null) {
            return "{$start} – {$end}";
        }

        if ($start !== null) {
            return "From {$start}";
        }

        if ($end !== null) {
            return "Until {$end}";
        }

        return null;
    }

    public function scheduledStartAt(): ?CarbonImmutable
    {
        $eventStart = $this->event?->start_datetime;
        if ($eventStart === null) {
            return null;
        }

        $eventStart = CarbonImmutable::instance($eventStart)->timezone((string) config('app.timezone', 'Asia/Manila'));
        $startTime = $this->normalizedStartTime();
        $sessionStart = $startTime !== null ? $eventStart->setTimeFromTimeString($startTime) : $eventStart;

        return $sessionStart->max($eventStart);
    }

    public function hasStarted(?CarbonInterface $moment = null): bool
    {
        $start = $this->scheduledStartAt();

        return $start !== null && $start->lessThanOrEqualTo($moment ?? now());
    }

    public function notStartedMessage(): string
    {
        $start = $this->scheduledStartAt();

        return 'This attendance session has not started yet.'
            .($start !== null ? ' It starts on '.$start->format('F j, Y \a\t g:i A').'.' : '');
    }

    public function determineAttendanceStatus(?CarbonInterface $checkedInAt = null): string
    {
        $endTime = $this->normalizedEndTime();

        if ($endTime === null) {
            return Attendance::STATUS_CHECKED_IN;
        }

        $moment = CarbonImmutable::instance($checkedInAt ?? now())
            ->timezone((string) config('app.timezone', 'Asia/Manila'));
        $eventStart = $this->event?->start_datetime;

        $cutoff = $eventStart !== null
            ? CarbonImmutable::instance($eventStart)->timezone((string) config('app.timezone', 'Asia/Manila'))->setTimeFromTimeString($endTime)->endOfMinute()
            : null;

        if ($cutoff !== null ? $moment->greaterThan($cutoff) : $moment->format('H:i') > $endTime) {
            return Attendance::STATUS_LATE;
        }

        return Attendance::STATUS_CHECKED_IN;
    }

    private function normalizeTimeValue(?string $value): ?string
    {
        if ($value === null || trim($value) === '') {
            return null;
        }

        $trimmed = trim($value);

        if (preg_match('/^(\d{2}:\d{2})/', $trimmed, $matches) === 1) {
            return $matches[1];
        }

        try {
            return Carbon::parse($trimmed)->format('H:i');
        } catch (\Throwable) {
            return null;
        }
    }

    private function formatDisplayTime(?string $normalizedTime): ?string
    {
        if ($normalizedTime === null) {
            return null;
        }

        try {
            return Carbon::createFromFormat('H:i', $normalizedTime)->format('g:i A');
        } catch (\Throwable) {
            return $normalizedTime;
        }
    }
}
