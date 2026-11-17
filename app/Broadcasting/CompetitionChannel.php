<?php

namespace App\Broadcasting;

use App\Models\Admin;
use App\Models\Event;
use App\Models\Organization;
use App\Models\Student;
use App\Support\EventCollaboration;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;

class CompetitionChannel
{
    public function __construct(private OrganizationContext $context) {}

    /**
     * Authenticate the user's access to the channel.
     */
    public function join(Admin|Organization|Student $user, Event $event): bool
    {
        if ($event->category !== 'competition') {
            return false;
        }

        if ($user instanceof Admin) {
            return true;
        }

        if ($user->isSuspended() || ! $user->hasCompletedProfile()) {
            return false;
        }

        if ($user instanceof Organization) {
            return $user->status === 'approved' && in_array(OfficerDuties::SPORTS, EventCollaboration::grants($event, $user), true);
        }

        if (in_array($event->status, ['published', 'ongoing', 'completed'], true)) {
            return true;
        }

        $organization = $this->context->organizationOrNull();

        return $organization !== null
            && $organization->status === 'approved'
            && ! $organization->isSuspended()
            && $event->isManagedBy($organization)
            && $this->context->hasDuty(OfficerDuties::SPORTS)
            && in_array(OfficerDuties::SPORTS, EventCollaboration::grants($event, $organization), true);
    }
}
