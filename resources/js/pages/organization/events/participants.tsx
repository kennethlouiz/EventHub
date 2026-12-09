import { Head, Link, router, usePage, usePoll } from '@inertiajs/react';
import {
    ArrowUpDown,
    Banknote,
    BarChart3,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Clock,
    Download,
    FileText,
    Filter,
    GraduationCap,
    Info,
    Layers,
    Printer,
    RotateCcw,
    Search,
    Sparkles,
    UserCheck,
    Users,
    X,
    XCircle,
} from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';

import {
    index as eventsIndex,
    show,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import {
    exportMethod as exportParticipants,
    showForEvent as eventParticipants,
    updatePayment,
} from '@/actions/App/Http/Controllers/Organization/ParticipantController';
import { show as showReceipt } from '@/actions/App/Http/Controllers/Organization/ReceiptController';
import { edit as editReceiptTemplate } from '@/actions/App/Http/Controllers/Organization/ReceiptTemplateController';
import { show as registrationResponses } from '@/actions/App/Http/Controllers/Organization/RegistrationResponseController';
import ExportRosterDialog, {
    DEFAULT_ROSTER_SORT_OPTIONS,
} from '@/components/organization/export-roster-dialog';
import type {
    ExportFormat,
    ExportRosterRecord,
    ExportRosterSubmitPayload,
    RosterSortOption,
} from '@/components/organization/export-roster-dialog';
import { DataTableShell } from '@/components/layout/data-table-shell';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useOfficerAccess } from '@/hooks/use-officer-access';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import { isEventCompleted } from '@/lib/event-registration';
import type {
    BreadcrumbItem,
    EventResource,
    ParticipantResource,
} from '@/types';

interface EventParticipantsProps {
    event: { data: EventResource };
    participants: { data: ParticipantResource[] };
}

type StatusFilter =
    | 'all'
    | 'registered'
    | 'attended'
    | 'late'
    | 'paid'
    | 'waived'
    | 'unpaid'
    | 'cancelled';

interface ClassGroup {
    name: string;
    total: number;
    attended: number;
    paid: number;
    waived: number;
    unpaid: number;
}

function formatDate(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

function formatDateTime(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Date(iso).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function formatActivity(iso: string | null | undefined): string {
    if (!iso) {
        return 'No activity recorded';
    }

    const elapsedMinutes = Math.max(
        0,
        Math.floor((Date.now() - new Date(iso).getTime()) / 60000),
    );

    if (elapsedMinutes < 1) {
        return 'Active just now';
    }

    if (elapsedMinutes < 60) {
        return `Active ${elapsedMinutes}m ago`;
    }

    if (elapsedMinutes < 1440) {
        return `Active ${Math.floor(elapsedMinutes / 60)}h ago`;
    }

    return `Active ${Math.floor(elapsedMinutes / 1440)}d ago`;
}

function getParticipantClass(p: ParticipantResource): string {
    const student = p.student;
    if (!student) return 'Unassigned';

    const course = student.course || student.department || '';
    const yr = student.year_level ? `${student.year_level}` : '';
    const sec = student.section ? `${student.section}` : '';

    if (course && yr) {
        return `${course} ${yr}${sec}`.trim();
    }
    if (course) {
        return course;
    }
    if (yr || sec) {
        return `Year ${yr}${sec}`.trim();
    }
    return 'Unassigned';
}

/**
 * Browse event registrations and record authorized payment/status changes.
 *
 * Server participant payloads carry fee/waiver/receipt state. Payment confirmation
 * creates historical receipt data upstream; filtering/export requests must retain
 * the selected event and their own server filter parameters.
 */
export default function EventParticipants({
    event: eventProp,
    participants,
}: EventParticipantsProps) {
    const { auth } = usePage().props;
    const { can } = useOfficerAccess();
    const event = eventProp.data;
    const concluded = isEventCompleted(event);
    usePoll(
        4000,
        { only: ['participants'] },
        { autoStart: !concluded, keepAlive: true },
    );
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
    const [selectedCourse, setSelectedCourse] = useState<string>('all');
    const [selectedYear, setSelectedYear] = useState<string>('all');
    const [selectedSection, setSelectedSection] = useState<string>('all');
    const [selectedClass, setSelectedClass] = useState<string>('all');
    const [sortBy, setSortBy] = useState<RosterSortOption>('class');
    const [showClassSummary, setShowClassSummary] = useState(true);
    const [expandedIds, setExpandedIds] = useState<number[]>([]);
    const [exportDialogOpen, setExportDialogOpen] = useState(false);
    const [exportInitialFormat, setExportInitialFormat] =
        useState<ExportFormat>('csv');

    // Payment Dialog State
    const [paymentModalParticipant, setPaymentModalParticipant] =
        useState<ParticipantResource | null>(null);
    const [paymentStatusChoice, setPaymentStatusChoice] = useState<
        'paid' | 'waived' | 'unpaid'
    >('paid');
    const [paymentRemarksInput, setPaymentRemarksInput] = useState('');
    const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: show.url(event.id) },
        { title: 'Participants', href: eventParticipants.url(event.id) },
    ];

    const allParticipants = participants.data;
    const hasEventFee = event.fee != null && Number(event.fee) > 0;
    const feeAmount = hasEventFee ? Number(event.fee) : 0;

    // Summary Calculations
    const totalCount = allParticipants.length;
    const attendedCount = allParticipants.filter((p) => p.has_attended).length;
    const lateCount = allParticipants.filter(
        (p) => p.has_attended && p.attendance?.status === 'late',
    ).length;
    const registeredCount = allParticipants.filter(
        (p) => p.status === 'registered' || !p.status,
    ).length;
    const cancelledCount = allParticipants.filter(
        (p) => p.status === 'cancelled',
    ).length;

    const paidCount = allParticipants.filter(
        (p) =>
            p.is_fee_paid && !p.is_fee_waived && p.payment_status !== 'waived',
    ).length;
    const waivedCount = allParticipants.filter(
        (p) => p.is_fee_waived || p.payment_status === 'waived',
    ).length;
    const unpaidCount = allParticipants.filter(
        (p) =>
            !p.is_fee_paid &&
            !p.is_fee_waived &&
            p.payment_status !== 'waived' &&
            p.status !== 'cancelled',
    ).length;

    // Revenue calculations: Waived does not count as unpaid debt or collected cash
    const totalRevenue = paidCount * feeAmount;

    // Class Groups Breakdown
    const classGroups = useMemo<ClassGroup[]>(() => {
        const map = new Map<string, ClassGroup>();

        allParticipants.forEach((p) => {
            const className = getParticipantClass(p);
            if (!map.has(className)) {
                map.set(className, {
                    name: className,
                    total: 0,
                    attended: 0,
                    paid: 0,
                    waived: 0,
                    unpaid: 0,
                });
            }

            const item = map.get(className)!;
            item.total += 1;
            if (p.has_attended) item.attended += 1;

            if (p.is_fee_waived || p.payment_status === 'waived') {
                item.waived += 1;
            } else if (p.is_fee_paid) {
                item.paid += 1;
            } else if (p.status !== 'cancelled') {
                item.unpaid += 1;
            }
        });

        return Array.from(map.values()).sort((a, b) => b.total - a.total);
    }, [allParticipants]);

    // Unique Departments
    const departments = useMemo(() => {
        const set = new Set<string>();
        allParticipants.forEach((p) => {
            if (p.student?.department) {
                set.add(p.student.department);
            }
        });
        return Array.from(set).sort();
    }, [allParticipants]);

    // Unique Courses (cascading from Department)
    const courses = useMemo(() => {
        const set = new Set<string>();
        allParticipants.forEach((p) => {
            if (
                selectedDepartment !== 'all' &&
                p.student?.department !== selectedDepartment
            ) {
                return;
            }
            const courseLabel = p.student?.course_code || p.student?.course;
            if (courseLabel) {
                set.add(courseLabel);
            }
        });
        return Array.from(set).sort();
    }, [allParticipants, selectedDepartment]);

    // Unique Year Levels (cascading from Department + Course)
    const yearLevels = useMemo(() => {
        const set = new Set<string>();
        allParticipants.forEach((p) => {
            if (
                selectedDepartment !== 'all' &&
                p.student?.department !== selectedDepartment
            ) {
                return;
            }
            const courseLabel = p.student?.course_code || p.student?.course;
            if (
                selectedCourse !== 'all' &&
                courseLabel !== selectedCourse &&
                p.student?.course !== selectedCourse
            ) {
                return;
            }
            if (p.student?.year_level) {
                set.add(p.student.year_level);
            }
        });
        return Array.from(set).sort();
    }, [allParticipants, selectedDepartment, selectedCourse]);

    // Unique Sections (cascading from Department + Course + Year Level)
    const sections = useMemo(() => {
        const set = new Set<string>();
        allParticipants.forEach((p) => {
            if (
                selectedDepartment !== 'all' &&
                p.student?.department !== selectedDepartment
            ) {
                return;
            }
            const courseLabel = p.student?.course_code || p.student?.course;
            if (
                selectedCourse !== 'all' &&
                courseLabel !== selectedCourse &&
                p.student?.course !== selectedCourse
            ) {
                return;
            }
            if (
                selectedYear !== 'all' &&
                p.student?.year_level !== selectedYear
            ) {
                return;
            }
            if (p.student?.section) {
                set.add(p.student.section);
            }
        });
        return Array.from(set).sort();
    }, [allParticipants, selectedDepartment, selectedCourse, selectedYear]);

    // Unique Classes for Filter Dropdown
    const classList = useMemo(() => {
        return classGroups.map((cg) => cg.name);
    }, [classGroups]);

    // Filtering & Sorting logic
    const filtered = useMemo(() => {
        const query = search.trim().toLowerCase();

        const matching = allParticipants.filter((participant) => {
            // Status Tab Filter
            if (statusFilter === 'registered') {
                if (participant.status === 'cancelled') return false;
            } else if (statusFilter === 'attended') {
                if (!participant.has_attended) return false;
            } else if (statusFilter === 'late') {
                if (
                    !participant.has_attended ||
                    participant.attendance?.status !== 'late'
                ) {
                    return false;
                }
            } else if (statusFilter === 'paid') {
                if (
                    !participant.is_fee_paid ||
                    participant.is_fee_waived ||
                    participant.payment_status === 'waived'
                )
                    return false;
            } else if (statusFilter === 'waived') {
                if (
                    !participant.is_fee_waived &&
                    participant.payment_status !== 'waived'
                )
                    return false;
            } else if (statusFilter === 'unpaid') {
                if (
                    participant.is_fee_paid ||
                    participant.is_fee_waived ||
                    participant.payment_status === 'waived' ||
                    participant.status === 'cancelled'
                )
                    return false;
            } else if (statusFilter === 'cancelled') {
                if (participant.status !== 'cancelled') return false;
            }

            // Department Dropdown Filter
            if (selectedDepartment !== 'all') {
                if (participant.student?.department !== selectedDepartment) {
                    return false;
                }
            }

            // Course Dropdown Filter
            if (selectedCourse !== 'all') {
                const courseLabel =
                    participant.student?.course_code ||
                    participant.student?.course;
                if (
                    courseLabel !== selectedCourse &&
                    participant.student?.course !== selectedCourse
                ) {
                    return false;
                }
            }

            // Year Level Dropdown Filter
            if (selectedYear !== 'all') {
                if (participant.student?.year_level !== selectedYear) {
                    return false;
                }
            }

            // Section Dropdown Filter
            if (selectedSection !== 'all') {
                if (participant.student?.section !== selectedSection) {
                    return false;
                }
            }

            // Class Dropdown Filter
            if (selectedClass !== 'all') {
                if (getParticipantClass(participant) !== selectedClass) {
                    return false;
                }
            }

            // Search Query Filter
            if (query) {
                const name = (participant.student?.name ?? '').toLowerCase();
                const studentNumber = (
                    participant.student?.student_number ?? ''
                ).toLowerCase();
                const email = (participant.student?.email ?? '').toLowerCase();
                const dept = (
                    participant.student?.department ?? ''
                ).toLowerCase();
                const course = (
                    participant.student?.course ?? ''
                ).toLowerCase();
                const courseCode = (
                    participant.student?.course_code ?? ''
                ).toLowerCase();
                const yearLevel = (
                    participant.student?.year_level ?? ''
                ).toLowerCase();
                const section = (
                    participant.student?.section ?? ''
                ).toLowerCase();
                const remarks = (
                    participant.payment_remarks ?? ''
                ).toLowerCase();
                const className =
                    getParticipantClass(participant).toLowerCase();
                const attendanceLabel = (
                    participant.attendance?.status_label ?? ''
                ).toLowerCase();

                if (
                    !name.includes(query) &&
                    !studentNumber.includes(query) &&
                    !email.includes(query) &&
                    !dept.includes(query) &&
                    !course.includes(query) &&
                    !courseCode.includes(query) &&
                    !yearLevel.includes(query) &&
                    !section.includes(query) &&
                    !remarks.includes(query) &&
                    !className.includes(query) &&
                    !attendanceLabel.includes(query)
                ) {
                    return false;
                }
            }

            return true;
        });

        const sorted = [...matching];
        switch (sortBy) {
            case 'name_asc':
                return sorted.sort((a, b) =>
                    (a.student?.name ?? '').localeCompare(
                        b.student?.name ?? '',
                    ),
                );
            case 'name_desc':
                return sorted.sort((a, b) =>
                    (b.student?.name ?? '').localeCompare(
                        a.student?.name ?? '',
                    ),
                );
            case 'time_asc':
                return sorted.sort((a, b) =>
                    (
                        a.attendance?.checked_in_at ??
                        a.registered_at ??
                        ''
                    ).localeCompare(
                        b.attendance?.checked_in_at ?? b.registered_at ?? '',
                    ),
                );
            case 'time_desc':
                return sorted.sort((a, b) =>
                    (
                        b.attendance?.checked_in_at ??
                        b.registered_at ??
                        ''
                    ).localeCompare(
                        a.attendance?.checked_in_at ?? a.registered_at ?? '',
                    ),
                );
            case 'status':
                return sorted.sort((a, b) => {
                    const rank = (p: ParticipantResource) => {
                        if (!p.has_attended) {
                            return p.status === 'cancelled' ? 3 : 2;
                        }
                        return p.attendance?.status === 'late' ? 1 : 0;
                    };
                    const diff = rank(a) - rank(b);
                    if (diff !== 0) {
                        return diff;
                    }
                    return (a.student?.name ?? '').localeCompare(
                        b.student?.name ?? '',
                    );
                });
            case 'class':
            default:
                return sorted.sort((a, b) => {
                    const dept = (a.student?.department ?? '').localeCompare(
                        b.student?.department ?? '',
                    );
                    if (dept !== 0) return dept;
                    const yr = (a.student?.year_level ?? '').localeCompare(
                        b.student?.year_level ?? '',
                    );
                    if (yr !== 0) return yr;
                    const sec = (a.student?.section ?? '').localeCompare(
                        b.student?.section ?? '',
                    );
                    if (sec !== 0) return sec;
                    return (a.student?.name ?? '').localeCompare(
                        b.student?.name ?? '',
                    );
                });
        }
    }, [
        allParticipants,
        search,
        statusFilter,
        selectedDepartment,
        selectedCourse,
        selectedYear,
        selectedSection,
        selectedClass,
        sortBy,
    ]);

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

    const hasActiveFilters =
        selectedDepartment !== 'all' ||
        selectedCourse !== 'all' ||
        selectedYear !== 'all' ||
        selectedSection !== 'all' ||
        selectedClass !== 'all' ||
        statusFilter !== 'all' ||
        search.trim() !== '';

    const resetFilters = () => {
        setSelectedDepartment('all');
        setSelectedCourse('all');
        setSelectedYear('all');
        setSelectedSection('all');
        setSelectedClass('all');
        setStatusFilter('all');
        setSearch('');
    };

    const hasAnyAnswers = allParticipants.some(
        (participant) => (participant.answers?.length ?? 0) > 0,
    );
    const columnCount = (hasEventFee ? 7 : 6) + (hasAnyAnswers ? 1 : 0);

    // Payment workflow: stage changes, confirm, then refresh authoritative receipt/status data.
    const openPaymentModal = (participant: ParticipantResource) => {
        setPaymentModalParticipant(participant);
        if (
            participant.is_fee_waived ||
            participant.payment_status === 'waived'
        ) {
            setPaymentStatusChoice('waived');
        } else if (participant.is_fee_paid) {
            setPaymentStatusChoice('paid');
        } else {
            setPaymentStatusChoice('paid');
        }
        setPaymentRemarksInput(participant.payment_remarks ?? '');
    };

    const handleSavePayment = () => {
        if (!paymentModalParticipant) return;

        setIsSubmittingPayment(true);
        router.patch(
            updatePayment.url({
                event: event.id,
                registration: paymentModalParticipant.id,
            }),
            {
                payment_status: paymentStatusChoice,
                payment_remarks: paymentRemarksInput.trim() || null,
            },
            {
                preserveScroll: true,
                onFinish: () => {
                    setIsSubmittingPayment(false);
                    setPaymentModalParticipant(null);
                },
            },
        );
    };

    const toggleExpanded = (participantId: number) => {
        setExpandedIds((current) =>
            current.includes(participantId)
                ? current.filter((id) => id !== participantId)
                : [...current, participantId],
        );
    };

    // Export workflow has server filter parameters independent of the visible table slice.
    const openExportDialog = (format: ExportFormat) => {
        setExportInitialFormat(format);
        setExportDialogOpen(true);
    };

    const handleExportSubmit = (payload: ExportRosterSubmitPayload) => {
        const query: Record<string, string> = {
            format: payload.format,
            include_signature: payload.includeSignature ? '1' : '0',
            sort: payload.sort || sortBy,
        };

        if (payload.contextFilter && payload.contextFilter !== 'all') {
            query.status = payload.contextFilter;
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
        if (selectedClass !== 'all') {
            query.class = selectedClass;
        }
        if (search.trim()) {
            query.search = search.trim();
        }

        const url = exportParticipants.url(event.id, { query });
        window.location.assign(url);
    };

    const exportableRecords = useMemo<ExportRosterRecord[]>(() => {
        return allParticipants.map((p) => {
            const isWaived = Boolean(
                p.is_fee_waived || p.payment_status === 'waived',
            );
            const isPaid = Boolean(p.is_fee_paid && !isWaived);
            const statuses = new Set<string>(['all']);

            if (p.status !== 'cancelled') {
                statuses.add('registered');
            }
            if (p.has_attended) {
                statuses.add('attended');
                if (p.attendance?.status === 'late') {
                    statuses.add('late');
                }
            }
            if (isPaid) {
                statuses.add('paid');
            }
            if (isWaived) {
                statuses.add('waived');
            }
            if (!isPaid && !isWaived && p.status !== 'cancelled') {
                statuses.add('unpaid');
            }
            if (p.status === 'cancelled') {
                statuses.add('cancelled');
            }

            const courseCode =
                p.student?.course_code || p.student?.course || '';
            const courseName =
                p.student?.course_name || p.student?.course || '';

            return {
                department: p.student?.department ?? '',
                courseCode,
                courseLabel:
                    courseCode && courseName && courseCode !== courseName
                        ? `${courseCode} — ${courseName}`
                        : courseCode || courseName,
                yearLevel: p.student?.year_level ?? '',
                section: p.student?.section ?? '',
                matchesContext: (contextValue: string) =>
                    statuses.has(contextValue),
            };
        });
    }, [allParticipants]);

    const statusOptionsForExport = useMemo(() => {
        const opts: Array<{ value: string; label: string }> = [
            { value: 'all', label: `All Participants (${totalCount})` },
            {
                value: 'registered',
                label: `Registered Only (${registeredCount})`,
            },
            { value: 'attended', label: `Checked In (${attendedCount})` },
            { value: 'late', label: `Check-in, Late (${lateCount})` },
        ];
        if (hasEventFee) {
            opts.push(
                { value: 'paid', label: `Paid (${paidCount})` },
                { value: 'waived', label: `Waived / Exempt (${waivedCount})` },
                { value: 'unpaid', label: `Unpaid (${unpaidCount})` },
            );
        }
        if (cancelledCount > 0) {
            opts.push({
                value: 'cancelled',
                label: `Cancelled (${cancelledCount})`,
            });
        }
        return opts;
    }, [
        totalCount,
        registeredCount,
        attendedCount,
        lateCount,
        hasEventFee,
        paidCount,
        waivedCount,
        unpaidCount,
        cancelledCount,
    ]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.title} · Participants`} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    {/* Header & Action Toolbar */}
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h3 className="text-xl font-bold tracking-tight">
                                Event Participants
                            </h3>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Manage attendee registrations, verify
                                attendance, and monitor fee exemptions and class
                                totals.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {hasEventFee &&
                                auth.user.role === 'organization' &&
                                can('receipt_templates') && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        asChild
                                        className="h-8 gap-1.5 text-xs"
                                    >
                                        <Link
                                            href={editReceiptTemplate.url(
                                                event.id,
                                            )}
                                        >
                                            <FileText className="size-3.5" />
                                            Receipt template
                                        </Link>
                                    </Button>
                                )}
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    setShowClassSummary(!showClassSummary)
                                }
                                className="h-8 cursor-pointer gap-1.5 text-xs"
                            >
                                <Layers className="size-3.5" />
                                {showClassSummary
                                    ? 'Hide Class Tally'
                                    : 'Show Class Tally'}
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => window.print()}
                                className="h-8 cursor-pointer gap-1.5 text-xs"
                            >
                                <Printer className="size-3.5" />
                                Print
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openExportDialog('csv')}
                                className="h-8 cursor-pointer gap-1.5 text-xs"
                            >
                                <Download className="size-3.5" />
                                Export CSV
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openExportDialog('pdf')}
                                className="h-8 cursor-pointer gap-1.5 text-xs"
                            >
                                <FileText className="size-3.5 text-rose-500" />
                                Export PDF
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                asChild
                                className="h-8 cursor-pointer gap-1.5 text-xs"
                            >
                                <Link
                                    href={registrationResponses.url(event.id)}
                                >
                                    <BarChart3 className="size-3.5" />
                                    Responses
                                </Link>
                            </Button>
                        </div>
                    </div>

                    {/* Summary Metric Cards (Top KPIs) */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {/* 1. Total Registered */}
                        <Card className="border-border/70 p-4 shadow-xs">
                            <CardContent className="flex items-center justify-between p-0">
                                <div className="space-y-1">
                                    <p className="text-xs font-medium text-muted-foreground">
                                        Total Registered
                                    </p>
                                    <div className="flex items-baseline gap-1.5">
                                        <span className="text-2xl font-bold tracking-tight">
                                            {totalCount}
                                        </span>
                                        {event.max_participants && (
                                            <span className="text-xs text-muted-foreground">
                                                / {event.max_participants} max
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-muted-foreground">
                                        Across {classGroups.length} class
                                        sections
                                    </p>
                                </div>
                                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <Users className="size-5" />
                                </div>
                            </CardContent>
                        </Card>

                        {/* 2. Check-in Attendance */}
                        <Card className="border-border/70 p-4 shadow-xs">
                            <CardContent className="flex items-center justify-between p-0">
                                <div className="space-y-1">
                                    <p className="text-xs font-medium text-muted-foreground">
                                        Checked In
                                    </p>
                                    <div className="flex items-baseline gap-1.5">
                                        <span className="text-2xl font-bold tracking-tight text-emerald-500">
                                            {attendedCount}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            (
                                            {totalCount > 0
                                                ? Math.round(
                                                      (attendedCount /
                                                          totalCount) *
                                                          100,
                                                  )
                                                : 0}
                                            %)
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-muted-foreground">
                                        {totalCount - attendedCount} pending
                                        check-in
                                    </p>
                                </div>
                                <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500">
                                    <UserCheck className="size-5" />
                                </div>
                            </CardContent>
                        </Card>

                        {/* 3. Payment Status & Fee Exemption Breakdown */}
                        {hasEventFee ? (
                            <Card className="border-border/70 p-4 shadow-xs">
                                <CardContent className="flex items-center justify-between p-0">
                                    <div className="space-y-1">
                                        <p className="text-xs font-medium text-muted-foreground">
                                            Fees Collected
                                        </p>
                                        <div className="flex items-baseline gap-1.5">
                                            <span className="text-2xl font-bold tracking-tight text-green-600 dark:text-green-400">
                                                ₱{totalRevenue.toLocaleString()}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-muted-foreground">
                                            {paidCount} paid ·{' '}
                                            {waivedCount > 0 && (
                                                <span className="font-semibold text-indigo-400">
                                                    {waivedCount} waived ·{' '}
                                                </span>
                                            )}
                                            {unpaidCount} unpaid
                                        </p>
                                    </div>
                                    <div className="flex size-10 items-center justify-center rounded-xl bg-green-500/10 text-green-600 dark:text-green-400">
                                        <Banknote className="size-5" />
                                    </div>
                                </CardContent>
                            </Card>
                        ) : (
                            <Card className="border-border/70 p-4 shadow-xs">
                                <CardContent className="flex items-center justify-between p-0">
                                    <div className="space-y-1">
                                        <p className="text-xs font-medium text-muted-foreground">
                                            Active Registrations
                                        </p>
                                        <div className="flex items-baseline gap-1.5">
                                            <span className="text-2xl font-bold tracking-tight">
                                                {registeredCount}
                                            </span>
                                            {cancelledCount > 0 && (
                                                <span className="text-xs text-destructive">
                                                    ({cancelledCount} cancelled)
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-muted-foreground">
                                            Free event · No fee required
                                        </p>
                                    </div>
                                    <div className="flex size-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                                        <CheckCircle2 className="size-5" />
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* 4. Total Classes Represented */}
                        <Card className="border-border/70 p-4 shadow-xs">
                            <CardContent className="flex items-center justify-between p-0">
                                <div className="space-y-1">
                                    <p className="text-xs font-medium text-muted-foreground">
                                        Class Sections
                                    </p>
                                    <div className="flex items-baseline gap-1.5">
                                        <span className="text-2xl font-bold tracking-tight">
                                            {classGroups.length}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            classes
                                        </span>
                                    </div>
                                    <p className="max-w-[140px] truncate text-[11px] text-muted-foreground">
                                        Top: {classGroups[0]?.name ?? 'None'} (
                                        {classGroups[0]?.total ?? 0})
                                    </p>
                                </div>
                                <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
                                    <GraduationCap className="size-5" />
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Class Sections Tally & Breakdown Panel */}
                    {showClassSummary && classGroups.length > 0 && (
                        <div className="space-y-3 rounded-xl border border-border/70 bg-card p-4 shadow-xs">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <GraduationCap className="size-4 text-primary" />
                                    <h4 className="text-xs font-bold tracking-wider text-foreground uppercase">
                                        Total per Class / Section
                                    </h4>
                                    <span className="text-[11px] text-muted-foreground">
                                        (Click a class to filter the participant
                                        list)
                                    </span>
                                </div>
                                {selectedClass !== 'all' && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setSelectedClass('all')}
                                        className="h-6 cursor-pointer px-2 text-[11px] text-muted-foreground hover:text-foreground"
                                    >
                                        <X className="mr-1 size-3" /> Clear
                                        Class Filter ({selectedClass})
                                    </Button>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                                {classGroups.map((cg) => {
                                    const isSelected =
                                        selectedClass === cg.name;
                                    const attendRate =
                                        cg.total > 0
                                            ? Math.round(
                                                  (cg.attended / cg.total) *
                                                      100,
                                              )
                                            : 0;

                                    return (
                                        <button
                                            key={cg.name}
                                            type="button"
                                            onClick={() =>
                                                setSelectedClass(
                                                    isSelected
                                                        ? 'all'
                                                        : cg.name,
                                                )
                                            }
                                            className={`flex cursor-pointer flex-col items-start rounded-lg border p-2.5 text-left transition-all ${
                                                isSelected
                                                    ? 'border-primary bg-primary/10 shadow-xs ring-1 ring-primary/40'
                                                    : 'border-border/60 bg-muted/30 hover:border-border hover:bg-muted/50'
                                            }`}
                                        >
                                            <div className="flex w-full items-center justify-between gap-1">
                                                <span
                                                    className="truncate text-xs font-bold text-foreground"
                                                    title={cg.name}
                                                >
                                                    {cg.name}
                                                </span>
                                                <Badge
                                                    variant={
                                                        isSelected
                                                            ? 'default'
                                                            : 'secondary'
                                                    }
                                                    className="h-4.5 shrink-0 px-1.5 text-[10px] font-bold"
                                                >
                                                    {cg.total}
                                                </Badge>
                                            </div>

                                            <div className="mt-1.5 flex w-full items-center justify-between text-[10px] text-muted-foreground">
                                                <span className="font-medium text-emerald-500">
                                                    ✓ {cg.attended} (
                                                    {attendRate}%)
                                                </span>
                                                {hasEventFee && (
                                                    <span>
                                                        {cg.paid > 0 && (
                                                            <span className="font-bold text-green-500">
                                                                {cg.paid}P{' '}
                                                            </span>
                                                        )}
                                                        {cg.waived > 0 && (
                                                            <span className="font-bold text-indigo-400">
                                                                {cg.waived}
                                                                W{' '}
                                                            </span>
                                                        )}
                                                        {cg.unpaid > 0 && (
                                                            <span className="text-amber-500">
                                                                {cg.unpaid}U
                                                            </span>
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Filter Tabs & Search Controls */}
                    <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-3 shadow-xs">
                        {/* Status Filter Tabs */}
                        <div className="flex flex-wrap items-center gap-1.5 border-b border-border/60 pb-2.5">
                            <button
                                type="button"
                                onClick={() => setStatusFilter('all')}
                                className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                    statusFilter === 'all'
                                        ? 'bg-primary text-primary-foreground shadow-xs'
                                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                                }`}
                            >
                                All
                                <span className="py-0.2 rounded-full bg-background/20 px-1.5 text-[10px]">
                                    {totalCount}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setStatusFilter('registered')}
                                className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                    statusFilter === 'registered'
                                        ? 'bg-primary text-primary-foreground shadow-xs'
                                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                                }`}
                            >
                                Registered
                                <span className="py-0.2 rounded-full bg-background/20 px-1.5 text-[10px]">
                                    {registeredCount}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setStatusFilter('attended')}
                                className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                    statusFilter === 'attended'
                                        ? 'bg-emerald-600 text-white shadow-xs'
                                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                                }`}
                            >
                                Check-in
                                <span className="py-0.2 rounded-full bg-background/20 px-1.5 text-[10px]">
                                    {attendedCount}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setStatusFilter('late')}
                                className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                    statusFilter === 'late'
                                        ? 'bg-amber-600 text-white shadow-xs'
                                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                                }`}
                            >
                                Check-in, Late
                                <span className="py-0.2 rounded-full bg-background/20 px-1.5 text-[10px]">
                                    {lateCount}
                                </span>
                            </button>

                            {hasEventFee && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => setStatusFilter('paid')}
                                        className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                            statusFilter === 'paid'
                                                ? 'bg-green-600 text-white shadow-xs'
                                                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                                        }`}
                                    >
                                        Paid
                                        <span className="py-0.2 rounded-full bg-background/20 px-1.5 text-[10px]">
                                            {paidCount}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setStatusFilter('waived')
                                        }
                                        className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                            statusFilter === 'waived'
                                                ? 'bg-indigo-600 text-white shadow-xs'
                                                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                                        }`}
                                    >
                                        Waived / Exempt
                                        <span className="py-0.2 rounded-full bg-background/20 px-1.5 text-[10px]">
                                            {waivedCount}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setStatusFilter('unpaid')
                                        }
                                        className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                            statusFilter === 'unpaid'
                                                ? 'bg-amber-600 text-white shadow-xs'
                                                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                                        }`}
                                    >
                                        Unpaid
                                        <span className="py-0.2 rounded-full bg-background/20 px-1.5 text-[10px]">
                                            {unpaidCount}
                                        </span>
                                    </button>
                                </>
                            )}

                            {cancelledCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setStatusFilter('cancelled')}
                                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                        statusFilter === 'cancelled'
                                            ? 'bg-destructive text-white shadow-xs'
                                            : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                                    }`}
                                >
                                    Cancelled
                                    <span className="py-0.2 rounded-full bg-background/20 px-1.5 text-[10px]">
                                        {cancelledCount}
                                    </span>
                                </button>
                            )}
                        </div>

                        {/* Search & Customizable Filters Row */}
                        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                            <div className="relative flex-1 lg:max-w-sm">
                                <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search by name, student ID, email, course, remarks..."
                                    className="h-9 pl-8 text-xs"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        className="absolute top-2.5 right-2.5 cursor-pointer text-muted-foreground hover:text-foreground"
                                    >
                                        <X className="size-4" />
                                    </button>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <div className="flex items-center gap-1.5">
                                    <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                                        <Filter className="size-3.5" /> Dept:
                                    </span>
                                    <select
                                        value={selectedDepartment}
                                        onChange={(e) => {
                                            setSelectedDepartment(
                                                e.target.value,
                                            );
                                            setSelectedCourse('all');
                                            setSelectedYear('all');
                                            setSelectedSection('all');
                                        }}
                                        className="h-9 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-xs focus:border-primary focus:outline-hidden"
                                    >
                                        <option value="all">
                                            All Depts ({totalCount})
                                        </option>
                                        {departments.map((dept) => {
                                            const count =
                                                allParticipants.filter(
                                                    (p) =>
                                                        p.student
                                                            ?.department ===
                                                        dept,
                                                ).length;
                                            return (
                                                <option key={dept} value={dept}>
                                                    {dept} ({count})
                                                </option>
                                            );
                                        })}
                                    </select>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <span className="shrink-0 text-xs text-muted-foreground">
                                        Course:
                                    </span>
                                    <select
                                        value={selectedCourse}
                                        onChange={(e) => {
                                            setSelectedCourse(e.target.value);
                                            setSelectedYear('all');
                                            setSelectedSection('all');
                                        }}
                                        className="h-9 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-xs focus:border-primary focus:outline-hidden"
                                    >
                                        <option value="all">All Courses</option>
                                        {courses.map((course) => (
                                            <option key={course} value={course}>
                                                {course}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <span className="shrink-0 text-xs text-muted-foreground">
                                        Year:
                                    </span>
                                    <select
                                        value={selectedYear}
                                        onChange={(e) => {
                                            setSelectedYear(e.target.value);
                                            setSelectedSection('all');
                                        }}
                                        className="h-9 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-xs focus:border-primary focus:outline-hidden"
                                    >
                                        <option value="all">All Years</option>
                                        {yearLevels.map((yr) => (
                                            <option key={yr} value={yr}>
                                                {yr}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <span className="shrink-0 text-xs text-muted-foreground">
                                        Section:
                                    </span>
                                    <select
                                        value={selectedSection}
                                        onChange={(e) =>
                                            setSelectedSection(e.target.value)
                                        }
                                        className="h-9 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-xs focus:border-primary focus:outline-hidden"
                                    >
                                        <option value="all">
                                            All Sections
                                        </option>
                                        {sections.map((sec) => (
                                            <option key={sec} value={sec}>
                                                Section {sec}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {classList.length > 1 && (
                                    <div className="flex items-center gap-1.5">
                                        <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                                            <GraduationCap className="size-3.5" />{' '}
                                            Class:
                                        </span>
                                        <select
                                            value={selectedClass}
                                            onChange={(e) =>
                                                setSelectedClass(e.target.value)
                                            }
                                            className="h-9 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-xs focus:border-primary focus:outline-hidden"
                                        >
                                            <option value="all">
                                                All Classes ({totalCount})
                                            </option>
                                            {classList.map((cls) => {
                                                const count =
                                                    allParticipants.filter(
                                                        (p) =>
                                                            getParticipantClass(
                                                                p,
                                                            ) === cls,
                                                    ).length;
                                                return (
                                                    <option
                                                        key={cls}
                                                        value={cls}
                                                    >
                                                        {cls} ({count})
                                                    </option>
                                                );
                                            })}
                                        </select>
                                    </div>
                                )}

                                <div className="flex items-center gap-1.5">
                                    <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                                        <ArrowUpDown className="size-3.5" />{' '}
                                        Sort:
                                    </span>
                                    <select
                                        value={sortBy}
                                        onChange={(e) =>
                                            setSortBy(
                                                e.target
                                                    .value as RosterSortOption,
                                            )
                                        }
                                        className="h-9 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-xs focus:border-primary focus:outline-hidden"
                                    >
                                        {DEFAULT_ROSTER_SORT_OPTIONS.map(
                                            (opt) => (
                                                <option
                                                    key={opt.value}
                                                    value={opt.value}
                                                >
                                                    {opt.label}
                                                </option>
                                            ),
                                        )}
                                    </select>
                                </div>

                                {hasActiveFilters && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={resetFilters}
                                        className="h-9 cursor-pointer px-2.5 text-xs text-muted-foreground hover:text-foreground"
                                    >
                                        <RotateCcw className="mr-1 size-3.5" />
                                        Reset
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Participants Table */}
                    <div className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs">
                        <DataTableShell>
                            <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/40 hover:bg-muted/40">
                                    <TableHead className="py-3 font-bold text-foreground/80">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                toggleSortColumn('name')
                                            }
                                            className="inline-flex cursor-pointer items-center gap-1 font-bold hover:text-foreground"
                                        >
                                            <span>Student</span>
                                            <ArrowUpDown className="size-3 text-muted-foreground" />
                                        </button>
                                    </TableHead>
                                    <TableHead className="py-3 font-bold text-foreground/80">
                                        ID Number
                                    </TableHead>
                                    <TableHead className="py-3 font-bold text-foreground/80">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                toggleSortColumn('class')
                                            }
                                            className="inline-flex cursor-pointer items-center gap-1 font-bold hover:text-foreground"
                                        >
                                            <span>Class / Section</span>
                                            <ArrowUpDown className="size-3 text-muted-foreground" />
                                        </button>
                                    </TableHead>
                                    <TableHead className="py-3 font-bold text-foreground/80">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                toggleSortColumn('time')
                                            }
                                            className="inline-flex cursor-pointer items-center gap-1 font-bold hover:text-foreground"
                                        >
                                            <span>Reg. Date</span>
                                            <ArrowUpDown className="size-3 text-muted-foreground" />
                                        </button>
                                    </TableHead>
                                    <TableHead className="py-3 font-bold text-foreground/80">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                toggleSortColumn('status')
                                            }
                                            className="inline-flex cursor-pointer items-center gap-1 font-bold hover:text-foreground"
                                        >
                                            <span>Attendance</span>
                                            <ArrowUpDown className="size-3 text-muted-foreground" />
                                        </button>
                                    </TableHead>
                                    <TableHead className="py-3 font-bold text-foreground/80">
                                        Activity
                                    </TableHead>
                                    {hasEventFee && (
                                        <TableHead className="py-3 font-bold text-foreground/80">
                                            Payment & Remarks
                                        </TableHead>
                                    )}
                                    {hasAnyAnswers && (
                                        <TableHead className="py-3 text-right font-bold text-foreground/80">
                                            Answers
                                        </TableHead>
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filtered.map((participant) => {
                                    const answers = participant.answers ?? [];
                                    const isExpanded = expandedIds.includes(
                                        participant.id,
                                    );
                                    const participantClass =
                                        getParticipantClass(participant);
                                    const isWaived =
                                        participant.is_fee_waived ||
                                        participant.payment_status === 'waived';
                                    const isPaid =
                                        participant.is_fee_paid && !isWaived;

                                    return (
                                        <Fragment key={participant.id}>
                                            <TableRow className="transition-colors hover:bg-muted/20">
                                                {/* 1. Student Name & Avatar */}
                                                <TableCell className="py-3">
                                                    <div className="flex items-center gap-2.5">
                                                        <Avatar className="size-8 shrink-0">
                                                            <AvatarImage
                                                                src={
                                                                    participant
                                                                        .student
                                                                        ?.avatar ??
                                                                    undefined
                                                                }
                                                            />
                                                            <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
                                                                {participant.student?.name?.charAt(
                                                                    0,
                                                                ) ?? '?'}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="flex min-w-0 flex-col">
                                                            <span className="truncate text-xs font-semibold">
                                                                {participant
                                                                    .student
                                                                    ?.name ??
                                                                    'Unknown Student'}
                                                            </span>
                                                            <span className="truncate text-[11px] text-muted-foreground">
                                                                {participant
                                                                    .student
                                                                    ?.email ??
                                                                    '—'}
                                                            </span>
                                                            {participant.has_receipt && (
                                                                <Button
                                                                    variant="link"
                                                                    size="sm"
                                                                    asChild
                                                                    className="h-6 justify-start px-0 text-xs"
                                                                >
                                                                    <Link
                                                                        href={showReceipt.url(
                                                                            {
                                                                                event: event.id,
                                                                                registration:
                                                                                    participant.id,
                                                                            },
                                                                        )}
                                                                    >
                                                                        <Printer className="mr-1 size-3" />
                                                                        View /
                                                                        Print
                                                                        Receipt
                                                                    </Link>
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </TableCell>

                                                {/* 2. ID Number */}
                                                <TableCell className="py-3">
                                                    <span className="font-mono text-xs font-medium text-muted-foreground">
                                                        {participant.student
                                                            ?.student_number ??
                                                            '—'}
                                                    </span>
                                                </TableCell>

                                                {/* 3. Class / Section */}
                                                <TableCell className="py-3">
                                                    <div className="flex flex-col items-start gap-0.5">
                                                        <Badge
                                                            variant="outline"
                                                            className="bg-background px-1.5 py-0 text-[10px] font-bold"
                                                        >
                                                            {participantClass}
                                                        </Badge>
                                                        <span className="text-[10px] text-muted-foreground">
                                                            {participant.student
                                                                ?.department ??
                                                                'N/A'}
                                                        </span>
                                                    </div>
                                                </TableCell>

                                                {/* 4. Registration Date */}
                                                <TableCell className="py-3 text-xs text-muted-foreground">
                                                    {formatDate(
                                                        participant.registered_at,
                                                    )}
                                                </TableCell>

                                                {/* 5. Attendance Status */}
                                                <TableCell className="py-3">
                                                    {participant.has_attended ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <CheckCircle2
                                                                className={`size-4 shrink-0 ${
                                                                    participant
                                                                        .attendance
                                                                        ?.status ===
                                                                    'late'
                                                                        ? 'text-amber-500'
                                                                        : 'text-emerald-500'
                                                                }`}
                                                            />
                                                            <div className="flex flex-col">
                                                                <span
                                                                    className={`text-xs leading-none font-semibold ${
                                                                        participant
                                                                            .attendance
                                                                            ?.status ===
                                                                        'late'
                                                                            ? 'text-amber-600 dark:text-amber-400'
                                                                            : 'text-emerald-600 dark:text-emerald-400'
                                                                    }`}
                                                                >
                                                                    {participant
                                                                        .attendance
                                                                        ?.status_label ??
                                                                        (participant
                                                                            .attendance
                                                                            ?.status ===
                                                                        'late'
                                                                            ? 'Check-in, Late'
                                                                            : 'Check-in')}
                                                                </span>
                                                                {participant
                                                                    .attendance
                                                                    ?.checked_in_at && (
                                                                    <span className="mt-0.5 text-[10px] text-muted-foreground">
                                                                        {formatDateTime(
                                                                            participant
                                                                                .attendance
                                                                                .checked_in_at,
                                                                        )}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ) : participant.status ===
                                                      'cancelled' ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <XCircle className="size-4 shrink-0 text-destructive" />
                                                            <span className="text-xs font-medium text-destructive">
                                                                Cancelled
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-1.5">
                                                            <Clock className="size-3.5 shrink-0 text-muted-foreground/70" />
                                                            <span className="text-xs text-muted-foreground">
                                                                Not Checked In
                                                            </span>
                                                        </div>
                                                    )}
                                                </TableCell>

                                                {/* 6. Last Activity */}
                                                <TableCell className="py-3 text-xs text-muted-foreground">
                                                    {formatActivity(
                                                        participant.last_activity_at,
                                                    )}
                                                </TableCell>

                                                {/* 7. Payment with Remarks & Exemption support */}
                                                {hasEventFee && (
                                                    <TableCell className="py-3">
                                                        <div className="flex flex-col items-start gap-1">
                                                            <div className="flex items-center gap-1.5">
                                                                {isWaived ? (
                                                                    <Badge className="bg-indigo-600 px-1.5 py-0 text-[10px] font-bold text-white shadow-xs hover:bg-indigo-700">
                                                                        Waived
                                                                    </Badge>
                                                                ) : isPaid ? (
                                                                    <Badge className="bg-emerald-500 px-1.5 py-0 text-[10px] font-bold hover:bg-emerald-600">
                                                                        Paid
                                                                    </Badge>
                                                                ) : (
                                                                    <Badge
                                                                        variant="outline"
                                                                        className="border-amber-400 px-1.5 py-0 text-[10px] font-medium text-amber-600 dark:text-amber-400"
                                                                    >
                                                                        Unpaid
                                                                    </Badge>
                                                                )}

                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="h-6 cursor-pointer rounded px-1.5 text-[10px] text-muted-foreground hover:text-foreground"
                                                                    disabled={
                                                                        concluded
                                                                    }
                                                                    onClick={() =>
                                                                        openPaymentModal(
                                                                            participant,
                                                                        )
                                                                    }
                                                                    title="Update payment status or remarks"
                                                                >
                                                                    <Banknote className="mr-1 size-3" />
                                                                    Update
                                                                </Button>
                                                            </div>

                                                            {participant.payment_remarks ? (
                                                                <span className="flex items-center gap-1 text-[10px] leading-none font-medium text-muted-foreground/90">
                                                                    <Info className="size-2.5 shrink-0 text-primary" />
                                                                    {
                                                                        participant.payment_remarks
                                                                    }
                                                                </span>
                                                            ) : participant.last_actor ? (
                                                                <span className="text-[9px] leading-none text-muted-foreground/70">
                                                                    By{' '}
                                                                    {participant
                                                                        .last_actor
                                                                        .name ??
                                                                        'Organizer'}
                                                                </span>
                                                            ) : null}
                                                        </div>
                                                    </TableCell>
                                                )}

                                                {/* 8. Answers (If questionnaire exists) */}
                                                {hasAnyAnswers && (
                                                    <TableCell className="py-3 text-right">
                                                        {answers.length > 0 ? (
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-7 cursor-pointer rounded-md px-2 text-xs"
                                                                onClick={() =>
                                                                    toggleExpanded(
                                                                        participant.id,
                                                                    )
                                                                }
                                                            >
                                                                {isExpanded ? (
                                                                    <ChevronUp className="mr-1 size-3.5" />
                                                                ) : (
                                                                    <ChevronDown className="mr-1 size-3.5" />
                                                                )}
                                                                {answers.length}{' '}
                                                                Q&A
                                                            </Button>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">
                                                                —
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                )}
                                            </TableRow>

                                            {/* Expanded Questionnaire Answers */}
                                            {hasAnyAnswers &&
                                                isExpanded &&
                                                answers.length > 0 && (
                                                    <TableRow className="bg-muted/30">
                                                        <TableCell
                                                            colSpan={
                                                                columnCount
                                                            }
                                                            className="px-6 py-3"
                                                        >
                                                            <div className="space-y-2.5 rounded-lg border border-border/60 bg-background/80 p-3">
                                                                <p className="text-xs font-bold text-foreground">
                                                                    Registration
                                                                    Questionnaire
                                                                    Responses
                                                                </p>
                                                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                                                    {answers.map(
                                                                        (
                                                                            answer,
                                                                        ) => (
                                                                            <div
                                                                                key={
                                                                                    answer.question_id
                                                                                }
                                                                                className="space-y-0.5 rounded-md bg-muted/40 p-2 text-xs"
                                                                            >
                                                                                <p className="font-semibold text-muted-foreground">
                                                                                    {
                                                                                        answer.question_text
                                                                                    }
                                                                                </p>
                                                                                <p className="font-medium text-foreground">
                                                                                    {answer.answer_text ||
                                                                                        '—'}
                                                                                </p>
                                                                            </div>
                                                                        ),
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                )}
                                        </Fragment>
                                    );
                                })}

                                {filtered.length === 0 && (
                                    <TableRow>
                                        <TableCell
                                            colSpan={columnCount}
                                            className="py-12 text-center text-xs text-muted-foreground"
                                        >
                                            <div className="flex flex-col items-center justify-center gap-2">
                                                <Users className="size-8 text-muted-foreground/40" />
                                                <p className="text-sm font-medium">
                                                    No participants found
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {hasActiveFilters
                                                        ? 'Try adjusting your search or filter options.'
                                                        : 'No students have registered for this event yet.'}
                                                </p>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                            </Table>
                        </DataTableShell>
                    </div>

                    {/* Customizable Export Roster Dialog */}
                    <ExportRosterDialog
                        open={exportDialogOpen}
                        onOpenChange={setExportDialogOpen}
                        title="Export Event Participants"
                        description="Customize filters, sort order, choose CSV or PDF format, and include a blank signature column for sign-off sheets."
                        initialFormat={exportInitialFormat}
                        initialFilters={{
                            department: selectedDepartment,
                            course: selectedCourse,
                            yearLevel: selectedYear,
                            section: selectedSection,
                            sort: sortBy,
                            contextFilter: statusFilter,
                        }}
                        records={exportableRecords}
                        contextFilterConfig={{
                            label: 'Participant / Payment Status',
                            options: statusOptionsForExport,
                        }}
                        onExport={handleExportSubmit}
                    />

                    {/* Payment Status & Remarks Modal */}
                    <Dialog
                        open={paymentModalParticipant !== null}
                        onOpenChange={(open) => {
                            if (!open) setPaymentModalParticipant(null);
                        }}
                    >
                        <DialogContent className="sm:max-w-md">
                            <DialogHeader>
                                <DialogTitle className="flex items-center gap-2 text-base">
                                    <Banknote className="size-4 text-primary" />
                                    Update Payment & Remarks
                                </DialogTitle>
                                <DialogDescription className="text-xs">
                                    Set fee payment status and optional
                                    exemption remarks for{' '}
                                    <strong className="text-foreground">
                                        {paymentModalParticipant?.student
                                            ?.name ?? 'Student'}
                                    </strong>
                                    .
                                </DialogDescription>
                            </DialogHeader>

                            <div className="space-y-4 py-2 text-xs">
                                <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/50 p-3">
                                    <div>
                                        <p className="font-semibold text-foreground">
                                            Registration Fee
                                        </p>
                                        <p className="text-[11px] text-muted-foreground">
                                            {
                                                paymentModalParticipant?.student
                                                    ?.student_number
                                            }{' '}
                                            ·{' '}
                                            {paymentModalParticipant
                                                ? getParticipantClass(
                                                      paymentModalParticipant,
                                                  )
                                                : ''}
                                        </p>
                                    </div>
                                    <span className="text-lg font-bold text-primary">
                                        ₱{feeAmount.toLocaleString()}
                                    </span>
                                </div>

                                {/* Status Options */}
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold">
                                        Payment Status
                                    </Label>
                                    <div className="grid grid-cols-3 gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setPaymentStatusChoice('paid')
                                            }
                                            className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border p-2.5 text-xs font-bold transition-all ${
                                                paymentStatusChoice === 'paid'
                                                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500 ring-1 ring-emerald-500/40'
                                                    : 'border-border/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            <span>Paid</span>
                                            <span className="text-[10px] font-normal opacity-80">
                                                Full Fee
                                            </span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPaymentStatusChoice(
                                                    'waived',
                                                );
                                                if (!paymentRemarksInput) {
                                                    setPaymentRemarksInput(
                                                        'Officer - Fee Waived',
                                                    );
                                                }
                                            }}
                                            className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border p-2.5 text-xs font-bold transition-all ${
                                                paymentStatusChoice === 'waived'
                                                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400 ring-1 ring-indigo-500/40'
                                                    : 'border-border/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            <span>Waived / Exempt</span>
                                            <span className="text-[10px] font-normal opacity-80">
                                                ₱0 Required
                                            </span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                setPaymentStatusChoice('unpaid')
                                            }
                                            className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border p-2.5 text-xs font-bold transition-all ${
                                                paymentStatusChoice === 'unpaid'
                                                    ? 'border-amber-500 bg-amber-500/10 text-amber-500 ring-1 ring-amber-500/40'
                                                    : 'border-border/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            <span>Unpaid</span>
                                            <span className="text-[10px] font-normal opacity-80">
                                                Pending
                                            </span>
                                        </button>
                                    </div>
                                </div>

                                {/* Quick Exemption Presets (If Waived) */}
                                {paymentStatusChoice === 'waived' && (
                                    <div className="space-y-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/5 p-3">
                                        <Label className="flex items-center gap-1 text-[11px] font-semibold text-indigo-400">
                                            <Sparkles className="size-3" />{' '}
                                            Quick Exemption Presets:
                                        </Label>
                                        <div className="flex flex-wrap gap-1.5">
                                            {[
                                                'Officer / Council',
                                                'Sports Athlete / Player',
                                                'Committee / Staff',
                                                'Scholar / Special Exemption',
                                            ].map((preset) => (
                                                <button
                                                    key={preset}
                                                    type="button"
                                                    onClick={() =>
                                                        setPaymentRemarksInput(
                                                            preset,
                                                        )
                                                    }
                                                    className={`cursor-pointer rounded border px-2 py-0.5 text-[10px] transition-colors ${
                                                        paymentRemarksInput ===
                                                        preset
                                                            ? 'border-indigo-600 bg-indigo-600 font-bold text-white'
                                                            : 'border-border bg-background text-foreground hover:bg-muted'
                                                    }`}
                                                >
                                                    {preset}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Remarks Input */}
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold">
                                        Remarks / Notes{' '}
                                        {paymentStatusChoice === 'waived'
                                            ? '(Required)'
                                            : '(Optional)'}
                                    </Label>
                                    <Input
                                        placeholder={
                                            paymentStatusChoice === 'waived'
                                                ? 'e.g. Officer, Varsity Player, Committee...'
                                                : 'e.g. Cash, GCash Ref #12345, Receipt #...'
                                        }
                                        value={paymentRemarksInput}
                                        maxLength={255}
                                        onChange={(e) =>
                                            setPaymentRemarksInput(
                                                e.target.value,
                                            )
                                        }
                                        className="h-9 text-xs"
                                    />
                                    <p className="text-[10px] text-muted-foreground">
                                        {paymentStatusChoice === 'waived'
                                            ? 'Waived participants are marked as exempt and will not affect unpaid debt totals.'
                                            : 'Remarks will be visible in the participant roster and export.'}
                                    </p>
                                </div>
                            </div>

                            <DialogFooter className="gap-2 sm:gap-0">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        setPaymentModalParticipant(null)
                                    }
                                    className="h-8 text-xs"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={isSubmittingPayment}
                                    onClick={handleSavePayment}
                                    className="h-8 text-xs"
                                >
                                    Save Changes
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
