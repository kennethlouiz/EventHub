<?php

namespace App\Notifications;

use App\Models\Certificate;
use App\Services\ParticipationCertificatePdf;
use App\Services\StudentCertificateFile;
use Illuminate\Notifications\Messages\MailMessage;

/**
 * Notify through the student channel policy and generate a PDF mail attachment.
 *
 * Mail rendering reads/creates the private PNG and converts it to PDF; storage,
 * GD/fonts and PDF dependencies are required on the delivery worker. A database
 * notification can already exist when rendering or delivery fails.
 */
class CertificateIssuedNotification extends StudentEventNotification
{
    public function __construct(public Certificate $certificate) {}

    public function toMail(object $notifiable): MailMessage
    {
        $png = app(StudentCertificateFile::class)->png($this->certificate);
        $pdf = app(ParticipationCertificatePdf::class)->fromPng($png);

        return parent::toMail($notifiable)
            ->line('Your certificate is attached as a PDF.')
            ->attachData($pdf, "certificate-{$this->certificate->certificate_code}.pdf", [
                'mime' => 'application/pdf',
            ]);
    }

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
