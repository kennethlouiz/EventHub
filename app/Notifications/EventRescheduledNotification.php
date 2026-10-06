<?php

namespace App\Notifications;

use App\Models\Event;
use Illuminate\Support\Carbon;

class EventRescheduledNotification extends StudentEventNotification
{
    /**
     * @param  array{start: ?string, end: ?string, venue: ?string}  $previousSchedule  Snapshot taken before the change.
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
            $details['Previously'] = $this->describeRange(
                $this->previousSchedule['start'],
                $this->previousSchedule['end'],
            );
            $details['Now'] = $this->describeRange(
                $this->event->start_datetime?->toIso8601String(),
                $this->event->end_datetime?->toIso8601String(),
            );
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
            ? "{$this->event->title} has been rescheduled to {$this->formatDateTime($this->event->start_datetime)}."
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
            || $this->previousSchedule['end'] !== $this->event->end_datetime?->toIso8601String();
    }

    private function venueChanged(): bool
    {
        return $this->previousSchedule['venue'] !== $this->event->venue;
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
