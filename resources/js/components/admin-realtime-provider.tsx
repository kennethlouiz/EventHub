import { router, usePage } from '@inertiajs/react';
import type Echo from 'laravel-echo';
import {
    createContext,
    useContext,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import type { PropsWithChildren } from 'react';
import type { RealtimeConfiguration } from '@/hooks/use-competition-updates';
import {
    adminLivePage,
    createAdminRefresh,
    parseAdminAttention,
} from '@/lib/admin-realtime';
import type { AdminAttention } from '@/lib/admin-realtime';
import {
    competitionCsrfHeaders,
    createDeferredCancellation,
} from '@/lib/competition-refresh';
import { attention as attentionRoute } from '@/routes/admin';

const AdminAttentionContext = createContext<AdminAttention | null>(null);

export function useAdminAttention(): AdminAttention | null {
    return useContext(AdminAttentionContext);
}

/**
 * Own one admin channel, recovery timer and refresh coordinator for the layout.
 *
 * The counts endpoint avoids running unrelated page controllers. Partial visits
 * preserve page/scroll state and never replace row props while dialogs are open.
 */
export function AdminRealtimeProvider({
    children,
    blocked = false,
}: PropsWithChildren<{ blocked?: boolean }>) {
    const { props, component } = usePage();
    const identity =
        props.auth.user?.role === 'admin' ? 'admin:' + props.auth.user.id : '';
    const configuration = JSON.stringify(props.realtime ?? null);
    const page = adminLivePage(component);
    const pageState = useRef({ page, blocked });
    const coordinator = useRef<ReturnType<typeof createAdminRefresh> | null>(
        null,
    );
    const [live, setLive] = useState<{
        identity: string;
        counts: AdminAttention;
    } | null>(null);

    useLayoutEffect(() => {
        pageState.current = { page, blocked };
        coordinator.current?.setPage(page, blocked);
    }, [page, blocked]);

    useEffect(() => {
        if (!identity) return;
        let disposed = false;
        let connected = false;
        let echo: Echo<'reverb'> | undefined;
        let stop = () => {};
        const lifetime = new AbortController();
        let foregroundVisits = 0;
        const config = JSON.parse(
            configuration,
        ) as RealtimeConfiguration | null;
        const refresh = createAdminRefresh({
            readCounts: async (signal) => {
                const response = await fetch(attentionRoute.url(), {
                    credentials: 'same-origin',
                    cache: 'no-store',
                    headers: { Accept: 'application/json' },
                    signal,
                });
                if (disposed || signal.aborted) return;
                if (
                    response.redirected ||
                    response.status === 401 ||
                    response.status === 403
                ) {
                    setLive({
                        identity,
                        counts: { pendingEvents: 0, pendingOrganizations: 0 },
                    });
                    stop();
                    return;
                }
                if (!response.ok) return;
                const counts = parseAdminAttention(await response.json());
                if (!disposed && !signal.aborted && counts)
                    setLive({ identity, counts });
            },
            reloadPage: (only, finish) => {
                const cancellation = createDeferredCancellation();
                router.reload({
                    only,
                    async: true,
                    onCancelToken: (token) =>
                        cancellation.register(token.cancel),
                    onFinish: finish,
                });
                return cancellation.cancel;
            },
        });
        coordinator.current = refresh;
        refresh.setPage(pageState.current.page, pageState.current.blocked);
        const pause = () =>
            refresh.setPaused(
                foregroundVisits > 0 || document.visibilityState !== 'visible',
            );
        const request = () => {
            if (!disposed) refresh.request();
        };
        const visibility = () => {
            pause();
            if (document.visibilityState === 'visible') request();
        };
        const removeStart = router.on('start', (event) => {
            if (
                !event.detail.visit.async ||
                event.detail.visit.method !== 'get'
            ) {
                foregroundVisits++;
                pause();
            }
        });
        const removeFinish = router.on('finish', (event) => {
            if (
                !event.detail.visit.async ||
                event.detail.visit.method !== 'get'
            ) {
                foregroundVisits = Math.max(0, foregroundVisits - 1);
                pause();
                request();
            }
        });
        const removeNavigate = router.on('navigate', (event) => {
            if (event.detail.page.props.auth?.user?.role !== 'admin') stop();
        });
        let tick = 0;
        const interval = setInterval(() => {
            if (disposed || document.visibilityState !== 'visible') return;
            tick++;
            if (!connected || tick % 2 === 0) request();
        }, 15000);
        window.addEventListener('online', request);
        window.addEventListener('focus', visibility);
        document.addEventListener('visibilitychange', visibility);

        stop = () => {
            if (disposed) return;
            disposed = true;
            lifetime.abort();
            refresh.dispose();
            clearInterval(interval);
            window.removeEventListener('online', request);
            window.removeEventListener('focus', visibility);
            document.removeEventListener('visibilitychange', visibility);
            removeStart();
            removeFinish();
            removeNavigate();
            echo?.disconnect();
            if (coordinator.current === refresh) coordinator.current = null;
        };

        pause();
        request();
        if (config?.enabled && config.key) {
            void Promise.all([import('laravel-echo'), import('pusher-js')])
                .then(([{ default: EchoClient }, { default: Pusher }]) => {
                    if (disposed) return;
                    echo = new EchoClient({
                        broadcaster: 'reverb',
                        Pusher,
                        key: config.key,
                        wsHost: config.host,
                        wsPort: config.port,
                        wssPort: config.port,
                        forceTLS: config.scheme === 'https',
                        enabledTransports: ['ws', 'wss'],
                        authorizer: (channel) => ({
                            authorize(socketId, callback) {
                                const csrf =
                                    document.querySelector<HTMLMetaElement>(
                                        'meta[name="csrf-token"]',
                                    )?.content ?? '';
                                void fetch(config.authEndpoint, {
                                    method: 'POST',
                                    credentials: 'same-origin',
                                    signal: lifetime.signal,
                                    headers: {
                                        Accept: 'application/json',
                                        'Content-Type':
                                            'application/x-www-form-urlencoded',
                                        ...competitionCsrfHeaders(
                                            document.cookie,
                                            csrf,
                                        ),
                                    },
                                    body: new URLSearchParams({
                                        socket_id: socketId,
                                        channel_name: channel.name,
                                    }),
                                })
                                    .then(async (response) => {
                                        if (!response.ok)
                                            throw new Error(
                                                'Admin channel authorization failed.',
                                            );
                                        const data = await response.json();
                                        if (!disposed) callback(null, data);
                                    })
                                    .catch((error: unknown) => {
                                        if (!disposed)
                                            callback(
                                                error instanceof Error
                                                    ? error
                                                    : new Error(
                                                          'Admin channel authorization failed.',
                                                      ),
                                                null,
                                            );
                                    });
                            },
                        }),
                    });
                    echo.connector.pusher.connection.bind(
                        'state_change',
                        ({ current }: { current: string }) => {
                            if (current !== 'connected') connected = false;
                        },
                    );
                    echo.private('admin.overview')
                        .listen('.AdminOverviewUpdated', request)
                        .subscribed(() => {
                            if (!disposed) {
                                connected = true;
                                request();
                            }
                        })
                        .error(() => {
                            connected = false;
                        });
                })
                .catch(() => {
                    connected = false;
                });
        }
        return stop;
    }, [configuration, identity]);

    const counts = identity
        ? live?.identity === identity
            ? live.counts
            : (props.adminAttention ?? null)
        : null;
    return (
        <AdminAttentionContext.Provider value={counts}>
            {children}
        </AdminAttentionContext.Provider>
    );
}
