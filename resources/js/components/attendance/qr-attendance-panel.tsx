import { router, useForm } from '@inertiajs/react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import type { Html5QrcodeCameraScanConfig } from 'html5-qrcode';
import {
    AlertTriangle,
    CheckCircle2,
    Clock,
    Download,
    LoaderCircle,
    Lock,
    Plus,
    QrCode,
    Scan,
    Search,
    ShieldAlert,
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
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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

function isIosDevice(): boolean {
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        return true;
    }

    return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

function scannerConfig(): Html5QrcodeCameraScanConfig {
    const ios = isIosDevice();

    return {
        fps: ios ? 10 : 15,
        disableFlip: false,
    };
}

const ScannerSurface = memo(function ScannerSurface() {
    return (
        <div id={SCANNER_ELEMENT_ID} className="scanner-surface size-full" />
    );
});

function isMobileDevice(): boolean {
    return isIosDevice() || /Android/i.test(navigator.userAgent);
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

function ensureIosVideoPlaysInline(): void {
    if (!isIosDevice()) {
        return;
    }

    const video = document.querySelector(`#${SCANNER_ELEMENT_ID} video`);

    if (!(video instanceof HTMLVideoElement)) {
        return;
    }

    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');
    video.muted = true;

    if (video.paused) {
        void video.play();
    }
}

async function startScannerWithFallback(
    scanner: Html5Qrcode,
    onScan: (decodedText: string) => void,
): Promise<void> {
    const attempts = await buildCameraAttempts();
    let lastError: unknown;

    for (const camera of attempts) {
        try {
            await scanner.start(
                camera,
                scannerConfig(),
                onScan,
                () => undefined,
            );
            ensureIosVideoPlaysInline();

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

function compareAttendances(
    a: SessionAttendance,
    b: SessionAttendance,
): number {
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
            <Badge className="border-none bg-green-500/90 text-white">
                Open
            </Badge>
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
    const [attendeeSearch, setAttendeeSearch] = useState('');
    const [sessionToAdd, setSessionToAdd] = useState<string | null>(null);
    const [sessionToDelete, setSessionToDelete] =
        useState<AttendanceSessionResource | null>(null);
    const [deleteConfirmName, setDeleteConfirmName] = useState('');
    const [deleteAcknowledged, setDeleteAcknowledged] = useState(false);
    const [isDeletingSession, setIsDeletingSession] = useState(false);

    const scannerRef = useRef<Html5Qrcode | null>(null);
    const lastScanAt = useRef(0);
    const processingScan = useRef(false);
    const startingCamera = useRef(false);

    const sessionForm = useForm({ name: '' });
    const eventConcluded = selectedEvent
        ? isEventCompleted(selectedEvent)
        : false;

    useEffect(() => {
        setAttendees(sessionAttendances);
        setCheckedInCount(openSession?.attendances_count ?? 0);
        setLastResult(null);
        setAttendeeSearch('');
    }, [
        sessionAttendances,
        openSession?.id,
        openSession?.attendances_count,
        selectedSessionId,
    ]);

    const filteredAttendees = attendees.filter((item) => {
        if (!attendeeSearch.trim()) {
            return true;
        }
        const query = attendeeSearch.toLowerCase().trim();
        const name = (item.student.name ?? '').toLowerCase();
        const studentNum = (item.student.student_number ?? '').toLowerCase();
        const dept = (item.student.department ?? '').toLowerCase();
        const year = (item.student.year_level ?? '').toLowerCase();
        const sec = (item.student.section ?? '').toLowerCase();

        return (
            name.includes(query) ||
            studentNum.includes(query) ||
            dept.includes(query) ||
            year.includes(query) ||
            sec.includes(query)
        );
    });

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
        router.get(
            sessionPageUrl(Number(sessionId)),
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

    const handlePresetClick = (name: string) => {
        setSessionToAdd(name);
    };

    const handleCreateSubmit = (event: React.FormEvent) => {
        event.preventDefault();

        if (!selectedEventId || !sessionForm.data.name.trim()) {
            return;
        }

        setSessionToAdd(sessionForm.data.name.trim());
    };

    const confirmCreateSession = () => {
        if (!sessionToAdd) {
            return;
        }

        createSession(sessionToAdd);
        setSessionToAdd(null);
    };

    const handleDeleteClick = (session: AttendanceSessionResource) => {
        setSessionToDelete(session);
        setDeleteConfirmName('');
        setDeleteAcknowledged(false);
    };

    const hasAttendancesToDelete =
        (sessionToDelete?.attendances_count ?? 0) > 0;
    const canDeleteSession = sessionToDelete
        ? hasAttendancesToDelete
            ? deleteConfirmName.trim().toLowerCase() ===
                  sessionToDelete.name.trim().toLowerCase() &&
              deleteAcknowledged
            : true
        : false;

    const confirmDeleteSession = () => {
        if (!selectedEventId || !sessionToDelete || !canDeleteSession) {
            return;
        }

        setIsDeletingSession(true);
        router.delete(
            destroyAttendanceSession.url({
                event: selectedEventId,
                session: sessionToDelete.id,
            }),
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(`Session "${sessionToDelete.name}" deleted.`);
                    setSessionToDelete(null);
                    setDeleteConfirmName('');
                    setDeleteAcknowledged(false);
                },
                onFinish: () => setIsDeletingSession(false),
            },
        );
    };

    const downloadAttendeesCsv = () => {
        if (!attendees || attendees.length === 0) {
            toast.error('No attendees to download.');
            return;
        }

        const currentSession = sessions.find((s) => s.id === selectedSessionId);
        const sessionName = currentSession?.name ?? 'session';
        const dateTag = new Date().toISOString().slice(0, 10);
        const filename =
            `${selectedEvent?.title ?? 'event'}-${sessionName}-attendees-${dateTag}.csv`
                .replace(/[^a-z0-9]/gi, '_')
                .toLowerCase();

        const headers = [
            'Event',
            'Session',
            'Student Name',
            'Student Number',
            'Department',
            'Year Level',
            'Section',
            'Checked-in At',
        ];

        const rows = attendees.map((item) => [
            `"${(selectedEvent?.title ?? '').replace(/"/g, '""')}"`,
            `"${sessionName.replace(/"/g, '""')}"`,
            `"${(item.student.name ?? '').replace(/"/g, '""')}"`,
            `"${(item.student.student_number ?? '').replace(/"/g, '""')}"`,
            `"${(item.student.department ?? '').replace(/"/g, '""')}"`,
            `"${(item.student.year_level ?? '').replace(/"/g, '""')}"`,
            `"${(item.student.section ?? '').replace(/"/g, '""')}"`,
            `"${(item.checked_in_at ? new Date(item.checked_in_at).toLocaleString() : '').replace(/"/g, '""')}"`,
        ]);

        const csvContent =
            'data:text/csv;charset=utf-8,\uFEFF' +
            [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success('Attendance CSV downloaded.');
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

            const scanner = new Html5Qrcode(SCANNER_ELEMENT_ID, {
                formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
                verbose: false,
                useBarCodeDetectorIfSupported: !isIosDevice(),
                experimentalFeatures: {
                    useBarCodeDetectorIfSupported: !isIosDevice(),
                },
            });
            scannerRef.current = scanner;

            await startScannerWithFallback(scanner, (decodedText) => {
                void handleScan(decodedText);
            });

            setCameraOn(true);
        } catch (error) {
            console.error('Camera start failed:', error);

            const message =
                error instanceof DOMException &&
                error.name === 'NotReadableError'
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

    const handleScan = async (rawToken: string) => {
        const token = rawToken.trim();
        if (
            !token ||
            !selectedEventId ||
            !openSession ||
            eventConcluded ||
            processingScan.current
        ) {
            return;
        }

        const now = Date.now();

        if (now - lastScanAt.current < 2500) {
            return;
        }

        lastScanAt.current = now;
        processingScan.current = true;
        setScanning(true);

        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
                navigator.vibrate(100);
            } catch {
                // Vibration may not be permitted in all contexts
            }
        }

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
                lastScanAt.current = Math.max(0, now - 1500);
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
                                    department:
                                        data.attendance!.student.department,
                                    year_level:
                                        data.attendance!.student.year_level,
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
            lastScanAt.current = 0;
        } finally {
            processingScan.current = false;
            setScanning(false);
        }
    };

    return (
        <div className="space-y-6">
            {eventConcluded && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-900 dark:text-amber-200">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div className="space-y-1">
                            <h4 className="text-sm font-semibold">
                                QR Attendance is Unavailable
                            </h4>
                            <p className="text-xs leading-relaxed text-amber-800 sm:text-sm dark:text-amber-300/90">
                                This event has ended. QR code scanning and
                                attendance session management are closed and
                                unavailable. All recorded attendee data remains
                                viewable below for review and reporting.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="flex flex-col gap-4 lg:col-span-7">
                    <div className="relative aspect-[4/3] max-h-[420px] w-full overflow-hidden rounded-2xl border bg-black shadow-xl sm:max-h-[480px]">
                        <ScannerSurface />
                        {eventConcluded ? (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white/80">
                                <div className="rounded-full bg-amber-500/15 p-3.5 ring-1 ring-amber-500/30">
                                    <AlertTriangle className="size-8 text-amber-400 sm:size-10" />
                                </div>
                                <div className="space-y-1">
                                    <p className="text-sm font-semibold text-white sm:text-base">
                                        QR Scanner Disabled
                                    </p>
                                    <p className="max-w-xs text-xs text-zinc-400">
                                        Attendance scanning is unavailable
                                        because this event has concluded.
                                    </p>
                                </div>
                                <Badge
                                    variant="outline"
                                    className="border-amber-500/30 bg-amber-500/10 text-xs text-amber-300"
                                >
                                    Event Ended
                                </Badge>
                            </div>
                        ) : !cameraOn ? (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-white/70">
                                <Scan className="size-12 opacity-40 sm:size-16" />
                                <p className="max-w-xs text-center text-xs sm:text-sm">
                                    {openSession
                                        ? `Camera off — open the camera to scan for ${openSession.name}.`
                                        : 'Open a session below to start scanning.'}
                                </p>
                            </div>
                        ) : null}
                        {cameraOn && (
                            <>
                                <div className="absolute top-4 left-4 z-10">
                                    <Badge className="border-green-500/30 bg-green-500/20 text-green-300 backdrop-blur-md">
                                        <span className="mr-2 size-1.5 animate-pulse rounded-full bg-green-400" />
                                        {scanning
                                            ? 'Recording…'
                                            : 'Scanner active'}
                                    </Badge>
                                </div>

                                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                    <div className="relative size-56 rounded-2xl border-2 border-white/25 sm:size-64">
                                        <div className="absolute -top-0.5 -left-0.5 size-5 rounded-tl-lg border-t-3 border-l-3 border-primary" />
                                        <div className="absolute -top-0.5 -right-0.5 size-5 rounded-tr-lg border-t-3 border-r-3 border-primary" />
                                        <div className="absolute -bottom-0.5 -left-0.5 size-5 rounded-bl-lg border-b-3 border-l-3 border-primary" />
                                        <div className="absolute -right-0.5 -bottom-0.5 size-5 rounded-br-lg border-r-3 border-b-3 border-primary" />
                                    </div>
                                </div>

                                <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-4">
                                    <span className="rounded-full border border-white/10 bg-black/60 px-3 py-1 text-center text-[11px] text-white/90 backdrop-blur-md">
                                        Aim at QR code · Hold 20–30 cm (8–12 in)
                                        away
                                    </span>
                                </div>
                            </>
                        )}
                    </div>

                    <Button
                        className="w-full py-5 text-base font-medium shadow-sm transition-all sm:py-6 sm:text-lg"
                        size="lg"
                        onClick={() => void toggleCamera()}
                        disabled={!openSession || eventConcluded}
                    >
                        {eventConcluded
                            ? 'Scanning Unavailable (Event Ended)'
                            : cameraOn
                              ? 'Stop Camera'
                              : openSession
                                ? `Start Camera (${openSession.name})`
                                : 'Start Camera'}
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
                                    <p className="font-medium">
                                        {lastResult.message}
                                    </p>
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
                                Create Morning / Noon / Afternoon windows, then
                                open one at a time.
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
                                                (session) =>
                                                    session.name === name,
                                            )
                                        }
                                        onClick={() => handlePresetClick(name)}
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
                                    placeholder={
                                        eventConcluded
                                            ? 'Event has ended — sessions closed'
                                            : 'Custom session name'
                                    }
                                    value={sessionForm.data.name}
                                    maxLength={100}
                                    onChange={(e) =>
                                        sessionForm.setData(
                                            'name',
                                            e.target.value,
                                        )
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
                                                {session.is_system && (
                                                    <Badge variant="outline">
                                                        Automatic
                                                    </Badge>
                                                )}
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
                                                        : session.status ===
                                                            'closed'
                                                          ? 'Closed'
                                                          : 'Edited'
                                                }
                                            />
                                        </div>
                                        {!session.is_system && (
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
                                                                {
                                                                    preserveScroll: true,
                                                                },
                                                            )
                                                        }
                                                    >
                                                        Close
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        size="sm"
                                                        disabled={
                                                            eventConcluded
                                                        }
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
                                                                {
                                                                    preserveScroll: true,
                                                                },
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
                                                        disabled={
                                                            eventConcluded
                                                        }
                                                        onClick={() =>
                                                            handleDeleteClick(
                                                                session,
                                                            )
                                                        }
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </Button>
                                                )}
                                            </div>
                                        )}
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
                            <div className="flex flex-wrap items-center gap-2">
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <Users className="size-4" /> Session
                                    attendees
                                </CardTitle>
                                <Badge
                                    variant="outline"
                                    className="gap-1 bg-muted/40 text-[11px] font-normal text-muted-foreground"
                                >
                                    <Lock className="size-3 text-muted-foreground" />{' '}
                                    Read-only Log
                                </Badge>
                            </div>
                            <CardDescription>
                                Sorted by department, year, and section. Records
                                are immutable.
                            </CardDescription>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                            <div className="relative w-full sm:w-52">
                                <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    type="search"
                                    placeholder="Search attendees..."
                                    value={attendeeSearch}
                                    maxLength={100}
                                    onChange={(e) =>
                                        setAttendeeSearch(e.target.value)
                                    }
                                    className="h-9 pl-8 text-xs sm:text-sm"
                                    disabled={
                                        sessions.length === 0 ||
                                        attendees.length === 0
                                    }
                                />
                            </div>
                            <div className="w-full sm:w-48">
                                <Select
                                    value={
                                        selectedSessionId
                                            ? String(selectedSessionId)
                                            : undefined
                                    }
                                    onValueChange={selectAttendanceSession}
                                    disabled={sessions.length === 0}
                                >
                                    <SelectTrigger className="h-9">
                                        <SelectValue placeholder="Select session" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {sessions.map((session) => (
                                            <SelectItem
                                                key={session.id}
                                                value={String(session.id)}
                                            >
                                                {session.name} (
                                                {session.attendances_count ?? 0}
                                                )
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={downloadAttendeesCsv}
                                disabled={attendees.length === 0}
                                className="h-9 shrink-0 gap-1.5"
                            >
                                <Download className="size-4" />
                                <span>Export CSV</span>
                            </Button>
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
                    ) : filteredAttendees.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            No attendees matching &ldquo;{attendeeSearch}
                            &rdquo;.
                        </p>
                    ) : (
                        <>
                            {/* Mobile Card List View */}
                            <div className="divide-y divide-border/60 sm:hidden">
                                {filteredAttendees.map((item) => (
                                    <div
                                        key={item.id}
                                        className="space-y-2 py-3.5 first:pt-0 last:pb-0"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <p className="text-sm leading-snug font-semibold">
                                                    {item.student.name ??
                                                        'Student'}
                                                </p>
                                                {item.student
                                                    .student_number && (
                                                    <p className="font-mono text-xs text-muted-foreground">
                                                        {
                                                            item.student
                                                                .student_number
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                            <Badge
                                                variant="outline"
                                                className="shrink-0 gap-1 bg-muted/40 text-[11px] font-normal"
                                            >
                                                <Clock className="size-3 text-muted-foreground" />
                                                {formatCheckInTime(
                                                    item.checked_in_at,
                                                )}
                                            </Badge>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                            {item.student.department && (
                                                <Badge
                                                    variant="secondary"
                                                    className="px-1.5 py-0 text-[10px]"
                                                >
                                                    {item.student.department}
                                                </Badge>
                                            )}
                                            {item.student.year_level && (
                                                <span className="text-muted-foreground/80">
                                                    {item.student.year_level}{' '}
                                                    Year
                                                </span>
                                            )}
                                            {item.student.section && (
                                                <>
                                                    <span>•</span>
                                                    <span className="text-muted-foreground/80">
                                                        Sec.{' '}
                                                        {item.student.section}
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop / Tablet Table View */}
                            <div className="hidden sm:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Name</TableHead>
                                            <TableHead>Student no.</TableHead>
                                            <TableHead>Department</TableHead>
                                            <TableHead>Year</TableHead>
                                            <TableHead>Section</TableHead>
                                            <TableHead className="text-right">
                                                Time
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredAttendees.map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell className="font-medium">
                                                    {item.student.name ??
                                                        'Student'}
                                                </TableCell>
                                                <TableCell>
                                                    {item.student
                                                        .student_number ?? '—'}
                                                </TableCell>
                                                <TableCell>
                                                    {item.student.department ??
                                                        '—'}
                                                </TableCell>
                                                <TableCell>
                                                    {item.student.year_level ??
                                                        '—'}
                                                </TableCell>
                                                <TableCell>
                                                    {item.student.section ??
                                                        '—'}
                                                </TableCell>
                                                <TableCell className="text-right text-muted-foreground">
                                                    {formatCheckInTime(
                                                        item.checked_in_at,
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </>
                    )}
                </CardContent>
            </Card>

            {/* Confirmation Dialog for Adding a Session */}
            <Dialog
                open={sessionToAdd !== null}
                onOpenChange={(open) => !open && setSessionToAdd(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Plus className="size-5 text-primary" />
                            Confirm New Attendance Session
                        </DialogTitle>
                        <DialogDescription>
                            Are you sure you want to create this attendance
                            session?
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-2 rounded-lg border bg-muted/40 p-4">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">
                                Session Name:
                            </span>
                            <span className="font-semibold">
                                {sessionToAdd}
                            </span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">
                                Initial Status:
                            </span>
                            <Badge variant="outline">Scheduled</Badge>
                        </div>
                        <p className="pt-1 text-xs text-muted-foreground">
                            Once created, you can open this session whenever you
                            are ready to scan student QR codes.
                        </p>
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setSessionToAdd(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={confirmCreateSession}
                            disabled={sessionForm.processing}
                        >
                            {sessionForm.processing ? (
                                <LoaderCircle className="size-4 animate-spin" />
                            ) : (
                                'Yes, Create Session'
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Strict Confirmation Dialog for Deleting a Session */}
            <Dialog
                open={sessionToDelete !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setSessionToDelete(null);
                        setDeleteConfirmName('');
                        setDeleteAcknowledged(false);
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-destructive">
                            <ShieldAlert className="size-5 shrink-0" />
                            {hasAttendancesToDelete
                                ? 'Delete Session & Wipe Records?'
                                : 'Delete Attendance Session?'}
                        </DialogTitle>
                        <DialogDescription>
                            {hasAttendancesToDelete
                                ? 'This session contains existing attendance records. Deletion requires strict confirmation.'
                                : `Are you sure you want to delete "${sessionToDelete?.name}"?`}
                        </DialogDescription>
                    </DialogHeader>

                    {hasAttendancesToDelete ? (
                        <div className="space-y-4 py-1">
                            <div className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3.5 text-destructive">
                                <div className="flex items-center gap-2 text-sm font-semibold">
                                    <AlertTriangle className="size-4 shrink-0" />
                                    <span>Irreversible Data Loss Warning</span>
                                </div>
                                <p className="text-xs leading-relaxed text-destructive/90">
                                    This session has{' '}
                                    <strong className="underline">
                                        {sessionToDelete?.attendances_count}{' '}
                                        recorded student check-in(s)
                                    </strong>
                                    . Deleting it will permanently wipe out all
                                    of these check-in records. This action{' '}
                                    <strong>CANNOT</strong> be undone.
                                </p>
                            </div>

                            <div className="space-y-2">
                                <Label className="text-xs font-medium">
                                    Type the session name{' '}
                                    <span className="font-mono font-bold text-destructive">
                                        {sessionToDelete?.name}
                                    </span>{' '}
                                    to confirm:
                                </Label>
                                <Input
                                    value={deleteConfirmName}
                                    maxLength={100}
                                    onChange={(e) =>
                                        setDeleteConfirmName(e.target.value)
                                    }
                                    placeholder={sessionToDelete?.name}
                                    className="font-mono text-sm"
                                    autoFocus
                                />
                            </div>

                            <div className="flex items-start gap-2.5 pt-1">
                                <Checkbox
                                    id="delete-session-ack"
                                    checked={deleteAcknowledged}
                                    onCheckedChange={(val) =>
                                        setDeleteAcknowledged(!!val)
                                    }
                                />
                                <Label
                                    htmlFor="delete-session-ack"
                                    className="cursor-pointer text-xs leading-normal text-muted-foreground"
                                >
                                    I acknowledge that all{' '}
                                    {sessionToDelete?.attendances_count}{' '}
                                    attendance check-ins will be permanently
                                    erased.
                                </Label>
                            </div>
                        </div>
                    ) : (
                        <div className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
                            Session{' '}
                            <strong className="text-foreground">
                                {sessionToDelete?.name}
                            </strong>{' '}
                            has no recorded check-ins and will be permanently
                            removed.
                        </div>
                    )}

                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                                setSessionToDelete(null);
                                setDeleteConfirmName('');
                                setDeleteAcknowledged(false);
                            }}
                            disabled={isDeletingSession}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={confirmDeleteSession}
                            disabled={!canDeleteSession || isDeletingSession}
                            className="gap-1.5"
                        >
                            {isDeletingSession ? (
                                <LoaderCircle className="size-4 animate-spin" />
                            ) : (
                                <Trash2 className="size-4" />
                            )}
                            <span>
                                {hasAttendancesToDelete
                                    ? 'Permanently Delete Session'
                                    : 'Delete Session'}
                            </span>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
