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
        'session_date',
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
            'session_date' => 'immutable_date',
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

    /**
     * Resolve the session start in app timezone, clamped to the event start.
     *
     * A specific-day event can supply its day's start when the session has no
     * explicit time. Missing event start yields null rather than opening early.
     */
    public function scheduledStartAt(): ?CarbonImmutable
    {
        $eventStart = $this->event?->start_datetime;
        if ($eventStart === null) {
            return null;
        }

        $eventStart = CarbonImmutable::instance($eventStart)->timezone((string) config('app.timezone', 'Asia/Manila'));
        $startTime = $this->normalizedStartTime();
        $date = $this->effectiveDate() ?? $eventStart->startOfDay();
        if ($startTime === null && $this->event?->schedule_mode === 'specific_days') {
            $day = collect($this->event->scheduleDaysPayload())->firstWhere('date', $date->format('Y-m-d'));
            $startTime = $day['start_time'] ?? null;
        }
        $sessionStart = $startTime !== null ? $date->setTimeFromTimeString($startTime) : ($this->session_date !== null ? $date : $eventStart);

        return $sessionStart->max($eventStart);
    }

    /** Resolve a manual session's app-timezone date; system roster sessions have none. */
    public function effectiveDate(): ?CarbonImmutable
    {
        if ($this->is_system) {
            return null;
        }

        $date = $this->session_date?->format('Y-m-d')
            ?? $this->event?->start_datetime?->timezone((string) config('app.timezone', 'Asia/Manila'))->format('Y-m-d');

        return $date !== null ? CarbonImmutable::parse($date, (string) config('app.timezone', 'Asia/Manila'))->startOfDay() : null;
    }

    public function formattedSchedule(): ?string
    {
        $date = $this->effectiveDate()?->format('M j, Y');
        $timeframe = $this->formattedTimeframe();

        return $date !== null ? $date.($timeframe !== null ? ' · '.$timeframe : '') : $timeframe;
    }

    public function displayName(): string
    {
        $date = $this->effectiveDate()?->format('M j, Y');

        return $this->name.($date !== null ? ' ('.$date.')' : '');
    }

    /**
     * Explain schedule unavailability; null means no schedule rejection.
     *
     * Manual sessions require today's eligible date and a reached start time.
     * System roster sessions bypass manual timing checks but still honor event
     * gap days. This does not itself check whether the session is open.
     *
     * @return array{code: string, message: string}|null
     */
    public function availabilityError(?CarbonInterface $moment = null): ?array
    {
        if ($this->event?->schedule_mode === 'specific_days' && ! $this->event->occursOn($this->is_system ? ($moment ?? now()) : ($this->effectiveDate() ?? now()))) {
            return ['code' => 'session_outside_event', 'message' => 'Attendance is unavailable on a gap day. Choose one of the selected event days.'];
        }
        if ($this->is_system) {
            return null;
        }

        $date = $this->effectiveDate();
        $event = $this->event;
        $timezone = (string) config('app.timezone', 'Asia/Manila');
        if ($date === null || $event?->start_datetime === null || $event->end_datetime === null
            || $date->lessThan(CarbonImmutable::instance($event->start_datetime)->timezone($timezone)->startOfDay())
            || $date->greaterThan(CarbonImmutable::instance($event->end_datetime)->timezone($timezone)->startOfDay())) {
            return ['code' => 'session_outside_event', 'message' => 'This session date is outside the event schedule. Update its date before opening attendance.'];
        }

        if (! $this->hasStarted($moment)) {
            return ['code' => 'session_not_started', 'message' => $this->notStartedMessage()];
        }

        $today = CarbonImmutable::instance($moment ?? now())->timezone($timezone)->startOfDay();
        if (! $date->equalTo($today)) {
            return ['code' => 'session_wrong_date', 'message' => 'This attendance session is scheduled for '.$date->format('F j, Y').'. Choose a session for today.'];
        }

        return null;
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

    /**
     * Mark check-ins after the configured end minute as late, without closing.
     *
     * The cutoff includes the full end minute in app timezone. An absent end
     * time leaves the check-in on time; opening/closing is a separate operation.
     */
    public function determineAttendanceStatus(?CarbonInterface $checkedInAt = null): string
    {
        $endTime = $this->normalizedEndTime();

        if ($endTime === null) {
            return Attendance::STATUS_CHECKED_IN;
        }

        $moment = CarbonImmutable::instance($checkedInAt ?? now())
            ->timezone((string) config('app.timezone', 'Asia/Manila'));
        $cutoff = $this->effectiveDate()?->setTimeFromTimeString($endTime)->endOfMinute();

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
