import { router, useForm } from '@inertiajs/react';
import { Html5Qrcode } from 'html5-qrcode';
import {
    CheckCircle2,
    LoaderCircle,
    Plus,
    QrCode,
    Scan,
    Trash2,
    Users,
    XCircle,
} from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { store as scanAttendance } from '@/actions/App/Http/Controllers/Organization/AttendanceScanController';
import {
    close as closeAttendanceSession,
    destroy as destroyAttendanceSession,
    open as openAttendanceSession,
    store as storeAttendanceSession,
} from '@/actions/App/Http/Controllers/Organization/AttendanceSessionController';
import LastActorNote from '@/components/last-actor-note';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { isEventCompleted } from '@/lib/event-registration';
import type { AttendanceSessionResource, EventResource } from '@/types';

const PRESET_SESSIONS = ['Morning', 'Noon', 'Afternoon'] as const;
const SCANNER_ELEMENT_ID = 'attendance-qr-reader';
const SCANNER_CONFIG = {
    fps: 10,
    qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
        const edge = Math.min(viewfinderWidth, viewfinderHeight, 280) * 0.75;

        return { width: edge, height: edge };
    },
} as const;

const ScannerSurface = memo(function ScannerSurface() {
    return <div id={SCANNER_ELEMENT_ID} className="scanner-surface size-full" />;
});

function isMobileDevice(): boolean {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
        window.setTimeout(resolve, ms);
    });
}

function releaseScannerMediaTracks(): void {
    const element = document.getElementById(SCANNER_ELEMENT_ID);

    if (!element) {
        return;
    }

    element.querySelectorAll('video').forEach((video) => {
        const stream = video.srcObject;

        if (stream instanceof MediaStream) {
            stream.getTracks().forEach((track) => track.stop());
        }

        video.srcObject = null;
    });
}

async function buildCameraAttempts(): Promise<
    Array<string | MediaTrackConstraints>
> {
    const attempts: Array<string | MediaTrackConstraints> = isMobileDevice()
        ? [{ facingMode: 'environment' }, { facingMode: 'user' }]
        : [{ facingMode: 'user' }];

    try {
        const cameras = await Html5Qrcode.getCameras();

        for (const camera of cameras) {
            if (!attempts.includes(camera.id)) {
                attempts.push(camera.id);
            }
        }
    } catch {
        // Enumeration can fail before permission is granted; facingMode fallback still works.
    }

    if (!isMobileDevice()) {
        attempts.push({ facingMode: 'environment' });
    }

    return attempts;
}

async function startScannerWithFallback(
    scanner: Html5Qrcode,
    onScan: (decodedText: string) => void,
): Promise<void> {
    const attempts = await buildCameraAttempts();
    let lastError: unknown;

    for (const camera of attempts) {
        try {
            await scanner.start(camera, SCANNER_CONFIG, onScan, () => undefined);

            return;
        } catch (error) {
            lastError = error;

            try {
                if (scanner.isScanning) {
                    await scanner.stop();
                }

                scanner.clear();
            } catch {
                // Ignore cleanup errors between attempts.
            }

            releaseScannerMediaTracks();
            await wait(250);
        }
    }

    throw lastError;
}

export interface SessionAttendance {
    id: number;
    checked_in_at: string | null;
    student: {
        id: number | null;
        name: string | null;
        student_number: string | null;
        department: string | null;
        year_level: string | null;
        section: string | null;
    };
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
            year_level: string | null;
            section: string | null;
        };
    };
}

function compareAttendances(a: SessionAttendance, b: SessionAttendance): number {
    const dept = (a.student.department ?? '').localeCompare(
        b.student.department ?? '',
    );
    if (dept !== 0) {
        return dept;
    }

    const year = (a.student.year_level ?? '').localeCompare(
        b.student.year_level ?? '',
    );
    if (year !== 0) {
        return year;
    }

    const section = (a.student.section ?? '').localeCompare(
        b.student.section ?? '',
    );
    if (section !== 0) {
        return section;
    }

    return (a.student.name ?? '').localeCompare(b.student.name ?? '');
}

function formatCheckInTime(value: string | null): string {
    if (!value) {
        return '—';
    }

    return new Date(value).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function getXsrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);

    return match ? decodeURIComponent(match[1]) : '';
}

function statusBadge(status: AttendanceSessionResource['status']) {
    if (status === 'open') {
        return (
            <Badge className="border-none bg-green-500/90 text-white">Open</Badge>
        );
    }

    if (status === 'closed') {
        return <Badge variant="secondary">Closed</Badge>;
    }

    return <Badge variant="outline">Scheduled</Badge>;
}

export interface QrAttendancePanelProps {
    selectedEvent: EventResource | null;
    selectedEventId: number | null;
    sessions: AttendanceSessionResource[];
    openSession: AttendanceSessionResource | null;
    selectedSessionId: number | null;
    registeredCount: number;
    sessionAttendances: SessionAttendance[];
    sessionPageUrl: (sessionId: number) => string;
}

export default function QrAttendancePanel({
    selectedEvent,
    selectedEventId,
    sessions,
    openSession,
    selectedSessionId,
    registeredCount,
    sessionAttendances,
    sessionPageUrl,
}: QrAttendancePanelProps) {
    const [cameraOn, setCameraOn] = useState(false);
    const [scanning, setScanning] = useState(false);
    const [lastResult, setLastResult] = useState<ScanResult | null>(null);
    const [attendees, setAttendees] = useState(sessionAttendances);
    const [checkedInCount, setCheckedInCount] = useState(
        openSession?.attendances_count ?? 0,
    );
    const scannerRef = useRef<Html5Qrcode | null>(null);
    const lastScanAt = useRef(0);
    const processingScan = useRef(false);
    const startingCamera = useRef(false);

    const sessionForm = useForm({ name: '' });
    const eventConcluded = selectedEvent ? isEventCompleted(selectedEvent) : false;

    useEffect(() => {
        setAttendees(sessionAttendances);
        setCheckedInCount(openSession?.attendances_count ?? 0);
        setLastResult(null);
    }, [
        sessionAttendances,
        openSession?.id,
        openSession?.attendances_count,
        selectedSessionId,
    ]);

    useEffect(() => {
        return () => {
            void stopCamera();
        };
    }, []);

    useEffect(() => {
        if (!openSession && cameraOn) {
            void stopCamera();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openSession?.id]);

    const selectAttendanceSession = (sessionId: string) => {
        if (!selectedEventId) {
            return;
        }

        void stopCamera();
        router.get(sessionPageUrl(Number(sessionId)), {}, { preserveScroll: true });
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

        releaseScannerMediaTracks();
        setCameraOn(false);
        setScanning(false);
    };

    const startCamera = async () => {
        if (!openSession || !selectedEventId) {
            toast.error('Open an attendance session before scanning.');
            return;
        }

        if (startingCamera.current) {
            return;
        }

        startingCamera.current = true;

        try {
            await stopCamera();
            await wait(300);
            releaseScannerMediaTracks();

            const scanner = new Html5Qrcode(SCANNER_ELEMENT_ID);
            scannerRef.current = scanner;

            await startScannerWithFallback(scanner, (decodedText) => {
                void handleScan(decodedText);
            });

            setCameraOn(true);
        } catch (error) {
            console.error('Camera start failed:', error);

            const message =
                error instanceof DOMException && error.name === 'NotReadableError'
                    ? 'Camera is in use by another app or could not start. Close other apps using the camera, then try again.'
                    : 'Unable to access the camera. Check browser permissions and close other apps using it.';

            toast.error(message);
            await stopCamera();
        } finally {
            startingCamera.current = false;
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
        if (!selectedEventId || !openSession || eventConcluded || processingScan.current) {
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
                const scannedSessionId = data.attendance.session.id;

                if (selectedSessionId === scannedSessionId) {
                    setAttendees((current) => {
                        const next: SessionAttendance[] = [
                            {
                                id: data.attendance!.id,
                                checked_in_at: data.attendance!.checked_in_at,
                                student: {
                                    id: data.attendance!.student.id,
                                    name: data.attendance!.student.name,
                                    student_number:
                                        data.attendance!.student.student_number,
                                    department: data.attendance!.student.department,
                                    year_level: data.attendance!.student.year_level,
                                    section: data.attendance!.student.section,
                                },
                            },
                            ...current.filter(
                                (item) => item.id !== data.attendance!.id,
                            ),
                        ];

                        return next.sort(compareAttendances);
                    });
                }
            }
        } catch {
            toast.error('Could not record attendance. Try again.');
        } finally {
            processingScan.current = false;
            setScanning(false);
        }
    };

    return (
        <>
            <div className="grid gap-6 lg:grid-cols-12">
                <div className="flex flex-col gap-4 lg:col-span-7">
                    <div className="relative aspect-square w-full overflow-hidden rounded-2xl border bg-black shadow-xl">
                        <ScannerSurface />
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
                        disabled={!openSession || eventConcluded}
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
                                            {lastResult.attendance.student
                                                .student_number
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
                                Create Morning / Noon / Afternoon windows, then open
                                one at a time.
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
                                            eventConcluded ||
                                            sessionForm.processing ||
                                            sessions.some(
                                                (session) => session.name === name,
                                            )
                                        }
                                        onClick={() => createSession(name)}
                                    >
                                        <Plus className="size-3.5" /> {name}
                                    </Button>
                                ))}
                            </div>

                            <form
                                onSubmit={handleCreateSubmit}
                                className="flex gap-2"
                            >
                                <Input
                                    placeholder="Custom session name"
                                    value={sessionForm.data.name}
                                    onChange={(e) =>
                                        sessionForm.setData('name', e.target.value)
                                    }
                                    disabled={eventConcluded}
                                />
                                <Button
                                    type="submit"
                                    disabled={
                                        eventConcluded ||
                                        sessionForm.processing ||
                                        !sessionForm.data.name.trim()
                                    }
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
                                        No sessions yet. Add Morning, Noon, or
                                        Afternoon to get started.
                                    </p>
                                )}
                                {sessions.map((session) => (
                                    <div
                                        key={session.id}
                                        className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div className="min-w-0 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="font-medium">
                                                    {session.name}
                                                </p>
                                                {statusBadge(session.status)}
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                {session.attendances_count ?? 0}{' '}
                                                checked in
                                            </p>
                                            <LastActorNote
                                                actor={session.last_actor}
                                                action={
                                                    session.status === 'open'
                                                        ? 'Opened'
                                                        : session.status === 'closed'
                                                          ? 'Closed'
                                                          : 'Edited'
                                                }
                                            />
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {session.status === 'open' ? (
                                                <Button
                                                    size="sm"
                                                    variant="secondary"
                                                    onClick={() =>
                                                        router.post(
                                                            closeAttendanceSession.url(
                                                                {
                                                                    event: selectedEventId!,
                                                                    session:
                                                                        session.id,
                                                                },
                                                            ),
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
                                                    disabled={eventConcluded}
                                                    onClick={() =>
                                                        router.post(
                                                            openAttendanceSession.url(
                                                                {
                                                                    event: selectedEventId!,
                                                                    session:
                                                                        session.id,
                                                                },
                                                            ),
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
                                                    disabled={eventConcluded}
                                                    onClick={() =>
                                                        router.delete(
                                                            destroyAttendanceSession.url(
                                                                {
                                                                    event: selectedEventId!,
                                                                    session:
                                                                        session.id,
                                                                },
                                                            ),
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
                </div>
            </div>

            <Card>
                <CardHeader className="space-y-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Users className="size-4" /> Session attendees
                            </CardTitle>
                            <CardDescription>
                                Sorted by department, year, and section.
                            </CardDescription>
                        </div>
                        <div className="w-full sm:w-56">
                            <Select
                                value={
                                    selectedSessionId
                                        ? String(selectedSessionId)
                                        : undefined
                                }
                                onValueChange={selectAttendanceSession}
                                disabled={sessions.length === 0}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select session" />
                                </SelectTrigger>
                                <SelectContent>
                                    {sessions.map((session) => (
                                        <SelectItem
                                            key={session.id}
                                            value={String(session.id)}
                                        >
                                            {session.name} (
                                            {session.attendances_count ?? 0})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    {sessions.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Create a session to start tracking attendees.
                        </p>
                    ) : attendees.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            No check-ins for this session yet.
                        </p>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Student no.</TableHead>
                                    <TableHead>Department</TableHead>
                                    <TableHead>Year</TableHead>
                                    <TableHead>Section</TableHead>
                                    <TableHead className="text-right">Time</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {attendees.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell className="font-medium">
                                            {item.student.name ?? 'Student'}
                                        </TableCell>
                                        <TableCell>
                                            {item.student.student_number ?? '—'}
                                        </TableCell>
                                        <TableCell>
                                            {item.student.department ?? '—'}
                                        </TableCell>
                                        <TableCell>
                                            {item.student.year_level ?? '—'}
                                        </TableCell>
                                        <TableCell>
                                            {item.student.section ?? '—'}
                                        </TableCell>
                                        <TableCell className="text-right text-muted-foreground">
                                            {formatCheckInTime(item.checked_in_at)}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>
        </>
    );
}
