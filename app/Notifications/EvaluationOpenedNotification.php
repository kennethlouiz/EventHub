<?php

namespace App\Notifications;

use App\Models\Event;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class EvaluationOpenedNotification extends Notification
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
            'type' => 'evaluation_opened',
            'event_id' => $this->event->id,
            'event_title' => $this->event->title,
            'title' => 'Evaluation is open',
            'body' => "Please submit your evaluation for {$this->event->title}.",
            'event_url' => route('student.evaluations'),
        ];
    }
}
