<?php

namespace App\Notifications;

use App\Models\EventRegistration;

/**
 * Distinguish a fee waiver from paid receipt availability in student notifications.
 * Nonwaived mail links to receipts and formats the current event fee, not a historical
 * receipt snapshot. Issuing payment/receipt state is the caller's responsibility.
 */
class PaymentUpdatedNotification extends StudentEventNotification
{
    public function __construct(public EventRegistration $registration) {}

    protected function mailActionText(): string
    {
        return $this->isWaived() ? 'View event' : 'View receipt';
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    protected function mailActionUrl(array $payload): string
    {
        return $this->isWaived() ? (string) $payload['event_url'] : route('student.receipts');
    }

    /**
     * @return array<string, string|null>
     */
    protected function mailDetails(): array
    {
        if ($this->isWaived()) {
            return [];
        }

        $event = $this->registration->event;

        return [
            'Receipt No.' => $this->receiptNumber(),
            'Amount' => $event->fee !== null ? 'PHP '.number_format((float) $event->fee, 2) : null,
            'Paid on' => $this->formatDateTime($this->registration->fee_paid_at),
        ];
    }

    private function isWaived(): bool
    {
        return $this->registration->payment_status === 'waived';
    }

    private function receiptNumber(): string
    {
        return sprintf('EH-%06d', $this->registration->id);
    }

    /** @return array<string, mixed> */
    public function toDatabase(object $notifiable): array
    {
        $event = $this->registration->event;
        $status = $this->isWaived() ? 'waived' : 'paid';

        return [
            'type' => 'payment_updated',
            'event_id' => $event->id,
            'event_title' => $event->title,
            'title' => $status === 'waived' ? 'Fee waived' : 'Acknowledgement receipt issued',
            'body' => $status === 'waived'
                ? "Your registration fee for {$event->title} was waived."
                : "Your payment for {$event->title} was confirmed. Your acknowledgement receipt {$this->receiptNumber()} is now available.",
            'event_url' => route('student.events.show', $event->id),
        ];
    }
}
