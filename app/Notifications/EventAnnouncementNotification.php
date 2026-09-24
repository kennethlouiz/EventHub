<?php

namespace App\Notifications;

use App\Models\Announcement;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class EventAnnouncementNotification extends Notification
{
    use Queueable;

    /**
     * Create a new notification instance.
     */
    public function __construct(public Announcement $announcement) {}

    /**
     * Get the notification's delivery channels.
     *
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
            'type' => 'event_announcement',
            'event_id' => $this->announcement->event_id,
            'event_title' => $this->announcement->event->title,
            'organization_name' => $this->announcement->event->organization?->name,
            'title' => $this->announcement->title,
            'body' => $this->announcement->body,
            'event_url' => route('student.events.show', $this->announcement->event_id),
        ];
    }
}
