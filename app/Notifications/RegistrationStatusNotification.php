<?php

namespace App\Notifications;

use App\Models\EventRegistration;

class RegistrationStatusNotification extends StudentEventNotification
{
    public function __construct(public EventRegistration $registration) {}

    /**
     * @return array<string, string|null>
     */
    protected function mailDetails(): array
    {
        $event = $this->registration->event;

        return [
            'Status' => ucfirst((string) $this->registration->status),
            'Starts' => $this->formatDateTime($event->start_datetime),
            'Schedule' => $event->scheduleDescription(),
            'Venue' => $event->venue,
        ];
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
