<?php

namespace App\Notifications;

use App\Models\Event;

class EventStartedNotification extends StudentEventNotification
{
    public function __construct(public Event $event) {}

    /**
     * @return array<string, string|null>
     */
    protected function mailDetails(): array
    {
        return [
            'Venue' => $this->event->venue,
            'Schedule' => $this->event->scheduleDescription(),
            'Ends' => $this->formatDateTime($this->event->end_datetime),
        ];
    }

    /** @return array<string, mixed> */
    public function toDatabase(object $notifiable): array
    {
        $venue = $this->event->venue ? " at {$this->event->venue}" : '';

        return [
            'type' => 'event_started',
            'event_id' => $this->event->id,
            'event_title' => $this->event->title,
            'title' => 'Event has started',
            'body' => "{$this->event->title} has started{$venue}.",
            'event_url' => route('student.events.show', $this->event->id),
        ];
    }
}
