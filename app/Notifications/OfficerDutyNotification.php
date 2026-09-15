<?php

namespace App\Notifications;

use App\Models\OrganizationOfficer;
use App\Support\OfficerDuties;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class OfficerDutyNotification extends Notification
{
    use Queueable;

    public function __construct(
        public OrganizationOfficer $officer,
        public string $type,
    ) {}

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
        $organization = $this->officer->organization;
        $dutyLabels = collect($this->officer->assignedDuties())
            ->map(fn (string $duty): string => OfficerDuties::LABELS[$duty] ?? $duty)
            ->implode(', ');

        $assigned = $this->type === 'officer_assigned';

        $body = $assigned
            ? "You were assigned as {$this->officer->position} for {$organization->name}."
            : "Your officer role for {$organization->name} was updated to {$this->officer->position}.";

        if ($dutyLabels !== '') {
            $body .= ' Duties: '.$dutyLabels.'.';
        }

        return [
            'type' => $this->type,
            'event_title' => $organization->name,
            'title' => $assigned ? 'Officer assignment' : 'Officer role updated',
            'body' => $body,
            'event_url' => route('student.organizations.show', $organization),
        ];
    }
}
