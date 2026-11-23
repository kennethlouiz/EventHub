import type { EventResource, OrganizationSummary } from '@/types';

export type StudentEventCardVariant = 'browse' | 'my-events' | 'recommendation';

export function getEventOrganizationNames(event: EventResource): string {
    const organizations = [
        event.organization,
        ...(event.collaborators ?? []),
    ].filter((organization): organization is OrganizationSummary =>
        Boolean(organization),
    );

    return (
        organizations
            .filter(
                (organization, index) =>
                    organizations.findIndex(
                        (item) => item.id === organization.id,
                    ) === index,
            )
            .map((organization) => organization.name)
            .join(', ') || 'CSPC Organization'
    );
}

export function getStudentEventCardActions(
    event: EventResource,
    variant: StudentEventCardVariant,
) {
    const myEvents = variant === 'my-events';

    return {
        attendance:
            myEvents &&
            event.my_status === 'upcoming' &&
            Boolean(event.attendance_required),
        certificate: myEvents && Boolean(event.has_certificate),
        evaluation: myEvents && Boolean(event.has_pending_evaluation),
        concluded:
            myEvents &&
            event.my_status === 'missed' &&
            !event.has_pending_evaluation,
        join:
            variant !== 'recommendation' || event.is_registered
                ? null
                : isRegistrationClosed(event)
                  ? 'closed'
                  : !isDepartmentEligible(event)
                    ? 'ineligible'
                    : 'available',
    } as const;
}

export function getEventFeeLabel(event: EventResource): string {
    if (!event.fee || Number(event.fee) <= 0) return 'Free';
    if (event.is_fee_exempt) return 'Fee Exempt';

    return `₱${Number(event.effective_fee ?? event.fee).toFixed(2)}`;
}

export function isEventCompleted(event: EventResource): boolean {
    if (event.status === 'completed') {
        return true;
    }

    if (!event.end_datetime) {
        return false;
    }

    return new Date(event.end_datetime) < new Date();
}

export function isRegistrationClosed(event: EventResource): boolean {
    if (event.accepts_registrations === false) {
        return true;
    }

    if (isEventCompleted(event)) {
        return true;
    }

    if (event.registration_closed !== undefined) {
        return event.registration_closed;
    }

    if (!event.registration_deadline) {
        return false;
    }

    return new Date(event.registration_deadline) < new Date();
}

export function isDepartmentEligible(event: EventResource): boolean {
    if (event.can_register !== undefined) {
        return event.can_register;
    }

    return event.is_open_to_all_departments !== false;
}

export function getRegistrationBlockedReason(
    event: EventResource,
): string | null {
    if (isDepartmentEligible(event)) {
        return null;
    }

    return (
        event.registration_blocked_reason ??
        'This event is not open to your department.'
    );
}

/**
 * Department codes for restricted events (empty when open to all).
 */
export function getAllowedDepartmentCodes(event: EventResource): string[] {
    if (event.is_open_to_all_departments !== false) {
        return [];
    }

    return event.allowed_departments ?? [];
}

/**
 * Human-readable department labels for restricted events (empty when open to all).
 */
export function getAllowedDepartmentLabels(event: EventResource): string[] {
    if (event.is_open_to_all_departments !== false) {
        return [];
    }

    const labels =
        event.allowed_department_labels ?? event.allowed_departments ?? [];

    return labels.filter((label) => label.trim() !== '');
}

export function isEventExclusive(event: EventResource): boolean {
    return (
        event.is_open_to_all_departments === false &&
        Boolean(
            (event.allowed_departments &&
                event.allowed_departments.length > 0) ||
            (event.allowed_programs && event.allowed_programs.length > 0),
        )
    );
}

export function getExclusivityBadgeText(event: EventResource): string | null {
    if (!isEventExclusive(event)) {
        return null;
    }

    const depts = event.allowed_departments ?? [];
    const progs = event.allowed_programs ?? [];

    if (depts.length === 1 && progs.length > 0) {
        return `${depts[0]} (${progs.join(', ')})`;
    }

    if (depts.length > 0) {
        return depts.join(', ');
    }

    return 'Exclusive';
}
