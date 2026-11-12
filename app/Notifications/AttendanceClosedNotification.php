<?php

namespace App\Notifications;

use App\Models\AttendanceSession;

class AttendanceClosedNotification extends StudentEventNotification
{
    public function __construct(public AttendanceSession $session) {}

    /** @return array<string, mixed> */
    public function toDatabase(object $notifiable): array
    {
        $event = $this->session->event;

        return [
            'type' => 'attendance_closed',
            'event_id' => $event->id,
            'event_title' => $event->title,
            'title' => 'Attendance is closed',
            'body' => 'Attendance for '.$this->session->displayName().' is now closed.',
            'event_url' => route('student.events.show', $event->id),
        ];
    }
}
