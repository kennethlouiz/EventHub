import { CheckCircle2, RefreshCcw } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import QRCode from 'react-qr-code';

import { show as attendanceQr } from '@/actions/App/Http/Controllers/Student/AttendanceQrController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { AttendanceSessionResource } from '@/types';

interface QrResponse {
    ok?: boolean;
    token?: string;
    expires_in?: number;
    window_seconds?: number;
    event_title?: string;
    student_name?: string;
    message?: string;
    code?: string;
    session?: AttendanceSessionResource;
    sessions?: AttendanceSessionResource[];
}

interface EventQrTicketProps {
    eventId: number;
    eventTitle: string;
    eventSchedule: string;
    initialSessions?: AttendanceSessionResource[];
}

function sessionBadge(session: AttendanceSessionResource) {
    if (session.has_checked_in) {
        return (
            <Badge
                className={
                    session.attendance_status === 'late'
                        ? 'border-none bg-amber-600 text-white'
                        : 'border-none bg-green-500/90 text-white'
                }
            >
                {session.attendance_status === 'late'
                    ? 'Checked in — Late'
                    : 'Checked in'}
            </Badge>
        );
    }

    if (session.status === 'open' && session.has_started === false) {
        return <Badge variant="outline">Not started</Badge>;
    }

    if (session.is_available === false && session.has_started) {
        return <Badge variant="secondary">Not checked in</Badge>;
    }

    if (session.status === 'open') {
        return (
            <Badge className="border-none bg-blue-500/90 text-white">
                Open now
            </Badge>
        );
    }

    if (session.status === 'closed') {
        return <Badge variant="secondary">Closed</Badge>;
    }

    return <Badge variant="outline">Waiting</Badge>;
}

export function EventQrTicket({
    eventId,
    eventTitle,
    eventSchedule,
    initialSessions = [],
}: EventQrTicketProps) {
    const [token, setToken] = useState<string | null>(null);
    const [timeLeft, setTimeLeft] = useState(10);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [activeSession, setActiveSession] =
        useState<AttendanceSessionResource | null>(null);
    const [sessions, setSessions] =
        useState<AttendanceSessionResource[]>(initialSessions);

    const fetchQr = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            const response = await fetch(attendanceQr.url(eventId), {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
            });

            const data: QrResponse = await response.json();

            if (data.sessions) {
                setSessions(data.sessions);
            }

            if (!response.ok || !data.token) {
                setToken(null);
                setActiveSession(data.session ?? null);
                setError(data.message ?? 'Unable to load QR code.');
                return;
            }

            setToken(data.token);
            setTimeLeft(data.expires_in ?? data.window_seconds ?? 10);
            setActiveSession(data.session ?? null);
        } catch {
            setError('Unable to load QR code. Please try again.');
            setToken(null);
        } finally {
            setIsLoading(false);
        }
    }, [eventId]);

    useEffect(() => {
        void fetchQr();
    }, [fetchQr]);

    useEffect(() => {
        if (!token) {
            return;
        }

        if (timeLeft <= 0) {
            void fetchQr();
            return;
        }

        const timer = setTimeout(
            () => setTimeLeft((current) => current - 1),
            1000,
        );

        return () => clearTimeout(timer);
    }, [timeLeft, fetchQr, token]);

    useEffect(() => {
        if (token) {
            return;
        }

        const poll = setInterval(() => {
            void fetchQr();
        }, 4000);

        return () => clearInterval(poll);
    }, [token, fetchQr]);

    const qrContainerRef = useRef<HTMLDivElement>(null);
    const [qrSize, setQrSize] = useState(224);

    useLayoutEffect(() => {
        const element = qrContainerRef.current;
        if (!element) {
            return;
        }

        const updateSize = () => {
            const width = element.clientWidth;
            const next = Math.min(256, Math.max(200, Math.floor(width)));
            setQrSize(next);
        };

        updateSize();
        const observer = new ResizeObserver(updateSize);
        observer.observe(element);

        return () => observer.disconnect();
    }, [token]);

    return (
        <div className="flex w-full min-w-0 flex-col items-center justify-center space-y-4 py-4">
            {token ? (
                <>
                    <div className="w-full max-w-[min(16rem,80vw)]">
                        <div className="rounded-xl border-4 border-dashed border-black bg-white p-3 sm:p-4">
                            {isLoading && !token ? (
                                <div className="aspect-square w-full animate-pulse rounded-lg bg-muted" />
                            ) : (
                                <div
                                    ref={qrContainerRef}
                                    className="mx-auto aspect-square w-full max-w-[16rem]"
                                >
                                    <QRCode
                                        value={token}
                                        size={qrSize}
                                        bgColor="#ffffff"
                                        fgColor="#000000"
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 rounded-full border border-border bg-muted/50 px-4 py-1.5 text-[11px] font-medium">
                        <RefreshCcw
                            className={`h-3 w-3 text-primary ${timeLeft <= 3 ? 'animate-spin' : ''}`}
                        />
                        <span className="text-muted-foreground">
                            Refreshing in{' '}
                            <span className="font-bold text-primary">
                                {timeLeft}s
                            </span>
                        </span>
                    </div>

                    {activeSession && (
                        <Badge className="border-none bg-blue-500/90 text-white">
                            Showing QR for{' '}
                            {activeSession.display_name ?? activeSession.name}
                        </Badge>
                    )}
                </>
            ) : (
                <div className="w-full space-y-3 rounded-xl border bg-muted/30 p-4 text-center">
                    {isLoading ? (
                        <div className="mx-auto size-24 animate-pulse rounded-lg bg-muted" />
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            {error ??
                                'No attendance session is open right now.'}
                        </p>
                    )}
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void fetchQr()}
                    >
                        <RefreshCcw className="mr-2 size-3.5" /> Refresh
                    </Button>
                </div>
            )}

            <div className="text-center">
                <p className="text-lg font-bold">{eventTitle}</p>
                <p className="text-sm text-muted-foreground">{eventSchedule}</p>
            </div>

            {sessions.length > 0 && (
                <div className="w-full space-y-2">
                    <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                        Sessions ·{' '}
                        {
                            sessions.filter((session) => session.has_checked_in)
                                .length
                        }{' '}
                        of {sessions.length} attended
                    </p>
                    {sessions.map((session) => (
                        <div
                            key={session.id}
                            className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                        >
                            <div className="flex min-w-0 items-center gap-2">
                                {session.has_checked_in && (
                                    <CheckCircle2 className="size-4 shrink-0 text-green-600" />
                                )}
                                <div className="min-w-0">
                                    <p
                                        className="truncate font-medium"
                                        title={session.name}
                                    >
                                        {session.name}
                                    </p>
                                    {session.schedule_label && (
                                        <p className="text-xs text-muted-foreground">
                                            {session.schedule_label}
                                        </p>
                                    )}
                                </div>
                            </div>
                            {sessionBadge(session)}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
