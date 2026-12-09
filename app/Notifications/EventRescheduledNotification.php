<?php

namespace App\Notifications;

use App\Models\Event;
use Illuminate\Support\Carbon;

/**
 * Describe changed event dates/day windows or venue using a caller-captured prior snapshot.
 * Delivery channels and queue behavior come from StudentEventNotification; the event
 * may be reloaded for later email delivery rather than frozen as a complete content snapshot.
 */
class EventRescheduledNotification extends StudentEventNotification
{
    /**
     * @param  array{start: ?string, end: ?string, venue: ?string, mode?: string, days?: list<array{date: string, start_time: string, end_time: string}>}  $previousSchedule  Snapshot taken before the change.
     */
    public function __construct(
        public Event $event,
        public array $previousSchedule,
    ) {}

    /**
     * @return array<string, string|null>
     */
    protected function mailDetails(): array
    {
        $details = [];

        if ($this->datesChanged()) {
            $details['Previously'] = $this->describePreviousSchedule();
            $details['Now'] = $this->event->scheduleDescription();
        }

        if ($this->venueChanged()) {
            $details['Previous venue'] = $this->previousSchedule['venue'] ?: 'Not specified';
        }

        $details['Venue'] = $this->event->venue;

        return $details;
    }

    /** @return array<string, mixed> */
    public function toDatabase(object $notifiable): array
    {
        $datesChanged = $this->datesChanged();

        $body = $datesChanged
            ? "{$this->event->title} has been rescheduled to {$this->event->scheduleDescription()}."
            : "The venue for {$this->event->title} changed to {$this->event->venue}.";

        return [
            'type' => 'event_rescheduled',
            'event_id' => $this->event->id,
            'event_title' => $this->event->title,
            'title' => $datesChanged ? 'Event rescheduled' : 'Event venue changed',
            'body' => $body,
            'event_url' => route('student.events.show', $this->event->id),
        ];
    }

    private function datesChanged(): bool
    {
        return $this->previousSchedule['start'] !== $this->event->start_datetime?->toIso8601String()
            || $this->previousSchedule['end'] !== $this->event->end_datetime?->toIso8601String()
            || ($this->previousSchedule['mode'] ?? 'continuous') !== $this->event->schedule_mode
            || ($this->previousSchedule['days'] ?? []) !== $this->event->scheduleDaysPayload();
    }

    private function venueChanged(): bool
    {
        return $this->previousSchedule['venue'] !== $this->event->venue;
    }

    private function describePreviousSchedule(): ?string
    {
        if (($this->previousSchedule['mode'] ?? 'continuous') === 'specific_days') {
            return collect($this->previousSchedule['days'] ?? [])->map(fn (array $day): string => Carbon::parse($day['date'].' '.$day['start_time'], config('app.timezone'))->format('M j, Y g:i A')
                .' to '.Carbon::parse($day['date'].' '.$day['end_time'], config('app.timezone'))->format('g:i A')
            )->implode('; ');
        }

        return $this->describeRange($this->previousSchedule['start'], $this->previousSchedule['end']);
    }

    private function describeRange(?string $start, ?string $end): ?string
    {
        if ($start === null) {
            return null;
        }

        $startLabel = $this->formatDateTime(Carbon::parse($start)->setTimezone(config('app.timezone')));
        $endLabel = $end !== null
            ? $this->formatDateTime(Carbon::parse($end)->setTimezone(config('app.timezone')))
            : null;

        return $endLabel !== null ? "{$startLabel} to {$endLabel}" : $startLabel;
    }
}
