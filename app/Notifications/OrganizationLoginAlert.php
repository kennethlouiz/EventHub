<?php

namespace App\Notifications;

use Carbon\CarbonImmutable;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Email a login-cooldown notice with snapshotted IP and attempt/expiry instants.
 * LoginProtection controls dispatch deduplication. The configured notification mail
 * connection controls deferred/queued versus synchronous delivery; supported queues
 * retry up to three attempts with 30/120-second backoff. This message does not lock accounts.
 */
class OrganizationLoginAlert extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(
        public readonly string $ipAddress,
        public readonly CarbonImmutable $attemptedAt,
        public readonly CarbonImmutable $expiresAt,
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $timezone = (string) config('app.timezone');

        return (new MailMessage)
            ->subject('Security alert: repeated unsuccessful login attempts')
            ->greeting('Hello '.$notifiable->name.',')
            ->line('Five incorrect passwords were submitted for your organization account. Sign-in for this email from the source IP below is temporarily blocked for 15 minutes.')
            ->line('Source IP: '.$this->ipAddress)
            ->line('Attempt time: '.$this->attemptedAt->setTimezone($timezone)->format('F j, Y g:i:s A T (P)'))
            ->line('Block expires: '.$this->expiresAt->setTimezone($timezone)->format('F j, Y g:i:s A T (P)'))
            ->line('If these attempts were not yours, reset your password. You can still sign in from another IP address.')
            ->action('Reset password', route('password.request'));
    }

    /**
     * @return array<string, string>
     */
    public function viaConnections(): array
    {
        return ['mail' => (string) config('mail.notification_queue', 'deferred')];
    }

    /**
     * @return list<int>
     */
    public function backoff(): array
    {
        return [30, 120];
    }
}
