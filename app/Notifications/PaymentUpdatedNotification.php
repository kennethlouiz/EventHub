<?php

namespace App\Notifications;

use App\Models\EventRegistration;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class PaymentUpdatedNotification extends Notification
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
        $status = $this->registration->payment_status === 'waived' ? 'waived' : 'paid';

        return [
            'type' => 'payment_updated',
            'event_id' => $event->id,
            'event_title' => $event->title,
            'title' => $status === 'waived' ? 'Fee waived' : 'Payment confirmed',
            'body' => $status === 'waived'
                ? "Your registration fee for {$event->title} was waived."
                : "Your payment for {$event->title} was confirmed.",
            'event_url' => route('student.events.show', $event->id),
        ];
    }
}
