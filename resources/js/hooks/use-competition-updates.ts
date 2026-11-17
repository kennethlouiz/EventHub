import { router, usePage } from '@inertiajs/react';
import type Echo from 'laravel-echo';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
    competitionCsrfHeaders,
    createCompetitionRefresh,
    createDeferredCancellation,
} from '@/lib/competition-refresh';

export interface RealtimeConfiguration {
    enabled: boolean;
    key: string;
    host: string;
    port: number;
    scheme: 'http' | 'https';
    authEndpoint: string;
}

export type CompetitionConnectionState =
    | 'connecting'
    | 'live'
    | 'reconnecting'
    | 'polling';

interface CompetitionUpdatesOptions {
    eventIds: number[];
    only: string[];
    blocked?: boolean;
}

export function useCompetitionUpdates({
    eventIds,
    only,
    blocked = false,
}: CompetitionUpdatesOptions) {
    const { realtime, auth } = usePage<{
        realtime?: RealtimeConfiguration;
        auth: { user?: { id: number; role: string } | null };
    }>().props;
    const [state, setState] =
        useState<CompetitionConnectionState>('connecting');
    const [pending, setPending] = useState(false);
    const coordinator = useRef<ReturnType<
        typeof createCompetitionRefresh
    > | null>(null);
    const blockedRef = useRef(blocked);
    const onlyRef = useRef(only);
    blockedRef.current = blocked;
    onlyRef.current = only;
    const ids = [...new Set(eventIds)].sort((a, b) => a - b).join(',');
    const configuration = JSON.stringify(realtime ?? null);
    const identity = auth.user ? `${auth.user.role}:${auth.user.id}` : '';

    useEffect(() => {
        let disposed = false;
        let echo: Echo<'reverb'> | undefined;
        let connected = false;
        let submitting = false;
        const subscriptions = new Set<number>();
        const config = JSON.parse(
            configuration,
        ) as RealtimeConfiguration | null;
        const subscribedIds = ids ? ids.split(',').map(Number) : [];
        const refresh = createCompetitionRefresh({
            onPending: setPending,
            reload: (finish, discardEdits) => {
                if (discardEdits) {
                    window.location.reload();
                    return;
                }
                const cancellation = createDeferredCancellation();
                router.reload({
                    only: onlyRef.current,
                    async: true,
                    onCancelToken: (token) => {
                        cancellation.register(token.cancel);
                        if (disposed || blockedRef.current || submitting) {
                            cancellation.cancel();
                        }
                    },
                    onCancel: () => refresh.request(),
                    onFinish: finish,
                });
                return cancellation.cancel;
            },
        });
        refresh.setBlocked(blockedRef.current);
        coordinator.current = refresh;

        const stop = () => {
            disposed = true;
            refresh.dispose();
            echo?.disconnect();
        };

        const removeStart = router.on('start', (event) => {
            if (event.detail.visit.method !== 'get') {
                submitting = true;
                refresh.setVisiting(true);
            }
        });
        const removeFinish = router.on('finish', (event) => {
            if (event.detail.visit.method !== 'get') {
                submitting = false;
                refresh.setVisiting(false);
            }
        });
        const removeNavigate = router.on('navigate', (event) => {
            if (
                !(
                    event.detail.page.props.auth as
                        | { user?: unknown }
                        | undefined
                )?.user
            ) {
                stop();
            }
        });

        if (!identity || subscribedIds.length === 0) {
            setState('polling');
            return () => {
                stop();
                removeStart();
                removeFinish();
                removeNavigate();
                coordinator.current = null;
            };
        }

        setState(config?.enabled && config.key ? 'connecting' : 'polling');
        const fallback = setInterval(() => {
            if (
                !disposed &&
                !connected &&
                document.visibilityState === 'visible'
            ) {
                refresh.request();
            }
        }, 15_000);

        const reconnect = () => {
            if (!disposed) {
                refresh.request();
            }
        };
        window.addEventListener('online', reconnect);
        const visibility = () => {
            if (document.visibilityState === 'visible') {
                reconnect();
            }
        };
        document.addEventListener('visibilitychange', visibility);

        if (config?.enabled && config.key) {
            void Promise.all([import('laravel-echo'), import('pusher-js')])
                .then(([{ default: EchoClient }, { default: Pusher }]) => {
                    if (disposed) {
                        return;
                    }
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
                                        if (!response.ok) {
                                            throw new Error(
                                                'Unable to authorize scoring updates.',
                                            );
                                        }
                                        const result = await response.json();
                                        if (!disposed) {
                                            callback(null, result);
                                        }
                                    })
                                    .catch((error: unknown) => {
                                        if (!disposed) {
                                            callback(
                                                error instanceof Error
                                                    ? error
                                                    : new Error(
                                                          'Unable to authorize scoring updates.',
                                                      ),
                                                null,
                                            );
                                        }
                                    });
                            },
                        }),
                    });
                    echo.connector.pusher.connection.bind(
                        'state_change',
                        ({ current }: { current: string }) => {
                            if (disposed) {
                                return;
                            }
                            if (current !== 'connected') {
                                connected = false;
                                subscriptions.clear();
                                setState('reconnecting');
                            }
                        },
                    );
                    subscribedIds.forEach((eventId) => {
                        echo!
                            .private(`competition.${eventId}`)
                            .listen(
                                '.CompetitionUpdated',
                                (message: { event_id: number }) => {
                                    if (message.event_id === eventId) {
                                        refresh.request();
                                    }
                                },
                            )
                            .subscribed(() => {
                                if (disposed) {
                                    return;
                                }
                                subscriptions.add(eventId);
                                connected =
                                    subscriptions.size === subscribedIds.length;
                                setState(connected ? 'live' : 'connecting');
                                refresh.request();
                            })
                            .error(() => {
                                if (!disposed) {
                                    connected = false;
                                    subscriptions.delete(eventId);
                                    setState('reconnecting');
                                }
                            });
                    });
                })
                .catch(() => {
                    if (!disposed) {
                        connected = false;
                        setState('reconnecting');
                    }
                });
        }

        return () => {
            stop();
            clearInterval(fallback);
            window.removeEventListener('online', reconnect);
            document.removeEventListener('visibilitychange', visibility);
            removeStart();
            removeFinish();
            removeNavigate();
            coordinator.current = null;
        };
    }, [configuration, identity, ids]);

    useEffect(() => {
        coordinator.current?.setBlocked(blocked);
    }, [blocked]);

    const refresh = useCallback(() => coordinator.current?.refresh(), []);
    return { state, pending, refresh };
}
