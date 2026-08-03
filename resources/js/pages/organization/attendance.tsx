import { Head, router, useForm } from '@inertiajs/react';
import { Html5Qrcode } from 'html5-qrcode';
import {
    CheckCircle2,
    Clock,
    LoaderCircle,
    Plus,
    QrCode,
    Scan,
    Trash2,
    Users,
    XCircle,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { index as attendanceIndex } from '@/actions/App/Http/Controllers/Organization/AttendanceController';
import { store as scanAttendance } from '@/actions/App/Http/Controllers/Organization/AttendanceScanController';
import {
    close as closeAttendanceSession,
    destroy as destroyAttendanceSession,
    open as openAttendanceSession,
    store as storeAttendanceSession,
} from '@/actions/App/Http/Controllers/Organization/AttendanceSessionController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { AttendanceSessionResource, BreadcrumbItem, EventResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'QR Attendance', href: '/organization/attendance' },
];

const PRESET_SESSIONS = ['Morning', 'Noon', 'Afternoon'] as const;
const SCANNER_ELEMENT_ID = 'attendance-qr-reader';

interface AttendanceEventOption {
    id: number;
    title: string;
    status: string;
}

interface RecentAttendance {
    id: number;
    checked_in_at: string | null;
    student: {
        id: number | null;
        name: string | null;
        student_number: string | null;
        department: string | null;
    };
}

interface AttendancePageProps {
    events: AttendanceEventOption[];
    selectedEventId: number | null;
    selectedEvent: EventResource | null;
    sessions: AttendanceSessionResource[];
    openSession: AttendanceSessionResource | null;
    registeredCount: number;
    recentAttendances: RecentAttendance[];
}

interface ScanResult {
    ok: boolean;
    already_checked_in?: boolean;
    code?: string;
    message?: string;
    attendance?: {
        id: number;
        checked_in_at: string | null;
        session: { id: number; name: string };
        student: {
            id: number;
            name: string;
            student_number: string | null;
            department: string | null;
        };
    };
}

function getXsrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);

    return match ? decodeURIComponent(match[1]) : '';
}

function statusBadge(status: AttendanceSessionResource['status']) {
    if (status === 'open') {
        return <Badge className="border-none bg-green-500/90 text-white">Open</Badge>;
    }

    if (status === 'closed') {
        return <Badge variant="secondary">Closed</Badge>;
    }

    return <Badge variant="outline">Scheduled</Badge>;
}

export default function Attendance({
    events,
    selectedEventId,
    sessions,
    openSession,
    registeredCount,
    recentAttendances,
}: AttendancePageProps) {
    const [cameraOn, setCameraOn] = useState(false);
    const [scanning, setScanning] = useState(false);
    const [lastResult, setLastResult] = useState<ScanResult | null>(null);
    const [recent, setRecent] = useState(recentAttendances);
    const [checkedInCount, setCheckedInCount] = useState(openSession?.attendances_count ?? 0);
    const scannerRef = useRef<Html5Qrcode | null>(null);
    const lastScanAt = useRef(0);
    const processingScan = useRef(false);

    const sessionForm = useForm({ name: '' });

    useEffect(() => {
        setRecent(recentAttendances);
        setCheckedInCount(openSession?.attendances_count ?? 0);
        setLastResult(null);
    }, [recentAttendances, openSession?.id, openSession?.attendances_count]);

    useEffect(() => {
        return () => {
            void stopCamera();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!openSession && cameraOn) {
            void stopCamera();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openSession?.id]);

    const selectEvent = (eventId: string) => {
        void stopCamera();
        router.get(
            attendanceIndex.url({ query: { event: eventId } }),
            {},
            { preserveScroll: true },
        );
    };

    const createSession = (name: string) => {
        if (!selectedEventId || !name.trim()) {
            return;
        }

        router.post(
            storeAttendanceSession.url(selectedEventId),
            { name: name.trim() },
            {
                preserveScroll: true,
                onSuccess: () => sessionForm.reset('name'),
            },
        );
    };

    const handleCreateSubmit = (event: React.FormEvent) => {
        event.preventDefault();

        if (!selectedEventId || !sessionForm.data.name.trim()) {
            return;
        }

        sessionForm.post(storeAttendanceSession.url(selectedEventId), {
            preserveScroll: true,
            onSuccess: () => sessionForm.reset('name'),
        });
    };

    const stopCamera = async () => {
        const scanner = scannerRef.current;

        if (scanner) {
            try {
                if (scanner.isScanning) {
                    await scanner.stop();
                }
                scanner.clear();
            } catch {
                // Camera may already be stopped.
            }
            scannerRef.current = null;
        }

        setCameraOn(false);
        setScanning(false);
    };

    const startCamera = async () => {
        if (!openSession || !selectedEventId) {
            toast.error('Open an attendance session before scanning.');
            return;
        }

        try {
            const scanner = new Html5Qrcode(SCANNER_ELEMENT_ID);
            scannerRef.current = scanner;

            await scanner.start(
                { facingMode: 'environment' },
                { fps: 8, qrbox: { width: 240, height: 240 } },
                (decodedText) => {
                    void handleScan(decodedText);
                },
                () => undefined,
            );

            setCameraOn(true);
        } catch {
            toast.error('Unable to access the camera. Check browser permissions.');
            await stopCamera();
        }
    };

    const toggleCamera = async () => {
        if (cameraOn) {
            await stopCamera();
            return;
        }

        await startCamera();
    };

    const handleScan = async (token: string) => {
        if (!selectedEventId || !openSession || processingScan.current) {
            return;
        }

        const now = Date.now();

        if (now - lastScanAt.current < 2500) {
            return;
        }

        lastScanAt.current = now;
        processingScan.current = true;
        setScanning(true);

        try {
            const response = await fetch(scanAttendance.url(), {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-XSRF-TOKEN': getXsrfToken(),
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body: JSON.stringify({
                    token,
                    event_id: selectedEventId,
                }),
            });

            const data = (await response.json()) as ScanResult;
            setLastResult(data);

            if (!response.ok || !data.ok) {
                toast.error(data.message ?? 'Scan failed.');
                return;
            }

            if (data.already_checked_in) {
                toast.message(data.message ?? 'Already checked in.');
            } else {
                toast.success(data.message ?? 'Checked in.');
                setCheckedInCount((count) => count + 1);
            }

            if (data.attendance) {
                setRecent((current) => {
                    const next = [
                        {
                            id: data.attendance!.id,
                            checked_in_at: data.attendance!.checked_in_at,
                            student: {
                                id: data.attendance!.student.id,
                                name: data.attendance!.student.name,
                                student_number: data.attendance!.student.student_number,
                                department: data.attendance!.student.department,
                            },
                        },
                        ...current.filter((item) => item.id !== data.attendance!.id),
                    ];

                    return next.slice(0, 20);
                });
            }
        } catch {
            toast.error('Could not record attendance. Try again.');
        } finally {
            processingScan.current = false;
            setScanning(false);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="QR Attendance" />
            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div className="flex flex-col gap-1">
                        <h2 className="text-2xl font-bold tracking-tight">QR Attendance</h2>
                        <p className="text-muted-foreground">
                            Open a session, then scan student QR codes for that window only.
                        </p>
                    </div>
                    <div className="flex w-full flex-col gap-1.5 md:w-80">
                        <Label className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                            Event
                        </Label>
                        <Select
                            value={selectedEventId ? String(selectedEventId) : undefined}
                            onValueChange={selectEvent}
                            disabled={events.length === 0}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Select an event with attendance" />
                            </SelectTrigger>
                            <SelectContent>
                                {events.map((event) => (
                                    <SelectItem key={event.id} value={String(event.id)}>
                                        {event.title}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {events.length === 0 ? (
                    <Card>
                        <CardHeader>
                            <CardTitle>No attendance events</CardTitle>
                            <CardDescription>
                                Enable “Attendance is required” on an event or competition to manage
                                QR sessions here.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                ) : (
                    <div className="grid gap-6 lg:grid-cols-12">
                        <div className="flex flex-col gap-4 lg:col-span-7">
                            <div className="relative aspect-square w-full overflow-hidden rounded-2xl border bg-black shadow-xl">
                                <div id={SCANNER_ELEMENT_ID} className="size-full" />
                                {!cameraOn && (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/70">
                                        <Scan className="size-16 opacity-40" />
                                        <p className="max-w-xs text-center text-sm">
                                            {openSession
                                                ? `Camera off — open the camera to scan for ${openSession.name}.`
                                                : 'Open a session below to start scanning.'}
                                        </p>
                                    </div>
                                )}
                                {cameraOn && (
                                    <div className="absolute top-4 left-4">
                                        <Badge className="border-green-500/30 bg-green-500/20 text-green-300 backdrop-blur-md">
                                            <span className="mr-2 size-1.5 animate-pulse rounded-full bg-green-400" />
                                            {scanning ? 'Recording…' : 'Scanner active'}
                                        </Badge>
                                    </div>
                                )}
                            </div>

                            <Button
                                className="w-full py-6 text-lg"
                                size="lg"
                                onClick={() => void toggleCamera()}
                                disabled={!openSession}
                            >
                                {cameraOn ? 'Stop Camera' : 'Start Camera'}
                            </Button>

                            {lastResult && (
                                <Card
                                    className={
                                        lastResult.ok
                                            ? 'border-green-500/40 bg-green-500/5'
                                            : 'border-destructive/40 bg-destructive/5'
                                    }
                                >
                                    <CardContent className="flex items-start gap-3 pt-6">
                                        {lastResult.ok ? (
                                            <CheckCircle2 className="mt-0.5 size-5 text-green-600" />
                                        ) : (
                                            <XCircle className="mt-0.5 size-5 text-destructive" />
                                        )}
                                        <div>
                                            <p className="font-medium">{lastResult.message}</p>
                                            {lastResult.attendance && (
                                                <p className="text-sm text-muted-foreground">
                                                    {lastResult.attendance.student.name}
                                                    {lastResult.attendance.student.student_number
                                                        ? ` · ${lastResult.attendance.student.student_number}`
                                                        : ''}
                                                </p>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            )}
                        </div>

                        <div className="flex flex-col gap-4 lg:col-span-5">
                            <div className="grid grid-cols-2 gap-3">
                                <Card>
                                    <CardHeader className="pb-2">
                                        <CardDescription className="flex items-center gap-1.5">
                                            <Users className="size-3.5" /> Checked in
                                        </CardDescription>
                                        <CardTitle className="text-3xl">
                                            {checkedInCount}
                                            <span className="text-base font-normal text-muted-foreground">
                                                /{registeredCount}
                                            </span>
                                        </CardTitle>
                                    </CardHeader>
                                </Card>
                                <Card>
                                    <CardHeader className="pb-2">
                                        <CardDescription className="flex items-center gap-1.5">
                                            <QrCode className="size-3.5" /> Open session
                                        </CardDescription>
                                        <CardTitle className="truncate text-xl">
                                            {openSession?.name ?? 'None'}
                                        </CardTitle>
                                    </CardHeader>
                                </Card>
                            </div>

                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg">Sessions</CardTitle>
                                    <CardDescription>
                                        Create Morning / Noon / Afternoon windows, then open one at a
                                        time.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="flex flex-wrap gap-2">
                                        {PRESET_SESSIONS.map((name) => (
                                            <Button
                                                key={name}
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={
                                                    sessionForm.processing ||
                                                    sessions.some((session) => session.name === name)
                                                }
                                                onClick={() => createSession(name)}
                                            >
                                                <Plus className="size-3.5" /> {name}
                                            </Button>
                                        ))}
                                    </div>

                                    <form onSubmit={handleCreateSubmit} className="flex gap-2">
                                        <Input
                                            placeholder="Custom session name"
                                            value={sessionForm.data.name}
                                            onChange={(e) => sessionForm.setData('name', e.target.value)}
                                        />
                                        <Button
                                            type="submit"
                                            disabled={sessionForm.processing || !sessionForm.data.name.trim()}
                                        >
                                            {sessionForm.processing ? (
                                                <LoaderCircle className="size-4 animate-spin" />
                                            ) : (
                                                'Add'
                                            )}
                                        </Button>
                                    </form>

                                    <div className="space-y-2">
                                        {sessions.length === 0 && (
                                            <p className="text-sm text-muted-foreground">
                                                No sessions yet. Add Morning, Noon, or Afternoon to get
                                                started.
                                            </p>
                                        )}
                                        {sessions.map((session) => (
                                            <div
                                                key={session.id}
                                                className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                                            >
                                                <div className="min-w-0 space-y-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className="font-medium">{session.name}</p>
                                                        {statusBadge(session.status)}
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">
                                                        {(session.attendances_count ?? 0)} checked in
                                                    </p>
                                                </div>
                                                <div className="flex flex-wrap gap-2">
                                                    {session.status === 'open' ? (
                                                        <Button
                                                            size="sm"
                                                            variant="secondary"
                                                            onClick={() =>
                                                                router.post(
                                                                    closeAttendanceSession.url({
                                                                        event: selectedEventId!,
                                                                        session: session.id,
                                                                    }),
                                                                    {},
                                                                    { preserveScroll: true },
                                                                )
                                                            }
                                                        >
                                                            Close
                                                        </Button>
                                                    ) : (
                                                        <Button
                                                            size="sm"
                                                            onClick={() =>
                                                                router.post(
                                                                    openAttendanceSession.url({
                                                                        event: selectedEventId!,
                                                                        session: session.id,
                                                                    }),
                                                                    {},
                                                                    { preserveScroll: true },
                                                                )
                                                            }
                                                        >
                                                            Open
                                                        </Button>
                                                    )}
                                                    {session.status !== 'open' && (
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            onClick={() =>
                                                                router.delete(
                                                                    destroyAttendanceSession.url({
                                                                        event: selectedEventId!,
                                                                        session: session.id,
                                                                    }),
                                                                    { preserveScroll: true },
                                                                )
                                                            }
                                                        >
                                                            <Trash2 className="size-4" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2 text-lg">
                                        <Clock className="size-4" /> Recent scans
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {recent.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">
                                            Scans for the open session will appear here.
                                        </p>
                                    ) : (
                                        recent.map((item) => (
                                            <div
                                                key={item.id}
                                                className="flex items-center justify-between gap-3 border-b border-border/60 pb-2 last:border-0 last:pb-0"
                                            >
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium">
                                                        {item.student.name ?? 'Student'}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {item.student.student_number ?? '—'}
                                                        {item.student.department
                                                            ? ` · ${item.student.department}`
                                                            : ''}
                                                    </p>
                                                </div>
                                                <p className="shrink-0 text-xs text-muted-foreground">
                                                    {item.checked_in_at
                                                        ? new Date(item.checked_in_at).toLocaleTimeString([], {
                                                              hour: 'numeric',
                                                              minute: '2-digit',
                                                          })
                                                        : '—'}
                                                </p>
                                            </div>
                                        ))
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
