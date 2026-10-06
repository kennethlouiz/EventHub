<?php

namespace App\Notifications;

use App\Models\Event;

class EvaluationOpenedNotification extends StudentEventNotification
{
    public function __construct(public Event $event) {}

    protected function mailActionText(): string
    {
        return 'Answer evaluation';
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
