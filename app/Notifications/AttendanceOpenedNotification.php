<?php

namespace App\Notifications;

use App\Models\AttendanceSession;

class AttendanceOpenedNotification extends StudentEventNotification
{
    public function __construct(public AttendanceSession $session) {}

    protected function mailActionText(): string
    {
        return 'Check in now';
    }

    /** @return array<string, mixed> */
    public function toDatabase(object $notifiable): array
    {
        $event = $this->session->event;

        return [
            'type' => 'attendance_opened',
            'event_id' => $event->id,
            'event_title' => $event->title,
            'title' => 'Attendance is open',
            'body' => 'Attendance is now open for '.$this->session->displayName().'.',
            'event_url' => route('student.events.show', $event->id),
        ];
    }
}
