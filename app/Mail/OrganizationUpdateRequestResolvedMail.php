<?php

namespace App\Mail;

use App\Models\OrganizationUpdateRequest;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Render an organization identity-change review outcome and optional administrator notes.
 * Review controllers currently send synchronously after processing the request;
 * this mailable changes no request/account state and does not automatically queue itself.
 */
class OrganizationUpdateRequestResolvedMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * Create a new message instance.
     */
    public function __construct(
        public OrganizationUpdateRequest $updateRequest,
        public string $status,
        public ?string $adminNotes = null,
    ) {}

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        $subject = $this->status === 'approved'
            ? 'Organization Details Update Approved - CSPC EventHub'
            : 'Organization Details Update Request Rejected - CSPC EventHub';

        return new Envelope(
            subject: $subject,
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        return new Content(
            markdown: 'emails.organization-update-request-resolved',
        );
    }

    /**
     * Get the attachments for the message.
     *
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        return [];
    }
}
