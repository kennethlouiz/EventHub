<?php

namespace App\Notifications;

use App\Models\Certificate;

class CertificateIssuedNotification extends StudentEventNotification
{
    public function __construct(public Certificate $certificate) {}

    protected function mailActionText(): string
    {
        return 'View certificate';
    }

    /** @return array<string, mixed> */
    public function toDatabase(object $notifiable): array
    {
        $event = $this->certificate->event;

        return [
            'type' => 'certificate_issued',
            'event_id' => $event->id,
            'event_title' => $event->title,
            'title' => 'Certificate issued',
            'body' => "Your certificate for {$event->title} is ready.",
            'event_url' => route('student.certificates', ['event' => $event->id]),
        ];
    }
}
