<?php

namespace App\Policies;

use App\Models\Event;
use App\Models\Organization;

class EventPolicy
{
    /**
     * Determine whether the organization can view its events list.
     */
    public function viewAny(Organization $organization): bool
    {
        return true;
    }

    /**
     * Determine whether the organization can view the event.
     */
    public function view(Organization $organization, Event $event): bool
    {
        return $event->isManagedBy($organization);
    }

    /**
     * Determine whether the organization can create events.
     */
    public function create(Organization $organization): bool
    {
        return true;
    }

    /**
     * Determine whether the organization can update the event.
     */
    public function update(Organization $organization, Event $event): bool
    {
        return $event->isManagedBy($organization);
    }

    /**
     * Determine whether the organization can delete the event.
     * Only the owning organization may delete. The request must also confirm the actor's password.
     */
    public function delete(Organization $organization, Event $event): bool
    {
        return $event->organization_id === $organization->id;
    }

    /**
     * Determine whether the organization can archive the event.
     */
    public function archive(Organization $organization, Event $event): bool
    {
        return $event->organization_id === $organization->id;
    }

    /**
     * Determine whether the organization can unarchive the event.
     */
    public function unarchive(Organization $organization, Event $event): bool
    {
        return $event->organization_id === $organization->id;
    }

    /**
     * Determine whether the organization can manage collaborators.
     */
    public function manageCollaborators(Organization $organization, Event $event): bool
    {
        return $event->organization_id === $organization->id;
    }
}
