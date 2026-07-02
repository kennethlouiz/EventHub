import type { EventResource } from '@/types';

export function isRegistrationClosed(event: EventResource): boolean {
    if (event.registration_closed !== undefined) {
        return event.registration_closed;
    }

    if (!event.registration_deadline) {
        return false;
    }

    return new Date(event.registration_deadline) < new Date();
}
