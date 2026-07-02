import { RefreshCcw } from 'lucide-react';
import QRCode from 'react-qr-code';
import { useCallback, useEffect, useState } from 'react';

import { show as attendanceQr } from '@/actions/App/Http/Controllers/Student/AttendanceQrController';

interface QrResponse {
    token: string;
    expires_in: number;
    window_seconds: number;
    event_title: string;
    student_name: string;
}

interface EventQrTicketProps {
    eventId: number;
    eventTitle: string;
    eventSchedule: string;
}

export function EventQrTicket({ eventId, eventTitle, eventSchedule }: EventQrTicketProps) {
    const [token, setToken] = useState<string | null>(null);
    const [timeLeft, setTimeLeft] = useState(20);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchQr = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            const response = await fetch(attendanceQr.url(eventId), {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
            });

            if (!response.ok) {
                throw new Error('Unable to load QR code.');
            }

            const data: QrResponse = await response.json();
            setToken(data.token);
            setTimeLeft(data.expires_in);
        } catch {
            setError('Unable to load QR code. Please try again.');
            setToken(null);
        } finally {
            setIsLoading(false);
        }
    }, [eventId]);

    useEffect(() => {
        fetchQr();
    }, [fetchQr]);

    useEffect(() => {
        if (timeLeft <= 0) {
            fetchQr();
            return;
        }

        const timer = setTimeout(() => setTimeLeft((current) => current - 1), 1000);

        return () => clearTimeout(timer);
    }, [timeLeft, fetchQr]);

    return (
        <div className="flex flex-col items-center justify-center space-y-4 py-4">
            <div className="bg-white p-4 rounded-xl border-4 border-dashed border-black">
                {isLoading && !token ? (
                    <div className="size-48 flex items-center justify-center bg-muted animate-pulse rounded-lg" />
                ) : error ? (
                    <div className="size-48 flex items-center justify-center text-center px-4 text-sm text-muted-foreground">
                        {error}
                    </div>
                ) : token ? (
                    <QRCode value={token} size={192} bgColor="#ffffff" fgColor="#000000" />
                ) : null}
            </div>

            <div className="flex items-center gap-2 bg-muted/50 px-4 py-1.5 rounded-full border border-sidebar-border text-[11px] font-medium">
                <RefreshCcw className={`h-3 w-3 text-primary ${timeLeft <= 3 ? 'animate-spin' : ''}`} />
                <span className="text-muted-foreground">
                    Refreshing in <span className="text-primary font-bold">{timeLeft}s</span>
                </span>
            </div>

            <div className="text-center">
                <p className="font-bold text-lg">{eventTitle}</p>
                <p className="text-muted-foreground text-sm">{eventSchedule}</p>
            </div>
        </div>
    );
}
