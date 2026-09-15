<?php

namespace App\Notifications;

use App\Models\Event;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class EventCancelledNotification extends Notification
{
    use Queueable;

    public function __construct(public Event $event) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string, mixed> */
    public function toDatabase(object $notifiable): array
    {
        return [
            'type' => 'event_cancelled',
            'event_id' => $this->event->id,
            'event_title' => $this->event->title,
            'title' => 'Event cancelled',
            'body' => "{$this->event->title} has been cancelled.",
            'event_url' => route('student.events.show', $this->event->id),
        ];
    }
}
