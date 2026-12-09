<?php

namespace App\Notifications;

use Carbon\CarbonInterface;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Queue\SerializesModels;

/**
 * Base class for notifications sent to students.
 *
 * Every subclass describes its in-app payload in toDatabase(); the email is
 * derived from that same payload so both channels always say the same thing.
 * The in-app row is written immediately while the email is sent on the
 * connection configured in `mail.notification_queue`. SMTP is isolated from
 * the triggering request only when that connection defers or queues delivery;
 * selecting the sync connection instead performs delivery during the request.
 */
abstract class StudentEventNotification extends Notification implements ShouldQueue
{
    use Queueable, SerializesModels;

    /**
     * Number of times the email delivery may be attempted.
     */
    public int $tries = 3;

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database', 'mail'];
    }

    /**
     * @return array<string, string>
     */
    public function viaConnections(): array
    {
        return [
            'database' => 'sync',
            'mail' => (string) config('mail.notification_queue', 'deferred'),
        ];
    }

    /**
     * @return array<int, int>
     */
    public function backoff(): array
    {
        return [30, 120];
    }

    /**
     * @return array<string, mixed>
     */
    abstract public function toDatabase(object $notifiable): array;

    public function toMail(object $notifiable): MailMessage
    {
        $payload = $this->toDatabase($notifiable);

        $message = (new MailMessage)
            ->subject($this->mailSubject($payload))
            ->greeting('Hello '.($notifiable->name ?? 'there').',')
            ->line($payload['body']);

        foreach ($this->mailDetails() as $label => $value) {
            if ($value !== null && $value !== '') {
                $message->line("**{$label}:** {$value}");
            }
        }

        return $message
            ->action($this->mailActionText(), $this->mailActionUrl($payload))
            ->salutation('Regards, '.config('app.name').' Team');
    }

    /**
     * Destination of the call-to-action button; defaults to the in-app link.
     *
     * @param  array<string, mixed>  $payload
     */
    protected function mailActionUrl(array $payload): string
    {
        return (string) $payload['event_url'];
    }

    /**
     * Label for the call-to-action button in the email.
     */
    protected function mailActionText(): string
    {
        return 'View event';
    }

    /**
     * Extra "label: value" lines shown below the message body in the email.
     *
     * @return array<string, string|null>
     */
    protected function mailDetails(): array
    {
        return [];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    protected function mailSubject(array $payload): string
    {
        $context = $payload['event_title'] ?? null;

        return $context !== null && $context !== ''
            ? "{$payload['title']}: {$context}"
            : (string) $payload['title'];
    }

    protected function formatDateTime(?CarbonInterface $dateTime): ?string
    {
        return $dateTime?->format('F j, Y \a\t g:i A');
    }
}
