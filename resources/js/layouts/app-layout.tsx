import { usePage } from '@inertiajs/react';
import { useCallback } from 'react';
import { AdminRealtimeProvider } from '@/components/admin-realtime-provider';
import FlashMessageListener from '@/components/flash-message-listener';
import InactivityWarningModal from '@/components/inactivity-warning-modal';
import { useInactivityTimer } from '@/hooks/useInactivityTimer';
import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import type { AppLayoutProps } from '@/types';

export default ({
    children,
    breadcrumbs,
    adminRealtimeBlocked = false,
    ...props
}: AppLayoutProps) => {
    const { props: pageProps } = usePage();
    const inactivityTimeoutMinutes =
        (pageProps.inactivityTimeoutMinutes as number) ?? 1;
    const inactivityWarningSeconds =
        (pageProps.inactivityWarningSeconds as number) ?? 30;
    const inactivityWarningMinutes =
        (pageProps.inactivityWarningMinutes as number) ?? 0.5;

    const { isWarningActive, secondsRemaining, resetActivity, performLogout } =
        useInactivityTimer({
            inactivityTimeoutMinutes,
            warningSeconds: inactivityWarningSeconds,
            warningMinutes: inactivityWarningMinutes,
            onWarning: () => {
                // Activity detected in warning state, don't reset timer
            },
        });

    const handleDismissWarning = useCallback(() => {
        resetActivity();
        fetch('/keep-alive', { method: 'GET' }).catch(() => {});
    }, [resetActivity]);

    return (
        <AdminRealtimeProvider blocked={adminRealtimeBlocked}>
            <AppLayoutTemplate breadcrumbs={breadcrumbs} {...props}>
                <FlashMessageListener />
                <InactivityWarningModal
                    isOpen={isWarningActive}
                    secondsRemaining={secondsRemaining}
                    idleMinutes={inactivityTimeoutMinutes}
                    onDismiss={handleDismissWarning}
                    onLogout={performLogout}
                />
                {children}
            </AppLayoutTemplate>
        </AdminRealtimeProvider>
    );
};
