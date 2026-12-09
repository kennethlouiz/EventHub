import type { NavItem } from '@/types/navigation';

export interface AdminAttention {
    pendingEvents: number;
    pendingOrganizations: number;
}

export type AdminLivePage = 'organizations' | 'events' | null;

/** Decode the private counts endpoint without replacing good counts with malformed data. */
export function parseAdminAttention(value: unknown): AdminAttention | null {
    if (value === null || typeof value !== 'object') return null;
    const data = value as Record<string, unknown>;
    for (const key of ['pendingEvents', 'pendingOrganizations']) {
        if (
            typeof data[key] !== 'number' ||
            !Number.isSafeInteger(data[key]) ||
            data[key] < 0
        ) {
            return null;
        }
    }
    return {
        pendingEvents: data.pendingEvents as number,
        pendingOrganizations: data.pendingOrganizations as number,
    };
}

export function adminLivePage(component: string): AdminLivePage {
    if (component === 'admin/organizations') return 'organizations';
    if (component === 'admin/events') return 'events';
    return null;
}

/** Counts/groupings can refresh during dialogs; row replacement waits until they close. */
export function adminReloadProps(
    page: AdminLivePage,
    includeRows: boolean,
): string[] {
    if (!page) return [];
    const props = ['stats', 'departmentCounts', 'institutionalCount'];
    if (page === 'events') props.push('unassignedCount');
    if (includeRows) {
        props.push(page === 'events' ? 'events' : 'organizations');
        if (page === 'organizations') props.push('pendingUpdateRequests');
    }
    return props;
}

export function withAdminAttention(
    items: NavItem[],
    counts: AdminAttention,
): NavItem[] {
    return items.map((item) => {
        if (item.href === '/admin/organizations') {
            const count = counts.pendingOrganizations;
            return {
                ...item,
                badge: count,
                badgeLabel:
                    count +
                    ' pending organization registration' +
                    (count === 1 ? '' : 's'),
            };
        }
        if (item.href === '/admin/events') {
            const count = counts.pendingEvents;
            return {
                ...item,
                badge: count,
                badgeLabel:
                    count +
                    ' event' +
                    (count === 1 ? '' : 's') +
                    ' awaiting verification',
            };
        }
        return item;
    });
}

type Schedule = (callback: () => void, delay: number) => () => void;

interface AdminRefreshOptions {
    readCounts: (signal: AbortSignal) => Promise<void>;
    reloadPage: (only: string[], finish: () => void) => (() => void) | void;
    schedule?: Schedule;
}

interface PageReload {
    rows: boolean;
    cancel?: () => void;
}

/**
 * Coalesce admin invalidations while keeping counts independent of table editing.
 *
 * Pause during user visits/hidden tabs. Dialogs defer rows but permit summary and
 * badge updates. Cancel full-row reloads if a dialog opens before completion.
 * reloadPage must call finish when done; dispose cancels both network lanes.
 */
export function createAdminRefresh({
    readCounts,
    reloadPage,
    schedule = (callback, delay) => {
        const timer = setTimeout(callback, delay);
        return () => clearTimeout(timer);
    },
}: AdminRefreshOptions) {
    let page: AdminLivePage = null;
    let blocked = false;
    let paused = false;
    let disposed = false;
    let countsPending = false;
    let summaryPending = false;
    let rowsPending = false;
    let cancelTimer: (() => void) | undefined;
    let countsRequest: AbortController | undefined;
    let pageRequest: PageReload | undefined;

    const hasWork = () =>
        !disposed &&
        !paused &&
        ((countsPending && !countsRequest) ||
            (page &&
                !pageRequest &&
                (summaryPending || (rowsPending && !blocked))));

    const enqueue = () => {
        if (!hasWork() || cancelTimer) return;
        cancelTimer = schedule(() => {
            cancelTimer = undefined;
            if (!hasWork()) return;
            if (countsPending && !countsRequest) {
                countsPending = false;
                const request = new AbortController();
                countsRequest = request;
                void Promise.resolve()
                    .then(() => {
                        if (!request.signal.aborted)
                            return readCounts(request.signal);
                    })
                    .catch(() => {
                        // Keep last known counts; the next broadcast/poll retries.
                    })
                    .finally(() => {
                        if (countsRequest === request)
                            countsRequest = undefined;
                        enqueue();
                    });
            }
            if (
                page &&
                !pageRequest &&
                (summaryPending || (rowsPending && !blocked))
            ) {
                const includeRows = rowsPending && !blocked;
                summaryPending = false;
                if (includeRows) rowsPending = false;
                const request: PageReload = { rows: includeRows };
                pageRequest = request;
                request.cancel =
                    reloadPage(adminReloadProps(page, includeRows), () => {
                        if (pageRequest === request) {
                            pageRequest = undefined;
                            enqueue();
                        }
                    }) ?? undefined;
            }
        }, 300);
    };

    const cancelPage = (retry: boolean) => {
        const request = pageRequest;
        pageRequest = undefined;
        if (retry && request) {
            summaryPending = true;
            rowsPending ||= request.rows;
        }
        request?.cancel?.();
    };

    return {
        request() {
            if (disposed) return;
            countsPending = true;
            if (page) {
                summaryPending = true;
                rowsPending = true;
            }
            enqueue();
        },
        setPage(next: AdminLivePage, editing: boolean) {
            if (disposed) return;
            if (page !== next) {
                cancelPage(false);
                summaryPending = false;
                rowsPending = false;
                page = next;
            }
            blocked = editing;
            if (blocked && pageRequest?.rows) cancelPage(true);
            enqueue();
        },
        setPaused(value: boolean) {
            if (disposed) return;
            paused = value;
            if (value) {
                cancelTimer?.();
                cancelTimer = undefined;
                if (countsRequest) {
                    countsPending = true;
                    countsRequest.abort();
                }
                cancelPage(true);
            }
            enqueue();
        },
        dispose() {
            disposed = true;
            cancelTimer?.();
            cancelTimer = undefined;
            countsRequest?.abort();
            cancelPage(false);
        },
    };
}
