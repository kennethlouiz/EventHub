import { usePage } from '@inertiajs/react';
import { useCallback } from 'react';
import FlashMessageListener from '@/components/flash-message-listener';
import InactivityWarningModal from '@/components/inactivity-warning-modal';
import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import { useInactivityTimer } from '@/hooks/useInactivityTimer';
import type { AppLayoutProps } from '@/types';

export default ({ children, breadcrumbs, ...props }: AppLayoutProps) => {
    const { props: pageProps } = usePage();
    const inactivityTimeoutMinutes = (pageProps.inactivityTimeoutMinutes as number) ?? 30;

    const { isWarningActive, secondsRemaining, resetActivity } = useInactivityTimer({
        inactivityTimeoutMinutes,
        onWarning: () => {
            // Activity detected in warning state, don't reset timer
        },
    });

    const handleDismissWarning = useCallback(() => {
        resetActivity();
    }, [resetActivity]);

    return (
        <AppLayoutTemplate breadcrumbs={breadcrumbs} {...props}>
            <FlashMessageListener />
            <InactivityWarningModal
                isOpen={isWarningActive}
                secondsRemaining={secondsRemaining}
                onDismiss={handleDismissWarning}
            />
            {children}
        </AppLayoutTemplate>
    );
};
