<?php

namespace App\Mail;

use App\Models\Event;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Render an administrator notice for an event proposal submitted to verification.
 * EventVerification currently invokes synchronous send; Queueable/SerializesModels
 * support caller-chosen queueing but do not dispatch a job or change proposal state.
 */
class EventVerificationSubmittedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Event $event) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Event proposal submitted for verification',
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.event-verification-submitted',
        );
    }
}
