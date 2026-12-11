import { router, useForm, usePoll } from '@inertiajs/react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import type { Html5QrcodeCameraScanConfig } from 'html5-qrcode';
import {
    AlertTriangle,
    ArrowUpDown,
    Camera,
    CameraOff,
    CheckCircle2,
    Clock,
    Download,
    FileText,
    Filter,
    LoaderCircle,
    Lock,
    Pencil,
    Plus,
    QrCode,
    RotateCcw,
    Search,
    ShieldAlert,
    Trash2,
    Users,
    XCircle,
} from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { exportMethod as exportAttendance } from '@/actions/App/Http/Controllers/Organization/AttendanceController';
import { store as scanAttendance } from '@/actions/App/Http/Controllers/Organization/AttendanceScanController';
import {
    close as closeAttendanceSession,
    destroy as destroyAttendanceSession,
    open as openAttendanceSession,
    store as storeAttendanceSession,
    update as updateAttendanceSession,
} from '@/actions/App/Http/Controllers/Organization/AttendanceSessionController';
import { ScheduleDayLabel } from '@/components/attendance/schedule-day-label';
import InputError from '@/components/input-error';
import LastActorNote from '@/components/last-actor-note';
import ExportRosterDialog, {
    DEFAULT_ROSTER_SORT_OPTIONS,
} from '@/components/organization/export-roster-dialog';
import type {
    ExportFormat,
    ExportRosterSubmitPayload,
    RosterSortOption,
} from '@/components/organization/export-roster-dialog';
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
const PRESET_SESSION_TIMEFRAMES: Record<
    string,
    { start_time: string; end_time: string }
> = {
    Morning: { start_time: '07:00', end_time: '09:00' },
    Noon: { start_time: '12:00', end_time: '13:00' },
    Afternoon: { start_time: '13:00', end_time: '17:00' },
};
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

/** Stop residual camera tracks even when the scanner library's own teardown fails. */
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
    status?: 'checked_in' | 'late' | string;
    status_label?: string;
    checked_in_at: string | null;
    student: {
        id: number | null;
        name: string | null;
        student_number: string | null;
        department: string | null;
        course?: string | null;
        course_code?: string | null;
        course_name?: string | null;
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
        status?: 'checked_in' | 'late' | string;
        status_label?: string;
        checked_in_at: string | null;
        session: { id: number; name: string };
        student: {
            id: number;
            name: string;
            student_number: string | null;
            department: string | null;
            course?: string | null;
            course_code?: string | null;
            course_name?: string | null;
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

function sortSessionAttendances(
    items: SessionAttendance[],
    sortBy: RosterSortOption,
): SessionAttendance[] {
    const copy = [...items];

    switch (sortBy) {
        case 'name_asc':
            return copy.sort((a, b) =>
                (a.student.name ?? '').localeCompare(b.student.name ?? ''),
            );
        case 'name_desc':
            return copy.sort((a, b) =>
                (b.student.name ?? '').localeCompare(a.student.name ?? ''),
            );
        case 'time_asc':
            return copy.sort((a, b) =>
                (a.checked_in_at ?? '').localeCompare(b.checked_in_at ?? ''),
            );
        case 'time_desc':
            return copy.sort((a, b) =>
                (b.checked_in_at ?? '').localeCompare(a.checked_in_at ?? ''),
            );
        case 'status':
            return copy.sort((a, b) => {
                const rankA = a.status === 'late' ? 1 : 0;
                const rankB = b.status === 'late' ? 1 : 0;
                if (rankA !== rankB) {
                    return rankA - rankB;
                }
                return (a.student.name ?? '').localeCompare(
                    b.student.name ?? '',
                );
            });
        case 'class':
        default:
            return copy.sort(compareAttendances);
    }
}

function attendanceStatusBadge(item: {
    status?: string | null;
    status_label?: string | null;
}) {
    const isLate = item.status === 'late';
    const label = item.status_label ?? (isLate ? 'Check-in, Late' : 'Check-in');

    if (isLate) {
        return (
            <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-500/10 text-[11px] font-medium text-amber-600 dark:text-amber-300"
            >
                {label}
            </Badge>
        );
    }

    return (
        <Badge
            variant="outline"
            className="border-emerald-500/40 bg-emerald-500/10 text-[11px] font-medium text-emerald-600 dark:text-emerald-300"
        >
            {label}
        </Badge>
    );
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

/**
 * Manage manual attendance sessions, camera scanning and the selected roster.
 *
 * Props contain server-authorized event/session summaries. Browser camera use
 * needs permission and a secure context; facing-mode/device fallbacks support
 * mobile browsers. Scanner DOM stays mounted while hidden because Html5Qrcode
 * owns it. Camera start/stop and effect cleanup must release media tracks.
 *
 * The server validates QR signatures and eligibility. Client in-flight/throttle
 * guards reduce repeated scans; they do not establish attendance authorization.
 */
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
    const [selectedDepartment, setSelectedDepartment] = useState('all');
    const [selectedCourse, setSelectedCourse] = useState('all');
    const [selectedYear, setSelectedYear] = useState('all');
    const [selectedSection, setSelectedSection] = useState('all');
    const [selectedAttendanceStatus, setSelectedAttendanceStatus] = useState<
        'all' | 'checked_in' | 'late'
    >('all');
    const [sortBy, setSortBy] = useState<RosterSortOption>('class');
    const [exportDialogOpen, setExportDialogOpen] = useState(false);
    const [exportInitialFormat, setExportInitialFormat] =
        useState<ExportFormat>('csv');
    const [sessionToAdd, setSessionToAdd] = useState<string | null>(null);
    const [addSessionDate, setAddSessionDate] = useState('');
    const [editSessionDate, setEditSessionDate] = useState('');
    const [sessionErrors, setSessionErrors] = useState<Record<string, string>>(
        {},
    );
    const [isCreatingSession, setIsCreatingSession] = useState(false);
    const [addStartTime, setAddStartTime] = useState('');
    const [addEndTime, setAddEndTime] = useState('');
    const [sessionToEdit, setSessionToEdit] =
        useState<AttendanceSessionResource | null>(null);
    const [editName, setEditName] = useState('');
    const [editStartTime, setEditStartTime] = useState('');
    const [editEndTime, setEditEndTime] = useState('');
    const [isUpdatingSession, setIsUpdatingSession] = useState(false);
    const [sessionToDelete, setSessionToDelete] =
        useState<AttendanceSessionResource | null>(null);
    const [deleteConfirmName, setDeleteConfirmName] = useState('');
    const [deleteAcknowledged, setDeleteAcknowledged] = useState(false);
    const [isDeletingSession, setIsDeletingSession] = useState(false);
    const [sessionToOpen, setSessionToOpen] =
        useState<AttendanceSessionResource | null>(null);
    const [isOpeningSession, setIsOpeningSession] = useState(false);
    const [sessionToClose, setSessionToClose] =
        useState<AttendanceSessionResource | null>(null);
    const [isClosingSession, setIsClosingSession] = useState(false);

    const scannerRef = useRef<Html5Qrcode | null>(null);
    const lastScanAt = useRef(0);
    const processingScan = useRef(false);
    const startingCamera = useRef(false);

    const sessionForm = useForm({ name: '' });
    const eventConcluded = selectedEvent
        ? isEventCompleted(selectedEvent)
        : false;
    const isRealtimeActive = Boolean(selectedEventId && !eventConcluded);

    const { start: startPolling, stop: stopPolling } = usePoll(
        3000,
        {
            only: [
                'sessions',
                'openSession',
                'selectedSessionId',
                'registeredCount',
                'sessionAttendances',
            ],
        },
        {
            autoStart: isRealtimeActive,
            keepAlive: true,
        },
    );

    useEffect(() => {
        if (isRealtimeActive) {
            startPolling();
        } else {
            stopPolling();
        }
    }, [isRealtimeActive, startPolling, stopPolling]);

    useEffect(() => {
        setAttendees(sessionAttendances);
    }, [sessionAttendances]);

    useEffect(() => {
        setCheckedInCount(openSession?.attendances_count ?? 0);
    }, [openSession?.id, openSession?.attendances_count]);

    useEffect(() => {
        setLastResult(null);
        setAttendeeSearch('');
        setSelectedDepartment('all');
        setSelectedCourse('all');
        setSelectedYear('all');
        setSelectedSection('all');
        setSelectedAttendanceStatus('all');
    }, [selectedEventId, selectedSessionId]);

    const departmentOptions = useMemo(() => {
        const set = new Set<string>();
        attendees.forEach((item) => {
            if (item.student.department) {
                set.add(item.student.department);
            }
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [attendees]);

    const courseOptions = useMemo(() => {
        const map = new Map<string, string>();
        attendees.forEach((item) => {
            if (
                selectedDepartment !== 'all' &&
                item.student.department !== selectedDepartment
            ) {
                return;
            }
            const code = item.student.course_code || item.student.course || '';
            if (code) {
                map.set(code, code);
            }
        });
        return Array.from(map.entries()).sort(([, a], [, b]) =>
            a.localeCompare(b),
        );
    }, [attendees, selectedDepartment]);

    const yearOptions = useMemo(() => {
        const set = new Set<string>();
        attendees.forEach((item) => {
            if (
                selectedDepartment !== 'all' &&
                item.student.department !== selectedDepartment
            ) {
                return;
            }
            const code = item.student.course_code || item.student.course || '';
            if (selectedCourse !== 'all' && code !== selectedCourse) {
                return;
            }
            if (item.student.year_level) {
                set.add(item.student.year_level);
            }
        });
        return Array.from(set).sort((a, b) =>
            a.localeCompare(b, undefined, { numeric: true }),
        );
    }, [attendees, selectedDepartment, selectedCourse]);

    const sectionOptions = useMemo(() => {
        const set = new Set<string>();
        attendees.forEach((item) => {
            if (
                selectedDepartment !== 'all' &&
                item.student.department !== selectedDepartment
            ) {
                return;
            }
            const code = item.student.course_code || item.student.course || '';
            if (selectedCourse !== 'all' && code !== selectedCourse) {
                return;
            }
            if (
                selectedYear !== 'all' &&
                item.student.year_level !== selectedYear
            ) {
                return;
            }
            if (item.student.section) {
                set.add(item.student.section);
            }
        });
        return Array.from(set).sort((a, b) =>
            a.localeCompare(b, undefined, { numeric: true }),
        );
    }, [attendees, selectedDepartment, selectedCourse, selectedYear]);

    const hasActiveAttendeeFilters =
        attendeeSearch.trim() !== '' ||
        selectedDepartment !== 'all' ||
        selectedCourse !== 'all' ||
        selectedYear !== 'all' ||
        selectedSection !== 'all' ||
        selectedAttendanceStatus !== 'all';

    const resetAttendeeFilters = () => {
        setAttendeeSearch('');
        setSelectedDepartment('all');
        setSelectedCourse('all');
        setSelectedYear('all');
        setSelectedSection('all');
        setSelectedAttendanceStatus('all');
    };

    const filteredAttendees = useMemo(() => {
        const filtered = attendees.filter((item) => {
            if (
                selectedDepartment !== 'all' &&
                item.student.department !== selectedDepartment
            ) {
                return false;
            }

            const courseCode =
                item.student.course_code || item.student.course || '';
            if (selectedCourse !== 'all' && courseCode !== selectedCourse) {
                return false;
            }

            if (
                selectedYear !== 'all' &&
                item.student.year_level !== selectedYear
            ) {
                return false;
            }

            if (
                selectedSection !== 'all' &&
                item.student.section !== selectedSection
            ) {
                return false;
            }

            if (selectedAttendanceStatus !== 'all') {
                const status = item.status ?? 'checked_in';
                if (status !== selectedAttendanceStatus) {
                    return false;
                }
            }

            if (!attendeeSearch.trim()) {
                return true;
            }
            const query = attendeeSearch.toLowerCase().trim();
            const name = (item.student.name ?? '').toLowerCase();
            const studentNum = (
                item.student.student_number ?? ''
            ).toLowerCase();
            const dept = (item.student.department ?? '').toLowerCase();
            const course = (
                item.student.course_code ??
                item.student.course ??
                ''
            ).toLowerCase();
            const courseName = (item.student.course_name ?? '').toLowerCase();
            const year = (item.student.year_level ?? '').toLowerCase();
            const sec = (item.student.section ?? '').toLowerCase();
            const statusLabel = (item.status_label ?? '').toLowerCase();

            return (
                name.includes(query) ||
                studentNum.includes(query) ||
                dept.includes(query) ||
                course.includes(query) ||
                courseName.includes(query) ||
                year.includes(query) ||
                sec.includes(query) ||
                statusLabel.includes(query)
            );
        });

        return sortSessionAttendances(filtered, sortBy);
    }, [
        attendees,
        selectedDepartment,
        selectedCourse,
        selectedYear,
        selectedSection,
        selectedAttendanceStatus,
        attendeeSearch,
        sortBy,
    ]);

    const lateCountInSelectedSession = useMemo(() => {
        return attendees.filter((item) => item.status === 'late').length;
    }, [attendees]);

    const onTimeCountInSelectedSession = useMemo(() => {
        return attendees.filter((item) => item.status !== 'late').length;
    }, [attendees]);

    const selectedSession = useMemo(() => {
        return (
            sessions.find((session) => session.id === selectedSessionId) ??
            openSession ??
            null
        );
    }, [sessions, selectedSessionId, openSession]);

    const exportRecords = useMemo(() => {
        return attendees.map((item) => ({
            department: item.student.department ?? '',
            courseCode: item.student.course_code || item.student.course || '',
            courseLabel: item.student.course_code || item.student.course || '',
            yearLevel: item.student.year_level ?? '',
            section: item.student.section ?? '',
        }));
    }, [attendees]);

    useEffect(() => {
        return () => {
            void stopCamera();
        };
    }, []);

    useEffect(() => {
        if ((!openSession || openSession.is_available === false) && cameraOn) {
            void stopCamera();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openSession?.id, openSession?.is_available]);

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

    const openAddSessionDialog = (name: string) => {
        const trimmed = name.trim();
        const preset = PRESET_SESSION_TIMEFRAMES[trimmed];
        setSessionErrors({});
        setAddSessionDate(selectedEvent?.start_datetime.slice(0, 10) ?? '');
        setSessionToAdd(trimmed);
        setAddStartTime(preset?.start_time ?? '07:00');
        setAddEndTime(preset?.end_time ?? '09:00');
    };

    const createSession = (
        name: string,
        startTime: string | null,
        endTime: string | null,
    ) => {
        if (!selectedEventId || !name.trim()) {
            return;
        }

        router.post(
            storeAttendanceSession.url(selectedEventId),
            {
                name: name.trim(),
                session_date: addSessionDate,
                start_time: startTime || null,
                end_time: endTime || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    sessionForm.reset('name');
                    setSessionToAdd(null);
                },
                onStart: () => setIsCreatingSession(true),
                onError: (errors) => setSessionErrors(errors),
                onFinish: () => setIsCreatingSession(false),
            },
        );
    };

    const handlePresetClick = (name: string) => {
        openAddSessionDialog(name);
    };

    const handleCreateSubmit = (event: React.FormEvent) => {
        event.preventDefault();

        if (!selectedEventId || !sessionForm.data.name.trim()) {
            return;
        }

        openAddSessionDialog(sessionForm.data.name.trim());
    };

    const confirmCreateSession = () => {
        if (!sessionToAdd || isCreatingSession) {
            return;
        }

        setSessionErrors({});
        if (!addSessionDate) {
            setSessionErrors({
                session_date: 'Choose a date within the event schedule.',
            });
            return;
        }

        if (addStartTime && addEndTime && addEndTime <= addStartTime) {
            toast.error('End time must be after the start time.');
            return;
        }

        createSession(
            sessionToAdd,
            addStartTime.trim() || null,
            addEndTime.trim() || null,
        );
    };

    const handleEditClick = (session: AttendanceSessionResource) => {
        setSessionErrors({});
        setEditSessionDate(
            session.session_date ??
                selectedEvent?.start_datetime.slice(0, 10) ??
                '',
        );
        setSessionToEdit(session);
        setEditName(session.name);
        setEditStartTime(session.start_time ?? '');
        setEditEndTime(session.end_time ?? '');
    };

    const confirmUpdateSession = () => {
        if (!selectedEventId || !sessionToEdit || !editName.trim()) {
            return;
        }

        setSessionErrors({});
        if (!editSessionDate) {
            setSessionErrors({
                session_date: 'Choose a date within the event schedule.',
            });
            return;
        }

        if (editStartTime && editEndTime && editEndTime <= editStartTime) {
            toast.error('End time must be after the start time.');
            return;
        }

        setIsUpdatingSession(true);
        router.patch(
            updateAttendanceSession.url({
                event: selectedEventId,
                session: sessionToEdit.id,
            }),
            {
                name: editName.trim(),
                session_date: editSessionDate,
                start_time: editStartTime.trim() || null,
                end_time: editEndTime.trim() || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(`Session "${editName.trim()}" updated.`);
                    setSessionToEdit(null);
                },
                onError: (errors) => setSessionErrors(errors),
                onFinish: () => setIsUpdatingSession(false),
            },
        );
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

    const handleOpenSessionClick = (session: AttendanceSessionResource) => {
        if (session.is_available === false) {
            toast.error(
                session.opening_blocked_reason ??
                    'This attendance session has not started yet.',
            );
            return;
        }
        setSessionToOpen(session);
    };

    const confirmOpenSession = () => {
        if (!selectedEventId || !sessionToOpen) {
            return;
        }

        const previousOpenName =
            openSession && openSession.id !== sessionToOpen.id
                ? openSession.name
                : null;
        const targetName = sessionToOpen.name;

        setIsOpeningSession(true);
        router.post(
            openAttendanceSession.url({
                event: selectedEventId,
                session: sessionToOpen.id,
            }),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(
                        previousOpenName
                            ? `Closed "${previousOpenName}" and opened "${targetName}".`
                            : `Session "${targetName}" is now open for QR scanning.`,
                    );
                    setSessionToOpen(null);
                },
                onFinish: () => setIsOpeningSession(false),
            },
        );
    };

    const handleCloseSessionClick = (session: AttendanceSessionResource) => {
        setSessionToClose(session);
    };

    const confirmCloseSession = () => {
        if (!selectedEventId || !sessionToClose) {
            return;
        }

        const targetName = sessionToClose.name;
        if (cameraOn) {
            void stopCamera();
        }

        setIsClosingSession(true);
        router.post(
            closeAttendanceSession.url({
                event: selectedEventId,
                session: sessionToClose.id,
            }),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(`Session "${targetName}" has been closed.`);
                    setSessionToClose(null);
                },
                onFinish: () => setIsClosingSession(false),
            },
        );
    };

    const openExportDialog = (format: ExportFormat) => {
        setExportInitialFormat(format);
        setExportDialogOpen(true);
    };

    const handleExportAttendees = (payload: ExportRosterSubmitPayload) => {
        if (!selectedEventId) {
            return;
        }

        const query: Record<string, string | number> = {
            format: payload.format,
            include_signature: payload.includeSignature ? 1 : 0,
            sort: payload.sort || sortBy,
        };

        const sessionFilter =
            payload.contextFilter && payload.contextFilter !== 'all'
                ? Number(payload.contextFilter)
                : null;
        if (sessionFilter) {
            query.session = sessionFilter;
        }
        if (payload.department !== 'all') {
            query.department = payload.department;
        }
        if (payload.course !== 'all') {
            query.course = payload.course;
        }
        if (payload.yearLevel !== 'all') {
            query.year_level = payload.yearLevel;
        }
        if (payload.section !== 'all') {
            query.section = payload.section;
        }
        if (selectedAttendanceStatus !== 'all') {
            query.attendance_status = selectedAttendanceStatus;
        }
        if (attendeeSearch.trim()) {
            query.search = attendeeSearch.trim();
        }

        const url = exportAttendance[
            '/organization/events/{event}/attendance/export'
        ].url(selectedEventId, { query });

        window.location.assign(url);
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
        if (
            !openSession ||
            !selectedEventId ||
            openSession.is_available === false
        ) {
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

    // Scan ingestion: session guards, 2.5-second throttle, server result and roster reconciliation.
    const handleScan = async (rawToken: string) => {
        const token = rawToken.trim();
        if (
            !token ||
            !selectedEventId ||
            !openSession ||
            openSession.is_available === false ||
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
                                status: data.attendance!.status ?? 'checked_in',
                                status_label:
                                    data.attendance!.status_label ?? 'Check-in',
                                checked_in_at: data.attendance!.checked_in_at,
                                student: {
                                    id: data.attendance!.student.id,
                                    name: data.attendance!.student.name,
                                    student_number:
                                        data.attendance!.student.student_number,
                                    department:
                                        data.attendance!.student.department,
                                    course: data.attendance!.student.course,
                                    course_code:
                                        data.attendance!.student.course_code,
                                    course_name:
                                        data.attendance!.student.course_name,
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

                router.reload({
                    only: [
                        'sessions',
                        'openSession',
                        'registeredCount',
                        'sessionAttendances',
                    ],
                });
            }
        } catch {
            toast.error('Could not record attendance. Try again.');
            lastScanAt.current = 0;
        } finally {
            processingScan.current = false;
            setScanning(false);
        }
    };

    // Roster presentation state remains local; session counts are refreshed from the server.
    const toggleSortColumn = (column: 'name' | 'class' | 'status' | 'time') => {
        if (column === 'name') {
            setSortBy((prev) =>
                prev === 'name_asc' ? 'name_desc' : 'name_asc',
            );
            return;
        }
        if (column === 'time') {
            setSortBy((prev) =>
                prev === 'time_desc' ? 'time_asc' : 'time_desc',
            );
            return;
        }
        if (column === 'status') {
            setSortBy((prev) => (prev === 'status' ? 'class' : 'status'));
            return;
        }
        setSortBy('class');
    };

    return (
        <div className="space-y-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
                Sessions use the event’s start date. You can prepare them ahead
                of time; Open becomes available once both the event and session
                have started.
            </p>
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

            {/* Compact Top Control Bar & Sessions Strip (keeps Session Attendees visible at first look) */}
            <Card className="border-border/70 shadow-sm">
                <CardContent className="space-y-4 p-4 sm:p-5">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-2.5 rounded-xl border bg-muted/30 px-3.5 py-2">
                                <Users className="size-4 text-primary" />
                                <div>
                                    <p className="text-[11px] font-medium text-muted-foreground">
                                        Checked in (Open Session)
                                    </p>
                                    <p className="text-lg leading-tight font-bold">
                                        {checkedInCount}
                                        <span className="text-xs font-normal text-muted-foreground">
                                            /{registeredCount}
                                        </span>
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2.5 rounded-xl border bg-muted/30 px-3.5 py-2">
                                <QrCode className="size-4 text-primary" />
                                <div>
                                    <p className="text-[11px] font-medium text-muted-foreground">
                                        Open Session
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <p className="text-sm leading-tight font-semibold">
                                            {openSession?.name ?? 'None'}
                                        </p>
                                        {openSession?.schedule_label && (
                                            <Badge
                                                variant="outline"
                                                className="gap-1 px-1.5 py-0 text-[10px] font-normal text-muted-foreground"
                                            >
                                                <Clock className="size-2.5" />
                                                {openSession.schedule_label}
                                            </Badge>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {attendees.length > 0 && (
                                <div className="flex items-center gap-2 rounded-xl border bg-muted/30 px-3.5 py-2 text-xs">
                                    <div className="flex items-center gap-1.5">
                                        <span className="size-2 rounded-full bg-emerald-500" />
                                        <span className="text-muted-foreground">
                                            Check-in:
                                        </span>
                                        <span className="font-semibold">
                                            {onTimeCountInSelectedSession}
                                        </span>
                                    </div>
                                    <span className="text-muted-foreground/40">
                                        ·
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                        <span className="size-2 rounded-full bg-amber-500" />
                                        <span className="text-muted-foreground">
                                            Late:
                                        </span>
                                        <span className="font-semibold text-amber-600 dark:text-amber-400">
                                            {lateCountInSelectedSession}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                size="default"
                                variant={cameraOn ? 'destructive' : 'default'}
                                onClick={() => void toggleCamera()}
                                disabled={
                                    !openSession ||
                                    eventConcluded ||
                                    openSession.is_available === false
                                }
                                title={
                                    openSession?.opening_blocked_reason ??
                                    undefined
                                }
                                className="w-full gap-2 font-medium shadow-sm sm:w-auto"
                            >
                                {cameraOn ? (
                                    <>
                                        <CameraOff className="size-4" />
                                        <span>Stop Camera Scanner</span>
                                    </>
                                ) : (
                                    <>
                                        <Camera className="size-4" />
                                        <span>
                                            {eventConcluded
                                                ? 'Scanner Unavailable (Event Ended)'
                                                : openSession?.is_available ===
                                                    false
                                                  ? 'Session Unavailable'
                                                  : openSession
                                                    ? `Start Camera Scanner (${openSession.name})`
                                                    : 'Open a Session to Scan'}
                                        </span>
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>

                    {/* Active Camera Viewport (only visible when cameraOn is true; remains mounted in DOM for Html5Qrcode) */}
                    <div
                        className={
                            cameraOn
                                ? 'w-[calc(100%+2rem)] max-w-none space-y-3 pt-1 -mx-4 sm:mx-auto sm:w-full sm:max-w-2xl'
                                : 'hidden'
                        }
                    >
                        <div className="scanner-viewport relative aspect-square w-full min-h-[min(62dvh,22rem)] max-h-[min(72dvh,28rem)] overflow-hidden rounded-xl border bg-black shadow-xl sm:aspect-[4/3] sm:min-h-0 sm:max-h-[min(420px,55dvh)] sm:rounded-2xl">
                            <ScannerSurface />
                            {cameraOn && (
                                <>
                                    <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
                                        <Badge className="border-green-500/30 bg-green-500/20 text-green-300 backdrop-blur-md">
                                            <span className="mr-2 size-1.5 animate-pulse rounded-full bg-green-400" />
                                            {scanning
                                                ? 'Recording…'
                                                : `Scanning: ${openSession?.name ?? ''}`}
                                        </Badge>
                                        {openSession?.schedule_label && (
                                            <Badge
                                                variant="outline"
                                                className="border-white/20 bg-black/60 text-[11px] text-white/90 backdrop-blur-md"
                                            >
                                                <Clock className="mr-1 size-3" />
                                                {openSession.schedule_label}
                                            </Badge>
                                        )}
                                    </div>

                                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                        <div className="relative size-[min(78vw,18.5rem)] rounded-2xl border-2 border-white/25 sm:size-64 md:size-72">
                                            <div className="absolute -top-0.5 -left-0.5 size-5 rounded-tl-lg border-t-3 border-l-3 border-primary" />
                                            <div className="absolute -top-0.5 -right-0.5 size-5 rounded-tr-lg border-t-3 border-r-3 border-primary" />
                                            <div className="absolute -bottom-0.5 -left-0.5 size-5 rounded-bl-lg border-b-3 border-l-3 border-primary" />
                                            <div className="absolute -right-0.5 -bottom-0.5 size-5 rounded-br-lg border-r-3 border-b-3 border-primary" />
                                        </div>
                                    </div>

                                    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-4">
                                        <span className="rounded-full border border-white/10 bg-black/60 px-3 py-1 text-center text-[11px] text-white/90 backdrop-blur-md">
                                            Aim at QR code · Hold 20–30 cm (8–12
                                            in) away
                                        </span>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    {lastResult && (
                        <div
                            className={`flex items-start gap-3 rounded-xl border p-3 ${
                                lastResult.ok
                                    ? 'border-green-500/40 bg-green-500/5'
                                    : 'border-destructive/40 bg-destructive/5'
                            }`}
                        >
                            {lastResult.ok ? (
                                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" />
                            ) : (
                                <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                            )}
                            <div className="min-w-0 flex-1 text-xs sm:text-sm">
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="font-medium">
                                        {lastResult.message}
                                    </p>
                                    {lastResult.attendance &&
                                        attendanceStatusBadge(
                                            lastResult.attendance,
                                        )}
                                </div>
                                {lastResult.attendance && (
                                    <p className="text-xs text-muted-foreground">
                                        {lastResult.attendance.student.name}
                                        {lastResult.attendance.student
                                            .student_number
                                            ? ` · ${lastResult.attendance.student.student_number}`
                                            : ''}
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Compact Sessions Management Strip */}
                    <div className="space-y-3 border-t border-border/60 pt-3">
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                    Sessions
                                </span>
                                {PRESET_SESSIONS.map((name) => (
                                    <Button
                                        key={name}
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 gap-1 px-2.5 text-xs"
                                        disabled={
                                            eventConcluded || isCreatingSession
                                        }
                                        onClick={() => handlePresetClick(name)}
                                    >
                                        <Plus className="size-3" /> {name}
                                    </Button>
                                ))}
                            </div>

                            <form
                                onSubmit={handleCreateSubmit}
                                className="flex w-full gap-2 sm:w-auto"
                            >
                                <Input
                                    placeholder={
                                        eventConcluded
                                            ? 'Event has ended — sessions closed'
                                            : 'Custom session name...'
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
                                    className="h-8 text-xs sm:w-48"
                                />
                                <Button
                                    type="submit"
                                    size="sm"
                                    className="h-8 px-3 text-xs"
                                    disabled={
                                        eventConcluded ||
                                        isCreatingSession ||
                                        !sessionForm.data.name.trim()
                                    }
                                >
                                    {isCreatingSession ? (
                                        <LoaderCircle className="size-3.5 animate-spin" />
                                    ) : (
                                        'Add'
                                    )}
                                </Button>
                            </form>
                        </div>

                        {sessions.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                                No sessions yet. Add Morning, Noon, or Afternoon
                                with a customizable timeframe to get started.
                            </p>
                        ) : (
                            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                {sessions.map((session) => (
                                    <div
                                        key={session.id}
                                        className={`flex flex-col justify-between gap-2 rounded-xl border p-3 transition-colors ${
                                            session.id === selectedSessionId
                                                ? 'border-primary/40 bg-primary/5'
                                                : 'bg-card/50'
                                        }`}
                                    >
                                        <div className="min-w-0 space-y-1">
                                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            selectAttendanceSession(
                                                                String(
                                                                    session.id,
                                                                ),
                                                            )
                                                        }
                                                        className="text-left text-sm font-semibold hover:underline"
                                                    >
                                                        {session.name}
                                                    </button>
                                                    {statusBadge(
                                                        session.status,
                                                    )}
                                                    {session.is_system && (
                                                        <Badge
                                                            variant="outline"
                                                            className="text-[10px]"
                                                        >
                                                            Automatic
                                                        </Badge>
                                                    )}
                                                </div>
                                                <span className="text-xs font-medium text-muted-foreground">
                                                    {session.attendances_count ??
                                                        0}{' '}
                                                    checked in
                                                </span>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                                <Clock className="size-3 shrink-0 text-primary/80" />
                                                <span>
                                                    {session.schedule_label ??
                                                        'Open-ended timeframe'}
                                                </span>
                                            </div>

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
                                            {session.opening_blocked_reason && (
                                                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                                    {
                                                        session.opening_blocked_reason
                                                    }
                                                </p>
                                            )}
                                        </div>

                                        {!session.is_system && (
                                            <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    className="h-7 gap-1 px-2 text-xs"
                                                    disabled={eventConcluded}
                                                    onClick={() =>
                                                        handleEditClick(session)
                                                    }
                                                    title="Edit session timeframe"
                                                >
                                                    <Pencil className="size-3.5" />
                                                    <span>Timeframe</span>
                                                </Button>

                                                {session.status === 'open' ? (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="secondary"
                                                        className="h-7 px-2.5 text-xs"
                                                        onClick={() =>
                                                            handleCloseSessionClick(
                                                                session,
                                                            )
                                                        }
                                                    >
                                                        Close
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        className="h-7 px-2.5 text-xs"
                                                        disabled={
                                                            eventConcluded ||
                                                            session.is_available ===
                                                                false
                                                        }
                                                        onClick={() =>
                                                            handleOpenSessionClick(
                                                                session,
                                                            )
                                                        }
                                                        title={
                                                            session.opening_blocked_reason ??
                                                            undefined
                                                        }
                                                    >
                                                        Open
                                                    </Button>
                                                )}

                                                {session.status !== 'open' && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-7 px-2 text-destructive hover:text-destructive"
                                                        disabled={
                                                            eventConcluded
                                                        }
                                                        onClick={() =>
                                                            handleDeleteClick(
                                                                session,
                                                            )
                                                        }
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="space-y-4">
                    <div className="flex min-w-0 flex-col gap-3">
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
                                {isRealtimeActive && (
                                    <Badge
                                        variant="outline"
                                        className="gap-1.5 border-emerald-500/30 bg-emerald-500/10 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
                                    >
                                        <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                                        Live Sync
                                    </Badge>
                                )}
                                {selectedSession?.schedule_label && (
                                    <Badge
                                        variant="outline"
                                        className="gap-1 text-[11px] font-normal"
                                    >
                                        <Clock className="size-3 text-primary" />
                                        {selectedSession.schedule_label}
                                    </Badge>
                                )}
                                {attendees.length > 0 && (
                                    <Badge
                                        variant="secondary"
                                        className="text-xs font-semibold"
                                    >
                                        {filteredAttendees.length} /{' '}
                                        {attendees.length}
                                    </Badge>
                                )}
                            </div>
                            <CardDescription>
                                Customize filters and sorting below. Scans after
                                a session&apos;s end time are marked{' '}
                                <span className="font-medium text-amber-600 dark:text-amber-400">
                                    Check-in, Late
                                </span>
                                .
                            </CardDescription>
                        </div>
                        <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                            <div className="relative min-w-0">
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
                            <div className="min-w-0">
                                <Select
                                    value={
                                        selectedSessionId
                                            ? String(selectedSessionId)
                                            : undefined
                                    }
                                    onValueChange={selectAttendanceSession}
                                    disabled={sessions.length === 0}
                                >
                                    <SelectTrigger className="h-9 w-full min-w-0 [&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:truncate">
                                        <SelectValue placeholder="Select session" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {sessions.map((session) => (
                                            <SelectItem
                                                key={session.id}
                                                value={String(session.id)}
                                            >
                                                {session.display_name ??
                                                    session.name}{' '}
                                                (
                                                {session.attendances_count ?? 0}
                                                )
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openExportDialog('csv')}
                                    disabled={attendees.length === 0}
                                    className="h-9 flex-1 shrink-0 gap-1.5 sm:flex-none"
                                >
                                    <Download className="size-4 text-emerald-500" />
                                    <span>Export CSV</span>
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openExportDialog('pdf')}
                                    disabled={attendees.length === 0}
                                    className="h-9 flex-1 shrink-0 gap-1.5 sm:flex-none"
                                >
                                    <FileText className="size-4 text-primary" />
                                    <span>Export PDF</span>
                                </Button>
                            </div>
                        </div>
                    </div>

                    {/* Customizable On-Table Filters & Sorting */}
                    {attendees.length > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border/60 pt-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                                    <Filter className="size-3.5 text-primary" />
                                    Filter:
                                </span>

                                {/* Department Filter */}
                                <Select
                                    value={selectedDepartment}
                                    onValueChange={(val) => {
                                        setSelectedDepartment(val);
                                        setSelectedCourse('all');
                                    }}
                                >
                                    <SelectTrigger className="h-8 w-full rounded-lg bg-background text-xs sm:w-44">
                                        <SelectValue placeholder="All Departments" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All Departments
                                        </SelectItem>
                                        {departmentOptions.map((dept) => (
                                            <SelectItem key={dept} value={dept}>
                                                {dept}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>

                                {/* Course Filter */}
                                <Select
                                    value={selectedCourse}
                                    onValueChange={setSelectedCourse}
                                >
                                    <SelectTrigger className="h-8 w-full rounded-lg bg-background text-xs sm:w-32">
                                        <SelectValue placeholder="All Courses" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All Courses
                                        </SelectItem>
                                        {courseOptions.map(([code, label]) => (
                                            <SelectItem key={code} value={code}>
                                                {label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>

                                {/* Year Level Filter */}
                                <Select
                                    value={selectedYear}
                                    onValueChange={setSelectedYear}
                                >
                                    <SelectTrigger className="h-8 w-full rounded-lg bg-background text-xs sm:w-28">
                                        <SelectValue placeholder="All Years" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All Years
                                        </SelectItem>
                                        {yearOptions.map((yr) => (
                                            <SelectItem key={yr} value={yr}>
                                                {yr} Year
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>

                                {/* Section Filter */}
                                <Select
                                    value={selectedSection}
                                    onValueChange={setSelectedSection}
                                >
                                    <SelectTrigger className="h-8 w-full rounded-lg bg-background text-xs sm:w-28">
                                        <SelectValue placeholder="All Sections" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All Sections
                                        </SelectItem>
                                        {sectionOptions.map((sec) => (
                                            <SelectItem key={sec} value={sec}>
                                                Section {sec}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>

                                {/* Status Filter */}
                                <Select
                                    value={selectedAttendanceStatus}
                                    onValueChange={(val) =>
                                        setSelectedAttendanceStatus(
                                            val as
                                                | 'all'
                                                | 'checked_in'
                                                | 'late',
                                        )
                                    }
                                >
                                    <SelectTrigger className="h-8 w-full rounded-lg bg-background text-xs sm:w-36">
                                        <SelectValue placeholder="All Statuses" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All Statuses
                                        </SelectItem>
                                        <SelectItem value="checked_in">
                                            Check-in (
                                            {onTimeCountInSelectedSession})
                                        </SelectItem>
                                        <SelectItem value="late">
                                            Check-in, Late (
                                            {lateCountInSelectedSession})
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                                    <ArrowUpDown className="size-3.5 text-primary" />
                                    Sort:
                                </span>
                                <Select
                                    value={sortBy}
                                    onValueChange={(val) =>
                                        setSortBy(val as RosterSortOption)
                                    }
                                >
                                    <SelectTrigger className="h-8 w-full rounded-lg bg-background text-xs sm:w-56">
                                        <SelectValue placeholder="Sort by" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {DEFAULT_ROSTER_SORT_OPTIONS.map(
                                            (opt) => (
                                                <SelectItem
                                                    key={opt.value}
                                                    value={opt.value}
                                                >
                                                    {opt.label}
                                                </SelectItem>
                                            ),
                                        )}
                                    </SelectContent>
                                </Select>

                                {hasActiveAttendeeFilters && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={resetAttendeeFilters}
                                        className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                                    >
                                        <RotateCcw className="size-3.5" />
                                        Reset
                                    </Button>
                                )}
                            </div>
                        </div>
                    )}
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
                            No attendees match the current search or filters.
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
                                            <div className="flex flex-col items-end gap-1">
                                                {attendanceStatusBadge(item)}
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
                                            {(item.student.course_code ||
                                                item.student.course) && (
                                                <Badge
                                                    variant="outline"
                                                    className="px-1.5 py-0 text-[10px]"
                                                >
                                                    {item.student.course_code ??
                                                        item.student.course}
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
                                            <TableHead>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSortColumn('name')
                                                    }
                                                    className="inline-flex items-center gap-1 font-medium hover:text-foreground"
                                                >
                                                    <span>Name</span>
                                                    <ArrowUpDown className="size-3 text-muted-foreground" />
                                                </button>
                                            </TableHead>
                                            <TableHead>Student no.</TableHead>
                                            <TableHead>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSortColumn(
                                                            'class',
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1 font-medium hover:text-foreground"
                                                >
                                                    <span>Department</span>
                                                    <ArrowUpDown className="size-3 text-muted-foreground" />
                                                </button>
                                            </TableHead>
                                            <TableHead>Course</TableHead>
                                            <TableHead>Year</TableHead>
                                            <TableHead>Section</TableHead>
                                            <TableHead>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSortColumn(
                                                            'status',
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1 font-medium hover:text-foreground"
                                                >
                                                    <span>Status</span>
                                                    <ArrowUpDown className="size-3 text-muted-foreground" />
                                                </button>
                                            </TableHead>
                                            <TableHead className="text-right">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSortColumn('time')
                                                    }
                                                    className="inline-flex items-center justify-end gap-1 font-medium hover:text-foreground"
                                                >
                                                    <span>Time</span>
                                                    <ArrowUpDown className="size-3 text-muted-foreground" />
                                                </button>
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
                                                    {item.student.course_code ??
                                                        item.student.course ??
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
                                                <TableCell>
                                                    {attendanceStatusBadge(
                                                        item,
                                                    )}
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

            <ExportRosterDialog
                open={exportDialogOpen}
                onOpenChange={setExportDialogOpen}
                title="Export Session Attendees"
                description="Customize department, course, year level, section, sort order, format (CSV or PDF), and signature column before downloading."
                initialFormat={exportInitialFormat}
                initialFilters={{
                    department: selectedDepartment,
                    course: selectedCourse,
                    yearLevel: selectedYear,
                    section: selectedSection,
                    sort: sortBy,
                    contextFilter: selectedSessionId
                        ? String(selectedSessionId)
                        : 'all',
                }}
                records={exportRecords}
                contextFilterConfig={{
                    label: 'Attendance Session',
                    options: [
                        { value: 'all', label: 'All Sessions' },
                        ...sessions.map((s) => ({
                            value: String(s.id),
                            label: `${s.display_name ?? s.name} (${s.attendances_count ?? 0})`,
                        })),
                    ],
                }}
                onExport={handleExportAttendees}
            />

            {/* Confirmation Dialog for Adding a Session with Customizable Timeframe */}
            <Dialog
                open={sessionToAdd !== null}
                onOpenChange={(open) =>
                    !open && !isCreatingSession && setSessionToAdd(null)
                }
            >
                <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Plus className="size-5 text-primary" />
                            Configure Attendance Session
                        </DialogTitle>
                        <DialogDescription>
                            Choose a session date and optional check-in
                            timeframe. Attendees scanned after the cutoff on
                            that date will be marked as{' '}
                            <strong>Check-in, Late</strong>.
                        </DialogDescription>
                    </DialogHeader>

                    <fieldset
                        disabled={isCreatingSession}
                        className="space-y-4"
                    >
                        <div className="space-y-1.5">
                            <Label htmlFor="add-session-date">
                                Session date
                            </Label>
                            {selectedEvent?.schedule_mode === 'specific_days' ? (
                                <Select value={addSessionDate} onValueChange={setAddSessionDate}>
                                    <SelectTrigger id="add-session-date" className="h-auto! min-h-14 w-full [&_[data-slot=select-value]]:line-clamp-none" aria-invalid={Boolean(sessionErrors.session_date)}><SelectValue placeholder="Choose an event day" /></SelectTrigger>
                                    <SelectContent>
                                        {(selectedEvent.schedule_days ?? []).map((day) => <SelectItem key={day.date} value={day.date} className="py-2.5"><ScheduleDayLabel day={day} /></SelectItem>)}
                                    </SelectContent>
                                </Select>
                            ) : (
                            <Input
                                id="add-session-date"
                                type="date"
                                required
                                min={selectedEvent?.start_datetime.slice(0, 10)}
                                max={selectedEvent?.end_datetime.slice(0, 10)}
                                value={addSessionDate}
                                onChange={(event) =>
                                    setAddSessionDate(event.target.value)
                                }
                                aria-invalid={Boolean(
                                    sessionErrors.session_date,
                                )}
                                aria-describedby="add-session-date-help add-session-date-error"
                            />
                            )}
                            <p
                                id="add-session-date-help"
                                className="text-xs text-muted-foreground"
                            >
                                Choose a date within the event schedule. Add a
                                separate session for each day.
                            </p>
                            <InputError
                                id="add-session-date-error"
                                message={sessionErrors.session_date}
                            />
                        </div>
                        <div className="space-y-2 rounded-lg border bg-muted/40 p-3.5">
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
                        </div>

                        <div className="space-y-3 rounded-lg border p-3.5">
                            <div className="flex items-center justify-between">
                                <Label className="flex items-center gap-1.5 text-xs font-semibold">
                                    <Clock className="size-3.5 text-primary" />
                                    Check-in Timeframe Window
                                </Label>
                                {(addStartTime || addEndTime) && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 px-2 text-[11px] text-muted-foreground"
                                        onClick={() => {
                                            setAddStartTime('');
                                            setAddEndTime('');
                                        }}
                                    >
                                        Clear (Open-ended)
                                    </Button>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="add-session-start-time"
                                        className="text-xs text-muted-foreground"
                                    >
                                        Start Time (On-time opens)
                                    </Label>
                                    <Input
                                        id="add-session-start-time"
                                        type="time"
                                        value={addStartTime}
                                        onChange={(e) =>
                                            setAddStartTime(e.target.value)
                                        }
                                        className="h-9 text-sm"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="add-session-end-time"
                                        className="text-xs text-muted-foreground"
                                    >
                                        Cut-off / End Time (Late after)
                                    </Label>
                                    <Input
                                        id="add-session-end-time"
                                        type="time"
                                        value={addEndTime}
                                        onChange={(e) =>
                                            setAddEndTime(e.target.value)
                                        }
                                        className="h-9 text-sm"
                                    />
                                </div>
                            </div>

                            <p className="text-[11px] leading-relaxed text-muted-foreground">
                                {addEndTime
                                    ? `Students scanned on or before ${addEndTime} receive "Check-in". Scans after ${addEndTime} are marked "Check-in, Late".`
                                    : 'No cut-off time set — all scanned attendees in this session will be marked "Check-in".'}
                            </p>
                        </div>
                        <InputError
                            message={
                                sessionErrors.name ||
                                sessionErrors.start_time ||
                                sessionErrors.end_time
                            }
                        />
                    </fieldset>

                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setSessionToAdd(null)}
                            disabled={isCreatingSession}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={confirmCreateSession}
                            disabled={isCreatingSession}
                        >
                            {isCreatingSession ? (
                                <LoaderCircle className="size-4 animate-spin" />
                            ) : (
                                'Create Session'
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Dialog for Editing an Existing Session's Name & Timeframe */}
            <Dialog
                open={sessionToEdit !== null}
                onOpenChange={(open) =>
                    !open && !isUpdatingSession && setSessionToEdit(null)
                }
            >
                <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Pencil className="size-4 text-primary" />
                            Edit Session Timeframe
                        </DialogTitle>
                        <DialogDescription>
                            Update the session name, date, or check-in
                            timeframe. Existing check-ins for this session will
                            automatically recalculate their{' '}
                            <strong>Check-in</strong> vs{' '}
                            <strong>Check-in, Late</strong> status.
                        </DialogDescription>
                    </DialogHeader>

                    <fieldset
                        disabled={isUpdatingSession}
                        className="space-y-4"
                    >
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-session-date">
                                Session date
                            </Label>
                            {selectedEvent?.schedule_mode === 'specific_days' ? (
                                <Select value={editSessionDate} onValueChange={setEditSessionDate} disabled={sessionToEdit?.status === 'open' || (sessionToEdit?.attendances_count ?? 0) > 0}>
                                    <SelectTrigger id="edit-session-date" className="h-auto! min-h-14 w-full [&_[data-slot=select-value]]:line-clamp-none" aria-invalid={Boolean(sessionErrors.session_date)}><SelectValue placeholder="Choose an event day" /></SelectTrigger>
                                    <SelectContent>
                                        {(selectedEvent.schedule_days ?? []).map((day) => <SelectItem key={day.date} value={day.date} className="py-2.5"><ScheduleDayLabel day={day} /></SelectItem>)}
                                    </SelectContent>
                                </Select>
                            ) : (
                            <Input
                                id="edit-session-date"
                                type="date"
                                required
                                min={selectedEvent?.start_datetime.slice(0, 10)}
                                max={selectedEvent?.end_datetime.slice(0, 10)}
                                value={editSessionDate}
                                onChange={(event) =>
                                    setEditSessionDate(event.target.value)
                                }
                                disabled={
                                    sessionToEdit?.status === 'open' ||
                                    (sessionToEdit?.attendances_count ?? 0) > 0
                                }
                                aria-invalid={Boolean(
                                    sessionErrors.session_date,
                                )}
                                aria-describedby="edit-session-date-help edit-session-date-error"
                            />
                            )}
                            <p
                                id="edit-session-date-help"
                                className="text-xs text-muted-foreground"
                            >
                                Create another session for another day. A date
                                is locked while open or after check-ins.
                            </p>
                            <InputError
                                id="edit-session-date-error"
                                message={sessionErrors.session_date}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="edit-session-name"
                                className="text-xs font-medium"
                            >
                                Session Name
                            </Label>
                            <Input
                                id="edit-session-name"
                                value={editName}
                                maxLength={100}
                                onChange={(e) => setEditName(e.target.value)}
                                className="h-9 text-sm"
                            />
                        </div>

                        <div className="space-y-3 rounded-lg border p-3.5">
                            <div className="flex items-center justify-between">
                                <Label className="flex items-center gap-1.5 text-xs font-semibold">
                                    <Clock className="size-3.5 text-primary" />
                                    Check-in Timeframe Window
                                </Label>
                                {(editStartTime || editEndTime) && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 px-2 text-[11px] text-muted-foreground"
                                        onClick={() => {
                                            setEditStartTime('');
                                            setEditEndTime('');
                                        }}
                                    >
                                        Clear (Open-ended)
                                    </Button>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="edit-session-start-time"
                                        className="text-xs text-muted-foreground"
                                    >
                                        Start Time (On-time opens)
                                    </Label>
                                    <Input
                                        id="edit-session-start-time"
                                        type="time"
                                        value={editStartTime}
                                        onChange={(e) =>
                                            setEditStartTime(e.target.value)
                                        }
                                        className="h-9 text-sm"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="edit-session-end-time"
                                        className="text-xs text-muted-foreground"
                                    >
                                        Cut-off / End Time (Late after)
                                    </Label>
                                    <Input
                                        id="edit-session-end-time"
                                        type="time"
                                        value={editEndTime}
                                        onChange={(e) =>
                                            setEditEndTime(e.target.value)
                                        }
                                        className="h-9 text-sm"
                                    />
                                </div>
                            </div>

                            <p className="text-[11px] leading-relaxed text-muted-foreground">
                                {editEndTime
                                    ? `Students scanned on or before ${editEndTime} receive "Check-in". Scans after ${editEndTime} are marked "Check-in, Late".`
                                    : 'No cut-off time set — all scanned attendees in this session will be marked "Check-in".'}
                            </p>
                        </div>
                        <InputError
                            message={
                                sessionErrors.name ||
                                sessionErrors.start_time ||
                                sessionErrors.end_time
                            }
                        />
                    </fieldset>

                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setSessionToEdit(null)}
                            disabled={isUpdatingSession}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={confirmUpdateSession}
                            disabled={isUpdatingSession || !editName.trim()}
                        >
                            {isUpdatingSession ? (
                                <LoaderCircle className="size-4 animate-spin" />
                            ) : (
                                'Save Changes'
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
                <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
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

            {/* Confirmation Dialog for Opening a Session */}
            <Dialog
                open={sessionToOpen !== null}
                onOpenChange={(open) => {
                    if (!open && !isOpeningSession) {
                        setSessionToOpen(null);
                    }
                }}
            >
                <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            {openSession &&
                            openSession.id !== sessionToOpen?.id ? (
                                <AlertTriangle className="size-5 shrink-0 text-amber-500" />
                            ) : (
                                <QrCode className="size-5 shrink-0 text-primary" />
                            )}
                            <span>
                                {openSession &&
                                openSession.id !== sessionToOpen?.id
                                    ? `Switch Open Session to "${sessionToOpen?.name}"?`
                                    : `Open "${sessionToOpen?.name}" Session?`}
                            </span>
                        </DialogTitle>
                        <DialogDescription>
                            {openSession && openSession.id !== sessionToOpen?.id
                                ? 'Only one attendance session can be open for QR scanning at a time.'
                                : `Enable live QR code scanning and student check-ins for "${sessionToOpen?.name}".`}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3.5 py-1">
                        {openSession &&
                            openSession.id !== sessionToOpen?.id && (
                                <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 text-amber-800 dark:text-amber-200">
                                    <div className="flex items-center gap-2 text-sm font-semibold">
                                        <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                        <span>
                                            "{openSession.name}" is Currently
                                            Open
                                        </span>
                                    </div>
                                    <p className="text-xs leading-relaxed text-amber-800/90 dark:text-amber-200/90">
                                        Opening{' '}
                                        <strong className="font-semibold underline">
                                            {sessionToOpen?.name}
                                        </strong>{' '}
                                        will automatically{' '}
                                        <strong className="font-semibold">
                                            close "{openSession.name}"
                                        </strong>{' '}
                                        ({openSession.attendances_count ?? 0}{' '}
                                        recorded check-in
                                        {(openSession.attendances_count ??
                                            0) === 1
                                            ? ''
                                            : 's'}{' '}
                                        preserved) and switch active QR scanning
                                        and student QR tickets to{' '}
                                        <strong className="font-semibold">
                                            {sessionToOpen?.name}
                                        </strong>
                                        .
                                    </p>
                                </div>
                            )}

                        <div className="space-y-2 rounded-lg border bg-muted/40 p-3.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">
                                    Target Session
                                </span>
                                <span className="font-semibold text-foreground">
                                    {sessionToOpen?.name}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">
                                    On-Time Timeframe
                                </span>
                                <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                    <Clock className="size-3 text-primary" />
                                    {sessionToOpen?.schedule_label ??
                                        'Open-ended timeframe'}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">
                                    Existing Check-ins
                                </span>
                                <span className="font-medium text-foreground">
                                    {sessionToOpen?.attendances_count ?? 0}{' '}
                                    student
                                    {(sessionToOpen?.attendances_count ?? 0) ===
                                    1
                                        ? ''
                                        : 's'}
                                </span>
                            </div>
                        </div>

                        <p className="text-xs leading-relaxed text-muted-foreground">
                            Registered students will be notified that attendance
                            for{' '}
                            <strong className="text-foreground">
                                {sessionToOpen?.name}
                            </strong>{' '}
                            is open and can present their live QR code tickets.
                        </p>
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setSessionToOpen(null)}
                            disabled={isOpeningSession}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={confirmOpenSession}
                            disabled={isOpeningSession}
                            className="gap-1.5"
                        >
                            {isOpeningSession ? (
                                <LoaderCircle className="size-4 animate-spin" />
                            ) : (
                                <CheckCircle2 className="size-4" />
                            )}
                            <span>
                                {openSession &&
                                openSession.id !== sessionToOpen?.id
                                    ? `Close "${openSession.name}" & Open "${sessionToOpen?.name}"`
                                    : `Open "${sessionToOpen?.name}"`}
                            </span>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Confirmation Dialog for Closing a Session */}
            <Dialog
                open={sessionToClose !== null}
                onOpenChange={(open) => {
                    if (!open && !isClosingSession) {
                        setSessionToClose(null);
                    }
                }}
            >
                <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Lock className="size-5 shrink-0 text-amber-500" />
                            <span>Close "{sessionToClose?.name}" Session?</span>
                        </DialogTitle>
                        <DialogDescription>
                            Are you sure you want to close attendance scanning
                            for "{sessionToClose?.name}"?
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3.5 py-1">
                        <div className="space-y-2 rounded-lg border bg-muted/40 p-3.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">
                                    Session
                                </span>
                                <span className="font-semibold text-foreground">
                                    {sessionToClose?.name}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">
                                    Timeframe
                                </span>
                                <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                    <Clock className="size-3 text-primary" />
                                    {sessionToClose?.schedule_label ??
                                        'Open-ended timeframe'}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">
                                    Recorded Check-ins
                                </span>
                                <span className="font-semibold text-foreground">
                                    {sessionToClose?.attendances_count ?? 0}{' '}
                                    student
                                    {(sessionToClose?.attendances_count ??
                                        0) === 1
                                        ? ''
                                        : 's'}
                                </span>
                            </div>
                        </div>

                        <p className="text-xs leading-relaxed text-muted-foreground">
                            Closing this session will stop QR code scanning and
                            prevent students from generating QR tickets for{' '}
                            <strong className="text-foreground">
                                {sessionToClose?.name}
                            </strong>
                            . All existing check-in records remain safely saved,
                            and you can re-open the session later if needed.
                        </p>
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setSessionToClose(null)}
                            disabled={isClosingSession}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={confirmCloseSession}
                            disabled={isClosingSession}
                            className="gap-1.5"
                        >
                            {isClosingSession ? (
                                <LoaderCircle className="size-4 animate-spin" />
                            ) : (
                                <Lock className="size-4" />
                            )}
                            <span>Close "{sessionToClose?.name}"</span>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
