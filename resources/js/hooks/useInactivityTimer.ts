import { router } from '@inertiajs/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { clearEventDraftSession } from '@/lib/event-drafts';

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

/**
 * Coordinate browser idle warnings, keepalive and cross-tab logout.
 *
 * inactivityTimeoutMinutes starts the warning; its duration is added to idle
 * time. warningSeconds takes precedence over warningMinutes/its legacy alias.
 * Browser activity does not replace server session/authorization enforcement.
 * Logout clears local draft/session state; effects clean up their timers,
 * activity/storage listeners and keepalive interval.
 */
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
        : Math.max(0.1, countdownMinutes ?? 0.5) * 60 * 1000;
    const totalAllowedMs = idleTimeoutMs + countdownDurationMs;

    // Stable refs for options so re-renders do not reset or restart timers
    const onWarningRef = useRef(onWarning);

    const onLogoutRef = useRef(onLogout);

    const idleTimeoutMsRef = useRef(idleTimeoutMs);

    const totalAllowedMsRef = useRef(totalAllowedMs);
    useLayoutEffect(() => {
        onWarningRef.current = onWarning;
        onLogoutRef.current = onLogout;
        idleTimeoutMsRef.current = idleTimeoutMs;
        totalAllowedMsRef.current = totalAllowedMs;
    }, [onWarning, onLogout, idleTimeoutMs, totalAllowedMs]);

    const lastActivityRef = useRef<number>(0);
    const isWarningActiveRef = useRef(false);
    const hasLoggedOutRef = useRef(false);

    const performLogout = useCallback(() => {
        if (hasLoggedOutRef.current) {
            return;
        }
        hasLoggedOutRef.current = true;
        clearEventDraftSession();

        try {
            localStorage.setItem(STORAGE_KEY_LOGGED_OUT, String(Date.now()));
            sessionStorage.clear();
            router.clearHistory();
        } catch {
            // Ignore storage errors
        }

        if (onLogoutRef.current) {
            onLogoutRef.current();
        } else {
            router.post('/logout', {}, { replace: true });
        }
    }, []);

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
    }, []);

    useEffect(() => {
        lastActivityRef.current = Date.now();

        // 1. Ticker loop: checks elapsed time every 500ms against real Date.now()
        const checkInterval = setInterval(() => {
            if (hasLoggedOutRef.current) {
                return;
            }

            // Sync from localStorage if another tab was active more recently
            try {
                const stored = localStorage.getItem(STORAGE_KEY_LAST_ACTIVE);
                if (stored) {
                    const storedTime = parseInt(stored, 10);
                    if (storedTime && storedTime > lastActivityRef.current) {
                        lastActivityRef.current = storedTime;
                        if (isWarningActiveRef.current) {
                            isWarningActiveRef.current = false;
                            setIsWarningActive(false);
                            setSecondsRemaining(null);
                        }
                    }
                }
            } catch {
                // Ignore storage errors
            }

            const elapsed = Date.now() - lastActivityRef.current;
            const currentIdleMs = idleTimeoutMsRef.current;
            const currentTotalMs = totalAllowedMsRef.current;

            if (elapsed >= currentTotalMs) {
                setSecondsRemaining(0);
                performLogout();
            } else if (elapsed >= currentIdleMs) {
                if (!isWarningActiveRef.current) {
                    isWarningActiveRef.current = true;
                    setIsWarningActive(true);
                    onWarningRef.current?.();
                }

                const remainingMs = Math.max(0, currentTotalMs - elapsed);
                setSecondsRemaining(Math.ceil(remainingMs / 1000));
            } else {
                if (isWarningActiveRef.current) {
                    isWarningActiveRef.current = false;
                    setIsWarningActive(false);
                    setSecondsRemaining(null);
                }
            }
        }, 500);

        // 2. Keep-alive ping interval every 4 minutes while user is active
        const pingInterval = setInterval(() => {
            if (!isWarningActiveRef.current && !hasLoggedOutRef.current) {
                fetch('/keep-alive', { method: 'GET' }).catch(() => {});
            }
        }, 4 * 60 * 1000);

        // 3. User activity listeners (throttled)
        let lastReportedTime = 0;
        const handleActivity = () => {
            // Once warning modal is active, user must explicitly click "Stay Logged In"
            if (isWarningActiveRef.current || hasLoggedOutRef.current) {
                return;
            }

            const now = Date.now();
            if (now - lastReportedTime > 1000) {
                lastReportedTime = now;
                lastActivityRef.current = now;
                try {
                    localStorage.setItem(STORAGE_KEY_LAST_ACTIVE, String(now));
                } catch {
                    // Ignore storage errors
                }
            }
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible' && !hasLoggedOutRef.current) {
                const elapsed = Date.now() - lastActivityRef.current;
                if (elapsed >= totalAllowedMsRef.current) {
                    performLogout();
                }
            }
        };

        const handleStorage = (e: StorageEvent) => {
            if (e.key === STORAGE_KEY_LAST_ACTIVE && e.newValue) {
                const remoteTime = parseInt(e.newValue, 10);
                if (remoteTime && remoteTime > lastActivityRef.current) {
                    lastActivityRef.current = remoteTime;
                    if (isWarningActiveRef.current) {
                        isWarningActiveRef.current = false;
                        setIsWarningActive(false);
                        setSecondsRemaining(null);
                    }
                }
            } else if (e.key === STORAGE_KEY_LOGGED_OUT) {
                performLogout();
            }
        };

        const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
        events.forEach((event) => {
            document.addEventListener(event, handleActivity, { capture: true, passive: true });
        });

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('focus', handleVisibilityChange);
        window.addEventListener('storage', handleStorage);

        return () => {
            clearInterval(checkInterval);
            clearInterval(pingInterval);

            events.forEach((event) => {
                document.removeEventListener(event, handleActivity, true);
            });

            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('focus', handleVisibilityChange);
            window.removeEventListener('storage', handleStorage);
        };
    }, [performLogout]);

    return {
        isWarningActive,
        secondsRemaining,
        resetActivity,
        performLogout,
    };
};
