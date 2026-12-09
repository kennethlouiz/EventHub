<?php

namespace App\Mail;

use App\Models\Event;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Render an organizer-facing verified/returned/rejected proposal decision.
 * EventVerification currently uses synchronous send and owns the state transition;
 * the action only selects message content. Queueable does not automatically defer delivery.
 */
class EventVerificationDecidedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Event $event,
        public string $action,
        public ?string $remarks = null,
    ) {}

    public function envelope(): Envelope
    {
        $subject = match ($this->action) {
            'verified' => 'Your event proposal was verified and published',
            'returned' => 'Your event proposal was returned for revision',
            default => 'Your event proposal was rejected',
        };

        return new Envelope(subject: $subject);
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.event-verification-decided',
        );
    }
}
