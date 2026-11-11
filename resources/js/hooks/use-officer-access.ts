import { usePage } from '@inertiajs/react';

export function useOfficerAccess() {
    const { auth } = usePage().props;
    const isOfficer = auth.user?.role === 'student' && Boolean(auth.workspace);

    return {
        isOfficer,
        can: (duty?: string) =>
            !duty ||
            !isOfficer ||
            Boolean(auth.workspace?.duties.includes(duty)),
        tabDuty: (title: string) => auth.tab_duties?.[title],
    };
}
