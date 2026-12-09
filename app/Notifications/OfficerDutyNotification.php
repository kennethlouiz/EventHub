<?php

namespace App\Notifications;

use App\Models\OrganizationOfficer;
use App\Support\OfficerDuties;

/**
 * Report an assignment or update with current sanitized officer duty labels.
 * event_title/event_url intentionally carry organization context in the shared
 * student notification format. The message informs the student; membership and
 * server-side duty checks, rather than this notification, grant workspace access.
 */
class OfficerDutyNotification extends StudentEventNotification
{
    public function __construct(
        public OrganizationOfficer $officer,
        public string $type,
    ) {}

    protected function mailActionText(): string
    {
        return 'View organization';
    }

    /**
     * @return array<string, string|null>
     */
    protected function mailDetails(): array
    {
        return [
            'Organization' => $this->officer->organization->name,
            'Position' => $this->officer->position,
        ];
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
