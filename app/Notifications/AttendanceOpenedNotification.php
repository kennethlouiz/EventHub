<?php

namespace App\Notifications;

use App\Models\AttendanceSession;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class AttendanceOpenedNotification extends Notification
{
    use Queueable;

    public function __construct(public AttendanceSession $session) {}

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
        $event = $this->session->event;

        return [
            'type' => 'attendance_opened',
            'event_id' => $event->id,
            'event_title' => $event->title,
            'title' => 'Attendance is open',
            'body' => "Attendance is now open for {$this->session->name}.",
            'event_url' => route('student.events.show', $event->id),
        ];
    }
}
