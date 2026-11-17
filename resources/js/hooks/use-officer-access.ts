import { usePage } from '@inertiajs/react';
import type { EventResource } from '@/types';

export function useOfficerAccess() {
    const props = usePage().props;
    const { auth } = props;
    const supplied = props.event as
        | (EventResource & { data?: EventResource })
        | undefined;
    const event =
        supplied?.data ??
        supplied ??
        (props.selectedEvent as EventResource | undefined);
    const eventAccess = event?.event_access;
    const isOfficer = auth.user?.role === 'student' && Boolean(auth.workspace);

    return {
        isOfficer,
        can: (duty?: string) =>
            !duty ||
            (eventAccess
                ? eventAccess.effective_duties.includes(duty)
                : !isOfficer || Boolean(auth.workspace?.duties.includes(duty))),
        tabDuty: (title: string) => auth.tab_duties?.[title],
    };
}
