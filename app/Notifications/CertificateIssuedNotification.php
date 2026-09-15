<?php

namespace App\Notifications;

use App\Models\Certificate;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class CertificateIssuedNotification extends Notification
{
    use Queueable;

    public function __construct(public Certificate $certificate) {}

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
