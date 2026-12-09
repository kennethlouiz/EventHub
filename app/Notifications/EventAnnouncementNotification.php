<?php

namespace App\Notifications;

use App\Models\Announcement;

/**
 * Reuse an announcement's title/body for the student database and mail channels.
 * The linked announcement/event must remain readable when a deferred mail channel
 * renders; dispatch does not capture an independent immutable message-body snapshot.
 */
class EventAnnouncementNotification extends StudentEventNotification
{
    /**
     * Create a new notification instance.
     */
    public function __construct(public Announcement $announcement) {}

    /**
     * @return array<string, string|null>
     */
    protected function mailDetails(): array
    {
        return [
            'Posted by' => $this->announcement->event->organization?->name,
        ];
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
