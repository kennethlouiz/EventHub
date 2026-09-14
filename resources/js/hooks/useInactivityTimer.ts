import { router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseInactivityTimerOptions {
    inactivityTimeoutMinutes?: number;
    warningMinutes?: number;
    warningSeconds?: number;
    warningMinutesBefore?: number;
    onWarning?: () => void;
    onLogout?: () => void;
}

const STORAGE_KEY_LAST_ACTIVE = 'eventhub_last_active_at';
const STORAGE_KEY_LOGGED_OUT = 'eventhub_session_logged_out';

export const useInactivityTimer = ({
    inactivityTimeoutMinutes = 1,
    warningMinutes,
    warningSeconds,
    warningMinutesBefore,
    onWarning,
    onLogout,
}: UseInactivityTimerOptions) => {
    const countdownMinutes = warningMinutes ?? warningMinutesBefore;

    const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);
    const [isWarningActive, setIsWarningActive] = useState(false);

    const idleTimeoutMs = Math.max(0.1, inactivityTimeoutMinutes) * 60 * 1000;
    const countdownDurationMs = warningSeconds !== undefined
        ? Math.max(1, warningSeconds) * 1000
        : Math.max(0.1, countdownMinutes ?? 1) * 60 * 1000;
    const totalAllowedMs = idleTimeoutMs + countdownDurationMs;

    const timeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
    const intervalRef = useRef<NodeJS.Timeout | undefined>(undefined);
    const pingIntervalRef = useRef<NodeJS.Timeout | undefined>(undefined);
    const lastActivityRef = useRef<number>(Date.now());
    const isWarningActiveRef = useRef(false);
    const hasLoggedOutRef = useRef(false);

    const performLogout = useCallback(() => {
        if (hasLoggedOutRef.current) {
            return;
        }
        hasLoggedOutRef.current = true;

        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        if (intervalRef.current) clearInterval(intervalRef.current);
        if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);

        try {
            localStorage.setItem(STORAGE_KEY_LOGGED_OUT, String(Date.now()));
        } catch {
            // Ignore storage errors
        }

        if (onLogout) {
            onLogout();
        } else {
            router.post('/logout');
        }
    }, [onLogout]);

    const startCountdown = useCallback(() => {
        if (hasLoggedOutRef.current) {
            return;
        }

        isWarningActiveRef.current = true;
        setIsWarningActive(true);
        onWarning?.();

        const elapsedSinceActive = Date.now() - lastActivityRef.current;
        const remainingMs = Math.max(0, totalAllowedMs - elapsedSinceActive);
        setSecondsRemaining(Math.ceil(remainingMs / 1000));

        if (intervalRef.current) {
            clearInterval(intervalRef.current);
        }

        intervalRef.current = setInterval(() => {
            const currentElapsed = Date.now() - lastActivityRef.current;
            const remaining = Math.max(0, totalAllowedMs - currentElapsed);
            const remainingSecs = Math.ceil(remaining / 1000);

            setSecondsRemaining(remainingSecs);

            if (remaining <= 0) {
                if (intervalRef.current) {
                    clearInterval(intervalRef.current);
                }
                performLogout();
            }
        }, 1000);
    }, [totalAllowedMs, onWarning, performLogout]);

    const resetActivity = useCallback((syncStorage = true) => {
        if (hasLoggedOutRef.current) {
            return;
        }

        const now = Date.now();
        lastActivityRef.current = now;
        isWarningActiveRef.current = false;
        setIsWarningActive(false);
        setSecondsRemaining(null);

        if (syncStorage) {
            try {
                localStorage.setItem(STORAGE_KEY_LAST_ACTIVE, String(now));
            } catch {
                // Ignore storage errors
            }
        }

        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        if (intervalRef.current) clearInterval(intervalRef.current);

        // Schedule countdown start after 10 minutes of inactivity
        timeoutRef.current = setTimeout(() => {
            startCountdown();
        }, idleTimeoutMs);
    }, [idleTimeoutMs, startCountdown]);

    const checkInactivityState = useCallback(() => {
        if (hasLoggedOutRef.current) {
            return;
        }

        let latestStored = 0;
        try {
            const stored = localStorage.getItem(STORAGE_KEY_LAST_ACTIVE);
            if (stored) {
                latestStored = parseInt(stored, 10) || 0;
            }
        } catch {
            // Ignore
        }

        if (latestStored > lastActivityRef.current) {
            lastActivityRef.current = latestStored;
        }

        const elapsed = Date.now() - lastActivityRef.current;

        if (elapsed >= totalAllowedMs) {
            performLogout();
        } else if (elapsed >= idleTimeoutMs) {
            startCountdown();
        } else {
            if (isWarningActiveRef.current) {
                resetActivity(false);
            } else {
                const remainingToIdle = idleTimeoutMs - elapsed;
                if (timeoutRef.current) clearTimeout(timeoutRef.current);
                timeoutRef.current = setTimeout(() => {
                    startCountdown();
                }, remainingToIdle);
            }
        }
    }, [idleTimeoutMs, totalAllowedMs, performLogout, startCountdown, resetActivity]);

    useEffect(() => {
        resetActivity();
    }, [resetActivity]);

    useEffect(() => {
        // Keep session alive every 4 minutes while user is active
        const pingIntervalMs = 4 * 60 * 1000;
        pingIntervalRef.current = setInterval(() => {
            if (!isWarningActiveRef.current && !hasLoggedOutRef.current) {
                fetch('/keep-alive', { method: 'GET' }).catch(() => {});
            }
        }, pingIntervalMs);

        let lastEventTime = 0;
        const handleActivity = () => {
            // If the warning dialog is currently showing, user must explicitly click "Stay Logged In"
            if (isWarningActiveRef.current || hasLoggedOutRef.current) {
                return;
            }

            const now = Date.now();
            if (now - lastEventTime > 1500) {
                lastEventTime = now;
                resetActivity(true);
            }
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                checkInactivityState();
            }
        };

        const handleFocus = () => {
            checkInactivityState();
        };

        const handleStorage = (e: StorageEvent) => {
            if (e.key === STORAGE_KEY_LAST_ACTIVE && e.newValue) {
                const remoteTime = parseInt(e.newValue, 10);
                if (remoteTime && remoteTime > lastActivityRef.current) {
                    lastActivityRef.current = remoteTime;
                    if (isWarningActiveRef.current) {
                        resetActivity(false);
                    }
                }
            } else if (e.key === STORAGE_KEY_LOGGED_OUT) {
                performLogout();
            }
        };

        const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
        events.forEach((event) => {
            document.addEventListener(event, handleActivity, { capture: true, passive: true });
        });

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('focus', handleFocus);
        window.addEventListener('storage', handleStorage);

        return () => {
            events.forEach((event) => {
                document.removeEventListener(event, handleActivity, true);
            });

            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('focus', handleFocus);
            window.removeEventListener('storage', handleStorage);

            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            if (intervalRef.current) clearInterval(intervalRef.current);
            if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
        };
    }, [resetActivity, checkInactivityState, performLogout]);

    return {
        isWarningActive,
        secondsRemaining,
        resetActivity,
        performLogout,
    };
};
