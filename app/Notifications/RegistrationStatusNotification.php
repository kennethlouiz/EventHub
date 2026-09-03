<?php

namespace App\Notifications;

use App\Models\EventRegistration;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class RegistrationStatusNotification extends Notification
{
    use Queueable;

    public function __construct(public EventRegistration $registration) {}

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
        $event = $this->registration->event;
        $status = $this->registration->status;

        return [
            'type' => 'registration_status',
            'event_id' => $event->id,
            'event_title' => $event->title,
            'title' => $status === 'registered' ? 'Registration confirmed' : 'Registration status updated',
            'body' => "Your registration for {$event->title} is {$status}.",
            'event_url' => route('student.events.show', $event->id),
            'registration_status' => $status,
        ];
    }
}
