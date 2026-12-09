type Schedule = (callback: () => void, delay: number) => () => void;

/**
 * Prefer the decoded XSRF cookie, falling back to the document meta token.
 *
 * Returns no header when neither exists; the server still validates the request.
 */
export function competitionCsrfHeaders(
    cookieHeader: string,
    metaToken = '',
): Record<string, string> {
    const cookie = cookieHeader
        .split(';')
        .map((value) => value.trim())
        .find((value) => value.startsWith('XSRF-TOKEN='));
    if (cookie) {
        try {
            const token = decodeURIComponent(
                cookie.slice('XSRF-TOKEN='.length),
            );
            if (token) {
                return { 'X-XSRF-TOKEN': token };
            }
        } catch {
            return metaToken ? { 'X-CSRF-TOKEN': metaToken } : {};
        }
    }
    return metaToken ? { 'X-CSRF-TOKEN': metaToken } : {};
}

/** Preserve cancellation requested before an asynchronous reload supplies its cancel callback. */
export function createDeferredCancellation() {
    let requested = false;
    let cancel: (() => void) | undefined;
    return {
        register(callback: () => void) {
            cancel = callback;
            if (requested) {
                cancel();
            }
        },
        cancel() {
            if (requested) {
                return;
            }
            requested = true;
            cancel?.();
        },
    };
}

interface CompetitionRefreshOptions {
    reload: (finish: () => void, discardEdits: boolean) => void | (() => void);
    onPending: (pending: boolean) => void;
    schedule?: Schedule;
}

/**
 * Coalesce automatic reloads for 300 ms without overwriting active edits.
 *
 * Navigation, editing and in-flight work defer pending requests. Manual refresh
 * requests discardEdits when a reload can proceed; navigation still defers it.
 * reload must call finish on completion/cancellation and may return a cancel
 * callback. Dispose with the owning hook to cancel timers and active reloads.
 */
export function createCompetitionRefresh({
    reload,
    onPending,
    schedule = (callback, delay) => {
        const timer = setTimeout(callback, delay);
        return () => clearTimeout(timer);
    },
}: CompetitionRefreshOptions) {
    let editing = false;
    let visiting = false;
    let pending = false;
    let inFlight = false;
    let disposed = false;
    let discardEdits = false;
    let cancelTimer: (() => void) | undefined;
    let cancelReload: (() => void) | undefined;

    const setPending = (value: boolean) => {
        pending = value;
        if (!disposed) {
            onPending(value);
        }
    };

    const enqueue = (delay = 300) => {
        if (
            disposed ||
            !pending ||
            visiting ||
            inFlight ||
            (editing && !discardEdits) ||
            cancelTimer
        ) {
            return;
        }

        cancelTimer = schedule(() => {
            cancelTimer = undefined;
            if (
                disposed ||
                visiting ||
                inFlight ||
                (editing && !discardEdits)
            ) {
                return;
            }
            inFlight = true;
            const shouldDiscardEdits = discardEdits;
            discardEdits = false;
            setPending(false);
            cancelReload =
                reload(() => {
                    inFlight = false;
                    cancelReload = undefined;
                    enqueue();
                }, shouldDiscardEdits) ?? undefined;
        }, delay);
    };

    return {
        request() {
            if (disposed) {
                return;
            }
            setPending(true);
            enqueue();
        },
        setBlocked(value: boolean) {
            editing = value;
            if (value && inFlight && cancelReload) {
                setPending(true);
                cancelReload();
            }
            enqueue();
        },
        setVisiting(value: boolean) {
            visiting = value;
            if (value && inFlight && cancelReload) {
                setPending(true);
                cancelReload();
            }
            enqueue();
        },
        refresh() {
            if (disposed) {
                return;
            }
            discardEdits = true;
            setPending(true);
            cancelTimer?.();
            cancelTimer = undefined;
            enqueue(0);
        },
        dispose() {
            disposed = true;
            cancelTimer?.();
            cancelReload?.();
            cancelTimer = undefined;
        },
    };
}
