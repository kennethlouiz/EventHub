<?php

namespace App\Policies;

use App\Models\Event;
use App\Models\Organization;

/**
 * Apply event ownership/collaborator boundaries to organization identities.
 *
 * Viewing and updating accept managing organizations, including collaborators.
 * Destructive/lifecycle and collaborator-management actions require ownership.
 * This policy does not enforce individual officer or event-duty grants; those are
 * additional checks in workspace middleware and EventCollaboration.
 */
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
     * Only the owning organization may delete. Password confirmation, where required,
     * belongs to the request/controller and is not checked by this policy.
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
