import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseInactivityTimerOptions {
    inactivityTimeoutMinutes: number;
    warningMinutesBefore?: number;
    onWarning?: () => void;
    onLogout?: () => void;
}

export const useInactivityTimer = ({
    inactivityTimeoutMinutes,
    warningMinutesBefore = 5,
    onWarning,
    onLogout,
}: UseInactivityTimerOptions) => {
    const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);
    const [isWarningActive, setIsWarningActive] = useState(false);

    const timeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
    const intervalRef = useRef<NodeJS.Timeout | undefined>(undefined);
    const pingIntervalRef = useRef<NodeJS.Timeout | undefined>(undefined);
    const lastActivityRef = useRef<number>(0);
    const isWarningActiveRef = useRef(false);

    const inactivityThresholdMs = inactivityTimeoutMinutes * 60 * 1000;
    const warningThresholdMs = warningMinutesBefore * 60 * 1000;

    const resetActivity = useCallback(() => {
        lastActivityRef.current = Date.now() ?? 0;
        isWarningActiveRef.current = false;
        setIsWarningActive(false);
        setSecondsRemaining(null);

        // Clear existing timers
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        if (intervalRef.current) clearInterval(intervalRef.current);

        // Set new warning timeout
        timeoutRef.current = setTimeout(() => {
            isWarningActiveRef.current = true;
            setIsWarningActive(true);
            onWarning?.();

            // Start countdown timer when warning is active
            const warningStartTime = Date.now();
            intervalRef.current = setInterval(() => {
                const elapsed = Date.now() - warningStartTime;
                const remaining = Math.max(0, warningThresholdMs - elapsed);
                setSecondsRemaining(Math.ceil(remaining / 1000));

                if (remaining <= 0) {
                    clearInterval(intervalRef.current);
                    onLogout?.();
                }
            }, 1000);
        }, inactivityThresholdMs - warningThresholdMs);
    }, [inactivityThresholdMs, warningThresholdMs, onWarning, onLogout]);

    useEffect(() => {
        // Initialize timer on mount
        // eslint-disable-next-line react-hooks/set-state-in-effect
        resetActivity();
    }, [resetActivity]);

    useEffect(() => {
        // Start ping interval (ping the server every 5 minutes if there is activity to keep session alive)
        // This ensures the server-side session doesn't expire while the user is actively typing/moving mouse
        const pingIntervalMs = 5 * 60 * 1000;
        pingIntervalRef.current = setInterval(() => {
            if (!isWarningActiveRef.current) {
                // If the user isn't in warning state, they are active. Ping the backend.
                fetch('/keep-alive', { method: 'GET' }).catch(() => {});
            }
        }, pingIntervalMs);

        // Activity event listeners
        const handleActivity = () => {
            if (!isWarningActiveRef.current) {
                resetActivity();
            }
        };

        const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'];

        events.forEach((event) => {
            document.addEventListener(event, handleActivity, true);
        });

        return () => {
            // Cleanup
            events.forEach((event) => {
                document.removeEventListener(event, handleActivity, true);
            });

            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            if (intervalRef.current) clearInterval(intervalRef.current);
            if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
        };
    }, [resetActivity]);

    return {
        isWarningActive,
        secondsRemaining,
        resetActivity,
    };
};
