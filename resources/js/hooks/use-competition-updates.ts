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

export interface LiveSportScoreMessage {
    event_id: number;
    match_id: number;
    home_score: number;
    away_score: number;
    score_display: string | null;
}

interface CompetitionUpdatesOptions {
    eventIds: number[];
    only: string[];
    blocked?: boolean;
    onLiveScore?: (message: LiveSportScoreMessage) => void;
}

/**
 * Keep competition props current through private broadcasts and polling fallback.
 *
 * Event IDs become one subscription set for the authenticated actor. Automatic
 * partial reloads wait while blocked by editing/navigation; manual refresh can
 * discard edits. Live-score callbacks handle transient score payloads.
 * Visible tabs poll every 15 seconds, skipping alternate ticks while connected.
 * Teardown removes router/browser listeners, timers and realtime subscriptions.
 */
export function useCompetitionUpdates({
    eventIds,
    only,
    blocked = false,
    onLiveScore,
}: CompetitionUpdatesOptions) {
    const { realtime, auth } = usePage<{
        realtime?: RealtimeConfiguration;
        auth: { user?: { id: number; role: string } | null };
    }>().props;
    const [pending, setPending] = useState(false);
    const coordinator = useRef<ReturnType<
        typeof createCompetitionRefresh
    > | null>(null);
    const blockedRef = useRef(blocked);
    const onlyRef = useRef(only);
    const onLiveScoreRef = useRef(onLiveScore);
    blockedRef.current = blocked;
    onlyRef.current = only;
    onLiveScoreRef.current = onLiveScore;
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
            return () => {
                stop();
                removeStart();
                removeFinish();
                removeNavigate();
                coordinator.current = null;
            };
        }

        let fallbackTicks = 0;
        const fallback = setInterval(() => {
            if (!disposed && document.visibilityState === 'visible') {
                fallbackTicks += 1;
                if (connected && fallbackTicks % 2 !== 0) {
                    return;
                }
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
                            .listen(
                                '.LiveSportScoreUpdated',
                                (message: LiveSportScoreMessage) => {
                                    if (message.event_id === eventId) {
                                        onLiveScoreRef.current?.(message);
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
                                refresh.request();
                            })
                            .error(() => {
                                if (!disposed) {
                                    connected = false;
                                    subscriptions.delete(eventId);
                                }
                            });
                    });
                })
                .catch(() => {
                    if (!disposed) {
                        connected = false;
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
    return { pending, refresh };
}
