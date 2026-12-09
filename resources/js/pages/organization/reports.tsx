import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowUpDown,
    ArrowUp,
    ArrowDown,
    CalendarDays,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    Download,
    FileSpreadsheet,
    FileText,
    Filter,
    Hourglass,
    ListChecks,
    MessageSquare,
    Search,
    Star,
    UserCheck,
    Users,
    XCircle,
    CalendarX2,
    RotateCcw,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Line,
    LineChart,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip as RechartsTooltip,
    XAxis,
    YAxis,
} from 'recharts';
import {
    exportCsv,
    exportEventCsv,
    exportEventPdf,
    index,
    show as eventReportShow,
} from '@/actions/App/Http/Controllers/Organization/ReportController';
import { DataTableShell } from '@/components/layout/data-table-shell';
import { EmptyState } from '@/components/reports/empty-state';
import {
    CHART_TOOLTIP_STYLE,
    fmtDate,
    num,
    pct,
    STATUS_META,
    truncate,
} from '@/components/reports/format';
import { RatingDistribution } from '@/components/reports/rating-distribution';
import { StatCard } from '@/components/reports/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import type {
    DashboardReportProps,
    EventPerformanceRow,
} from '@/types/reports';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Reports & Analytics', href: '/organization/reports' },
];

type SortKey = NonNullable<DashboardReportProps['filters']['sort']>;

const EVENT_STATUS_VARIANT: Record<string, string> = {
    draft: 'bg-muted text-muted-foreground',
    published: 'bg-blue-500/15 text-blue-500',
    ongoing: 'bg-emerald-500/15 text-emerald-500',
    completed: 'bg-violet-500/15 text-violet-400',
    cancelled: 'bg-red-500/15 text-red-400',
};

/**
 * Render server-computed analytics with normalized filter and export controls.
 *
 * Do not recompute denominators from paginated visible rows. Dashboard per-event
 * averages can differ from answer-weighted evaluation summaries.
 */
export default function Reports({
    eventOptions,
    filterOptions,
    filters,
    summary,
    registration,
    attendance,
    evaluation,
    eventPerformance,
}: DashboardReportProps) {
    const { errors } = usePage().props;
    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [navigating, setNavigating] = useState(false);

    useEffect(() => {
        const offStart = router.on('start', () => setNavigating(true));
        const offFinish = router.on('finish', () => setNavigating(false));

        return () => {
            offStart();
            offFinish();
        };
    }, []);

    useEffect(() => {
        setSearchInput(filters.search ?? '');
    }, [filters.search]);

    const changeFilter = (
        patch: Partial<DashboardReportProps['filters']>,
    ): void => {
        const next = { ...filters, ...patch };

        if (patch.page === undefined) {
            next.page = 1;
        }

        router.get(
            index.url({ query: next as Record<string, string | number> }),
            {},
            { preserveState: true, preserveScroll: true },
        );
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            const trimmed = searchInput.trim();

            if (trimmed !== (filters.search ?? '')) {
                changeFilter({ search: trimmed });
            }
        }, 350);

        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchInput]);

    const sortBy = (key: SortKey): void => {
        if (filters.sort === key) {
            changeFilter({
                sort: key,
                direction: filters.direction === 'asc' ? 'desc' : 'asc',
            });
        } else {
            changeFilter({
                sort: key,
                direction:
                    key === 'title' || key === 'category' ? 'asc' : 'desc',
            });
        }
    };

    const resetFilters = (): void => {
        setSearchInput('');
        router.get(index.url(), {}, { preserveScroll: true });
    };

    const exportQuery = useMemo(
        () => ({
            event_id: filters.event_id ?? '',
            category: filters.category ?? '',
            status: filters.status ?? '',
            date_from: filters.date_from ?? '',
            date_to: filters.date_to ?? '',
            department: filters.department ?? '',
            registration_status: filters.registration_status ?? '',
        }),
        [filters],
    );

    const activeFilterCount = [
        filters.event_id,
        filters.category,
        filters.status,
        filters.date_from,
        filters.date_to,
        filters.department,
        filters.registration_status,
        filters.search,
    ].filter((value) => value !== null && value !== '').length;

    const statusSegments = registration.status_distribution.filter(
        (row) => row.total > 0,
    );
    const registrationTotal = registration.total;
    const attendanceBars = attendance.by_event.filter(
        (row) => row.eligible > 0 || row.attended > 0,
    );
    const [attendanceMetric, setAttendanceMetric] = useState<'rate' | 'count'>(
        'rate',
    );

    const sortIcon = (key: SortKey) => {
        if (filters.sort !== key) {
            return <ArrowUpDown className="size-3 opacity-50" />;
        }

        return filters.direction === 'asc' ? (
            <ArrowUp className="size-3" />
        ) : (
            <ArrowDown className="size-3" />
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Reports & Analytics" />
            <div
                className={`mx-auto w-full max-w-7xl space-y-8 p-4 transition-opacity md:p-8 ${navigating ? 'pointer-events-none opacity-60' : ''}`}
            >
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">
                            Reports &amp; Analytics
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Review event participation, attendance, evaluation
                            results, and event performance.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            asChild
                            variant="outline"
                            className="gap-2 rounded-xl shadow-xs"
                        >
                            <a href={`/organization/reports/export.pdf?${new URLSearchParams(exportQuery as Record<string, string>).toString()}`} download>
                                <FileText className="size-4 text-rose-500" /> Export PDF
                            </a>
                        </Button>
                        <Button
                            asChild
                            className="gap-2 rounded-xl shadow-lg shadow-primary/20"
                        >
                            <a href={exportCsv.url({ query: exportQuery })}>
                                <FileSpreadsheet className="size-4 text-emerald-400" /> Export CSV
                            </a>
                        </Button>
                    </div>
                </div>

                {Object.keys(errors).length > 0 && (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-red-400">
                        {Object.values(errors).join(' ')}
                    </div>
                )}

                {/* Global filters */}
                <Card className="border-border shadow-sm">
                    <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
                        <div className="flex items-center gap-2 pr-1 pb-2 text-sm font-semibold text-muted-foreground">
                            <Filter className="size-4" /> Filters
                            {activeFilterCount > 0 && (
                                <Badge
                                    variant="secondary"
                                    className="h-5 px-1.5 text-[10px]"
                                >
                                    {activeFilterCount}
                                </Badge>
                            )}
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground uppercase">
                                Event
                            </label>
                            <Select
                                value={
                                    filters.event_id !== null
                                        ? String(filters.event_id)
                                        : 'all'
                                }
                                onValueChange={(value) =>
                                    changeFilter({
                                        event_id:
                                            value === 'all'
                                                ? null
                                                : Number(value),
                                    })
                                }
                            >
                                <SelectTrigger className="h-9 w-48">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        All events
                                    </SelectItem>
                                    {eventOptions.map((event) => (
                                        <SelectItem
                                            key={event.id}
                                            value={String(event.id)}
                                        >
                                            {event.title}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground uppercase">
                                Category
                            </label>
                            <Select
                                value={filters.category ?? 'all'}
                                onValueChange={(value) =>
                                    changeFilter({
                                        category:
                                            value === 'all' ? null : value,
                                    })
                                }
                            >
                                <SelectTrigger className="h-9 w-40">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        All categories
                                    </SelectItem>
                                    {filterOptions.categories.map((option) => (
                                        <SelectItem
                                            key={option.value}
                                            value={option.value}
                                        >
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground uppercase">
                                Status
                            </label>
                            <Select
                                value={filters.status ?? 'all'}
                                onValueChange={(value) =>
                                    changeFilter({
                                        status: value === 'all' ? null : value,
                                    })
                                }
                            >
                                <SelectTrigger className="h-9 w-36 capitalize">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        All statuses
                                    </SelectItem>
                                    {filterOptions.statuses.map((status) => (
                                        <SelectItem
                                            key={status}
                                            value={status}
                                            className="capitalize"
                                        >
                                            {status}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground uppercase">
                                Department
                            </label>
                            <Select
                                value={filters.department ?? 'all'}
                                onValueChange={(value) =>
                                    changeFilter({
                                        department: value === 'all' ? null : value,
                                    })
                                }
                            >
                                <SelectTrigger className="h-9 w-44">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        All departments
                                    </SelectItem>
                                    {filterOptions.departments.map((department) => (
                                        <SelectItem key={department} value={department}>
                                            {department}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground uppercase">
                                From
                            </label>
                            <Input
                                type="date"
                                className="h-9 w-36"
                                value={filters.date_from ?? ''}
                                onChange={(e) =>
                                    changeFilter({
                                        date_from: e.target.value || null,
                                    })
                                }
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground uppercase">
                                To
                            </label>
                            <Input
                                type="date"
                                className="h-9 w-36"
                                value={filters.date_to ?? ''}
                                onChange={(e) =>
                                    changeFilter({
                                        date_to: e.target.value || null,
                                    })
                                }
                            />
                        </div>

                        <div className="min-w-44 flex-1 space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground uppercase">
                                Search
                            </label>
                            <div className="relative">
                                <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    className="h-9 pl-8"
                                    placeholder="Search title or venue…"
                                    value={searchInput}
                                    onChange={(e) =>
                                        setSearchInput(e.target.value)
                                    }
                                />
                            </div>
                        </div>

                        <Button
                            variant="outline"
                            className="h-9 gap-2"
                            onClick={resetFilters}
                            disabled={activeFilterCount === 0}
                        >
                            <RotateCcw className="size-4" /> Reset
                        </Button>
                    </CardContent>
                </Card>

                {/* Summary statistics */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                        label="Total Events"
                        value={num(summary.managed_events)}
                        description="Events owned by or shared with your organization, matching the selected filters."
                        icon={CalendarDays}
                    />
                    <StatCard
                        label="Total Registrations"
                        value={num(summary.total_registrations)}
                        description="All registration records across the selected events, including pending and cancelled."
                        icon={Users}
                    />
                    <StatCard
                        label="Attendance Rate"
                        value={pct(summary.attendance_rate)}
                        description={`Unique students who checked in (${num(summary.distinct_attendees)}) ÷ eligible participants (${num(summary.eligible_registrations)}, confirmed or waitlisted) × 100.`}
                        icon={UserCheck}
                    />
                    <StatCard
                        label="Evaluation Response Rate"
                        value={pct(evaluation.response_rate)}
                        description={`${num(evaluation.responses)} students submitted an evaluation out of ${num(evaluation.eligible)} eligible participants × 100.`}
                        icon={ClipboardCheck}
                    />
                </div>

                {/* Event Performance */}
                <Card className="border-border shadow-sm">
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
                        <div className="space-y-1">
                            <CardTitle>Event Performance</CardTitle>
                            <CardDescription>
                                Per-event participation, attendance, and
                                evaluation outcomes.
                            </CardDescription>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Showing{' '}
                            {eventPerformance.total === 0
                                ? '0'
                                : `${eventPerformance.from}–${eventPerformance.to}`}{' '}
                            of {eventPerformance.total} events · sorted by{' '}
                            <span className="font-medium">
                                {filters.sort.replace(/_/g, ' ')}
                            </span>{' '}
                            ({filters.direction})
                        </p>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <DataTableShell>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>
                                            <SortButton
                                                active={
                                                    filters.sort === 'title'
                                                }
                                                onClick={() => sortBy('title')}
                                            >
                                                Event {sortIcon('title')}
                                            </SortButton>
                                        </TableHead>
                                        <TableHead>
                                            <SortButton
                                                active={
                                                    filters.sort === 'category'
                                                }
                                                onClick={() =>
                                                    sortBy('category')
                                                }
                                            >
                                                Category {sortIcon('category')}
                                            </SortButton>
                                        </TableHead>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">
                                            <SortButton
                                                active={
                                                    filters.sort ===
                                                    'registrations'
                                                }
                                                onClick={() =>
                                                    sortBy('registrations')
                                                }
                                            >
                                                Reg. {sortIcon('registrations')}
                                            </SortButton>
                                        </TableHead>
                                        <TableHead className="text-right">
                                            <SortButton
                                                active={
                                                    filters.sort === 'confirmed'
                                                }
                                                onClick={() =>
                                                    sortBy('confirmed')
                                                }
                                            >
                                                Confirmed{' '}
                                                {sortIcon('confirmed')}
                                            </SortButton>
                                        </TableHead>
                                        <TableHead className="text-right">
                                            <SortButton
                                                active={
                                                    filters.sort === 'attended'
                                                }
                                                onClick={() =>
                                                    sortBy('attended')
                                                }
                                            >
                                                Attended {sortIcon('attended')}
                                            </SortButton>
                                        </TableHead>
                                        <TableHead className="text-right">
                                            <SortButton
                                                active={
                                                    filters.sort ===
                                                    'attendance_rate'
                                                }
                                                onClick={() =>
                                                    sortBy('attendance_rate')
                                                }
                                            >
                                                Attend. rate{' '}
                                                {sortIcon('attendance_rate')}
                                            </SortButton>
                                        </TableHead>
                                        <TableHead className="text-right">
                                            <SortButton
                                                active={
                                                    filters.sort ===
                                                    'evaluation_responses'
                                                }
                                                onClick={() =>
                                                    sortBy(
                                                        'evaluation_responses',
                                                    )
                                                }
                                            >
                                                Evals{' '}
                                                {sortIcon(
                                                    'evaluation_responses',
                                                )}
                                            </SortButton>
                                        </TableHead>
                                        <TableHead className="text-right">
                                            <SortButton
                                                active={
                                                    filters.sort ===
                                                    'evaluation_response_rate'
                                                }
                                                onClick={() =>
                                                    sortBy(
                                                        'evaluation_response_rate',
                                                    )
                                                }
                                            >
                                                Eval rate{' '}
                                                {sortIcon(
                                                    'evaluation_response_rate',
                                                )}
                                            </SortButton>
                                        </TableHead>
                                        <TableHead className="text-right">
                                            <SortButton
                                                active={
                                                    filters.sort ===
                                                    'average_rating'
                                                }
                                                onClick={() =>
                                                    sortBy('average_rating')
                                                }
                                            >
                                                Rating{' '}
                                                {sortIcon('average_rating')}
                                            </SortButton>
                                        </TableHead>
                                        <TableHead className="text-right">
                                            Actions
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {eventPerformance.data.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={12}>
                                                <EmptyState
                                                    icon={CalendarDays}
                                                    title="No events found."
                                                    hint="No managed events match the selected filters. Adjust or reset the filters above."
                                                />
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        eventPerformance.data.map((row) => (
                                            <PerformanceRow
                                                key={row.id}
                                                row={row}
                                            />
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </DataTableShell>

                        {eventPerformance.last_page > 1 && (
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="text-xs text-muted-foreground">
                                    Page {eventPerformance.current_page} of{' '}
                                    {eventPerformance.last_page}
                                </p>
                                <div className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={
                                            eventPerformance.current_page <= 1
                                        }
                                        onClick={() =>
                                            changeFilter({
                                                page:
                                                    eventPerformance.current_page -
                                                    1,
                                            })
                                        }
                                    >
                                        Previous
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={
                                            eventPerformance.current_page >=
                                            eventPerformance.last_page
                                        }
                                        onClick={() =>
                                            changeFilter({
                                                page:
                                                    eventPerformance.current_page +
                                                    1,
                                            })
                                        }
                                    >
                                        Next
                                    </Button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Registration Analytics */}
                <Card className="border-border shadow-sm">
                    <CardHeader>
                        <CardTitle>Registration Analytics</CardTitle>
                        <CardDescription>
                            Distribution of registration statuses across the
                            selected events.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-6 lg:grid-cols-2">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            <MiniStat
                                icon={Users}
                                label="Total"
                                value={num(registrationTotal)}
                            />
                            <MiniStat
                                icon={CheckCircle2}
                                label="Confirmed"
                                value={num(registration.confirmed)}
                                tone="text-emerald-400"
                            />
                            <MiniStat
                                icon={Hourglass}
                                label="Pending"
                                value={num(registration.waitlisted)}
                                tone="text-amber-400"
                            />
                            <MiniStat
                                icon={XCircle}
                                label="Cancelled"
                                value={num(registration.cancelled)}
                                tone="text-red-400"
                            />
                            <MiniStat
                                icon={UserCheck}
                                label="Attended"
                                value={num(registration.attended)}
                                tone="text-sky-400"
                            />
                            <MiniStat
                                icon={ListChecks}
                                label="Fee paid"
                                value={num(registration.fee_paid)}
                            />
                        </div>
                        {statusSegments.length === 0 ? (
                            <EmptyState
                                icon={Users}
                                title="No registration data available for the selected filters."
                            />
                        ) : (
                            <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center">
                                <div className="relative size-44">
                                    <ResponsiveContainer
                                        width="100%"
                                        height="100%"
                                    >
                                        <PieChart>
                                            <Pie
                                                data={statusSegments}
                                                dataKey="total"
                                                nameKey="label"
                                                innerRadius="62%"
                                                outerRadius="94%"
                                                strokeWidth={2}
                                            >
                                                {statusSegments.map(
                                                    (segment) => (
                                                        <Cell
                                                            key={segment.status}
                                                            fill={
                                                                STATUS_META[
                                                                    segment
                                                                        .status
                                                                ]?.color ??
                                                                'var(--primary)'
                                                            }
                                                            stroke="var(--card)"
                                                        />
                                                    ),
                                                )}
                                            </Pie>
                                            <RechartsTooltip
                                                contentStyle={
                                                    CHART_TOOLTIP_STYLE
                                                }
                                                formatter={(value) => [
                                                    `${value} registrations`,
                                                    '',
                                                ]}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <div className="pointer-events-none absolute inset-0 grid place-items-center">
                                        <div className="text-center">
                                            <p className="text-2xl font-black">
                                                {registrationTotal}
                                            </p>
                                            <p className="text-[11px] text-muted-foreground">
                                                total
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                <ul className="w-full max-w-52 space-y-2">
                                    {statusSegments.map((segment) => (
                                        <li
                                            key={segment.status}
                                            className="flex items-center justify-between gap-3 text-sm"
                                        >
                                            <span className="flex min-w-0 items-center gap-2">
                                                <span
                                                    className="size-2.5 shrink-0 rounded-full"
                                                    style={{
                                                        background:
                                                            STATUS_META[
                                                                segment.status
                                                            ]?.color,
                                                    }}
                                                />
                                                <span className="truncate">
                                                    {STATUS_META[segment.status]
                                                        ?.label ??
                                                        segment.label}
                                                </span>
                                            </span>
                                            <span className="font-semibold">
                                                {segment.total}
                                                {registrationTotal > 0 && (
                                                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                                                        (
                                                        {Math.round(
                                                            (segment.total /
                                                                registrationTotal) *
                                                                100,
                                                        )}
                                                        %)
                                                    </span>
                                                )}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Attendance Analytics */}
                <Card className="border-border shadow-sm">
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
                        <div className="space-y-1">
                            <CardTitle>Attendance Analytics</CardTitle>
                            <CardDescription>
                                QR check-in records across the selected events.
                            </CardDescription>
                        </div>
                        <Tabs
                            value={attendanceMetric}
                            onValueChange={(value) =>
                                setAttendanceMetric(value as 'rate' | 'count')
                            }
                        >
                            <TabsList>
                                <TabsTrigger value="rate">Rate (%)</TabsTrigger>
                                <TabsTrigger value="count">Count</TabsTrigger>
                            </TabsList>
                        </Tabs>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <MiniStat
                                icon={Users}
                                label="Eligible"
                                value={num(summary.eligible_registrations)}
                                hint="Confirmed or waitlisted unique participants"
                            />
                            <MiniStat
                                icon={UserCheck}
                                label="Attended"
                                value={num(attendance.distinct_attendees)}
                                tone="text-emerald-400"
                                hint="Unique check-ins recorded"
                            />
                            <MiniStat
                                icon={CalendarX2}
                                label="Absent"
                                value={num(
                                    Math.max(
                                        0,
                                        summary.eligible_registrations -
                                            attendance.distinct_attendees,
                                    ),
                                )}
                                tone="text-red-400"
                                hint="Eligible participants without a check-in"
                            />
                            <MiniStat
                                icon={Clock}
                                label="Attendance rate"
                                value={pct(summary.attendance_rate)}
                                tone="text-sky-400"
                                hint="Attended ÷ eligible × 100"
                            />
                        </div>

                        {attendanceBars.length === 0 ? (
                            <EmptyState
                                icon={UserCheck}
                                title="No attendance records available."
                                hint="Check-ins appear once QR attendance sessions are scanned."
                            />
                        ) : (
                            <div className="min-h-[220px] h-72 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={attendanceBars}
                                        layout="vertical"
                                        margin={{ left: 8, right: 16 }}
                                    >
                                        <CartesianGrid
                                            horizontal={false}
                                            stroke="var(--border)"
                                            strokeDasharray="3 3"
                                        />
                                        <XAxis
                                            type="number"
                                            domain={
                                                attendanceMetric === 'rate'
                                                    ? [0, 100]
                                                    : [0, 'auto']
                                            }
                                            tick={{
                                                fill: 'var(--muted-foreground)',
                                                fontSize: 11,
                                            }}
                                            unit={
                                                attendanceMetric === 'rate'
                                                    ? '%'
                                                    : undefined
                                            }
                                            allowDecimals={false}
                                            stroke="var(--border)"
                                        />
                                        <YAxis
                                            type="category"
                                            dataKey="event"
                                            width={160}
                                            tick={{
                                                fill: 'var(--muted-foreground)',
                                                fontSize: 11,
                                            }}
                                            tickFormatter={(value: string) =>
                                                truncate(String(value), 20)
                                            }
                                            stroke="var(--border)"
                                        />
                                        <RechartsTooltip
                                            contentStyle={CHART_TOOLTIP_STYLE}
                                            cursor={{
                                                fill: 'var(--muted)',
                                                opacity: 0.4,
                                            }}
                                            formatter={(
                                                value,
                                                _name,
                                                payload,
                                            ) => {
                                                const item =
                                                    payload?.payload as (typeof attendanceBars)[number];
                                                const numeric = Number(value);

                                                return [
                                                    attendanceMetric === 'rate'
                                                        ? `${Math.round(numeric)}% (${item.attended}/${item.eligible})`
                                                        : `${item.attended} of ${item.eligible} eligible`,
                                                    attendanceMetric === 'rate'
                                                        ? 'Attendance rate'
                                                        : 'Attended',
                                                ];
                                            }}
                                        />
                                        <Bar
                                            dataKey={
                                                attendanceMetric === 'rate'
                                                    ? 'attendance_rate'
                                                    : 'attended'
                                            }
                                            fill="var(--primary)"
                                            radius={[0, 4, 4, 0]}
                                            maxBarSize={22}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}

                        {attendance.trend.length > 1 && (
                            <div className="space-y-2">
                                <p className="text-sm font-semibold">
                                    Attendance trend
                                </p>
                                <div className="h-56 w-full">
                                    <ResponsiveContainer
                                        width="100%"
                                        height="100%"
                                    >
                                        <LineChart
                                            data={attendance.trend}
                                            margin={{
                                                top: 8,
                                                right: 16,
                                                bottom: 0,
                                                left: -16,
                                            }}
                                        >
                                            <CartesianGrid
                                                stroke="var(--border)"
                                                strokeDasharray="3 3"
                                                vertical={false}
                                            />
                                            <XAxis
                                                dataKey="date"
                                                tickFormatter={(
                                                    value: string,
                                                ) => fmtDate(value)}
                                                tick={{
                                                    fill: 'var(--muted-foreground)',
                                                    fontSize: 11,
                                                }}
                                                stroke="var(--border)"
                                            />
                                            <YAxis
                                                allowDecimals={false}
                                                tick={{
                                                    fill: 'var(--muted-foreground)',
                                                    fontSize: 11,
                                                }}
                                                stroke="var(--border)"
                                            />
                                            <RechartsTooltip
                                                contentStyle={
                                                    CHART_TOOLTIP_STYLE
                                                }
                                                formatter={(value) => [
                                                    `${value} check-ins`,
                                                    'Attended',
                                                ]}
                                                labelFormatter={(label) =>
                                                    fmtDate(String(label))
                                                }
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="attended"
                                                stroke="var(--primary)"
                                                strokeWidth={2.5}
                                                dot={{
                                                    r: 3,
                                                    fill: 'var(--primary)',
                                                }}
                                            />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Evaluation Analytics */}
                <Card className="border-border shadow-sm">
                    <CardHeader>
                        <CardTitle>Evaluation Analytics</CardTitle>
                        <CardDescription>
                            Results computed from submitted evaluation forms.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <MiniStat
                                icon={ClipboardCheck}
                                label="Responses"
                                value={num(evaluation.responses)}
                            />
                            <MiniStat
                                icon={ListChecks}
                                label="Response rate"
                                value={pct(evaluation.response_rate)}
                                tone="text-sky-400"
                                hint="Responses ÷ eligible participants × 100"
                            />
                            <MiniStat
                                icon={Star}
                                label="Average rating"
                                value={
                                    evaluation.average_rating === null
                                        ? 'No ratings'
                                        : `${evaluation.average_rating.toFixed(2)} / 5`
                                }
                                tone="text-amber-400"
                            />
                            <MiniStat
                                icon={MessageSquare}
                                label="Feedback"
                                value={num(evaluation.comments.length)}
                                hint="Written comments submitted"
                            />
                        </div>

                        {evaluation.rating_questions.length === 0 ? (
                            <EmptyState
                                icon={Star}
                                title="No evaluation responses yet."
                                hint="Ratings will appear after participants submit evaluation forms."
                            />
                        ) : (
                            <div className="grid gap-6 lg:grid-cols-3">
                                <DataTableShell className="lg:col-span-2">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Criterion</TableHead>
                                                <TableHead>Event</TableHead>
                                                <TableHead className="w-44">
                                                    Distribution
                                                </TableHead>
                                                <TableHead className="text-right">
                                                    Avg. rating
                                                </TableHead>
                                                <TableHead className="text-right">
                                                    Responses
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {evaluation.rating_questions.map(
                                                (question) => (
                                                    <TableRow
                                                        key={
                                                            question.question_id
                                                        }
                                                    >
                                                        <TableCell
                                                            className="max-w-56 font-medium"
                                                            title={
                                                                question.question
                                                            }
                                                        >
                                                            <span className="line-clamp-2">
                                                                {
                                                                    question.question
                                                                }
                                                            </span>
                                                        </TableCell>
                                                        <TableCell
                                                            className="max-w-40 text-xs text-muted-foreground"
                                                            title={
                                                                question.event
                                                            }
                                                        >
                                                            {truncate(
                                                                question.event,
                                                                24,
                                                            )}
                                                        </TableCell>
                                                        <TableCell>
                                                            <RatingDistribution
                                                                distribution={
                                                                    question.distribution
                                                                }
                                                            />
                                                        </TableCell>
                                                        <TableCell className="text-right font-bold tabular-nums">
                                                            {question.average.toFixed(
                                                                2,
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="text-right tabular-nums">
                                                            {question.responses}
                                                        </TableCell>
                                                    </TableRow>
                                                ),
                                            )}
                                        </TableBody>
                                    </Table>
                                </DataTableShell>
                                <div className="space-y-3">
                                    {evaluation.highest_rated !== null && (
                                        <HighlightBox
                                            title="Highest rated criterion"
                                            question={
                                                evaluation.highest_rated
                                                    .question
                                            }
                                            value={`${evaluation.highest_rated.average.toFixed(2)} / 5`}
                                            tone="text-emerald-400"
                                        />
                                    )}
                                    {evaluation.lowest_rated !== null && (
                                        <HighlightBox
                                            title="Lowest rated criterion"
                                            question={
                                                evaluation.lowest_rated.question
                                            }
                                            value={`${evaluation.lowest_rated.average.toFixed(2)} / 5`}
                                            tone="text-red-400"
                                        />
                                    )}
                                </div>
                            </div>
                        )}

                        {evaluation.comments.length > 0 && (
                            <div className="space-y-2">
                                <p className="text-sm font-semibold">
                                    Participant feedback
                                </p>
                                <div className="max-h-64 space-y-3 overflow-y-auto pr-2">
                                    {evaluation.comments.map(
                                        (comment, index) => (
                                            <blockquote
                                                key={index}
                                                className="rounded-lg border bg-muted/30 p-3 text-sm"
                                            >
                                                <p>
                                                    &ldquo;{comment.comment}
                                                    &rdquo;
                                                </p>
                                                <footer className="mt-1 text-xs text-muted-foreground">
                                                    {comment.event} ·{' '}
                                                    {comment.question}
                                                    {comment.submitted_at !==
                                                        null &&
                                                        ` · ${fmtDate(comment.submitted_at)}`}
                                                </footer>
                                            </blockquote>
                                        ),
                                    )}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {navigating && (
                    <div className="fixed right-6 bottom-6 z-50 flex items-center gap-2 rounded-full border bg-popover px-4 py-2 text-sm shadow-lg">
                        <Spinner className="size-4" /> Updating reports…
                    </div>
                )}
            </div>
        </AppLayout>
    );
}

function SortButton({
    active,
    onClick,
    children,
}: {
    active: boolean;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`inline-flex items-center gap-1 whitespace-nowrap transition-colors hover:text-foreground ${active ? 'text-foreground' : ''}`}
        >
            {children}
        </button>
    );
}

function MiniStat({
    icon: Icon,
    label,
    value,
    tone,
    hint,
}: {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    value: string;
    tone?: string;
    hint?: string;
}) {
    const content = (
        <div className="rounded-lg border bg-card p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                <Icon className="size-3.5" /> {label}
            </p>
            <p className={`mt-1 text-xl font-black tabular-nums ${tone ?? ''}`}>
                {value}
            </p>
        </div>
    );

    if (hint === undefined) {
        return content;
    }

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <div className="cursor-help">{content}</div>
            </TooltipTrigger>
            <TooltipContent className="max-w-52">{hint}</TooltipContent>
        </Tooltip>
    );
}

function HighlightBox({
    title,
    question,
    value,
    tone,
}: {
    title: string;
    question: string;
    value: string;
    tone: string;
}) {
    return (
        <div className="rounded-lg border p-4">
            <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                {title}
            </p>
            <p className={`mt-1 text-2xl font-black tabular-nums ${tone}`}>
                {value}
            </p>
            <p
                className="mt-1 line-clamp-2 text-xs text-muted-foreground"
                title={question}
            >
                {question}
            </p>
        </div>
    );
}

function PerformanceRow({ row }: { row: EventPerformanceRow }) {
    return (
        <TableRow>
            <TableCell className="max-w-56">
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Link
                            href={eventReportShow.url({ event: row.id })}
                            className="line-clamp-2 font-medium hover:text-primary hover:underline"
                        >
                            {row.title}
                        </Link>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-72">
                        {row.title}
                    </TooltipContent>
                </Tooltip>
            </TableCell>
            <TableCell>
                <div className="space-y-0.5">
                    <span className="text-sm capitalize">{row.category}</span>
                    {row.competition_kind !== null && (
                        <p className="text-xs text-muted-foreground">
                            {row.competition_kind.replace(/_/g, ' ')}
                        </p>
                    )}
                </div>
            </TableCell>
            <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                {fmtDate(row.start_datetime)}
            </TableCell>
            <TableCell>
                <Badge
                    variant="outline"
                    className={`${EVENT_STATUS_VARIANT[row.status] ?? ''} border-transparent capitalize`}
                >
                    {row.status}
                </Badge>
            </TableCell>
            <TableCell className="text-right tabular-nums">
                {num(row.registrations)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
                {num(row.confirmed)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
                {num(row.attended)}
            </TableCell>
            <TableCell className="text-right">
                <span
                    className={`font-semibold tabular-nums ${row.attendance_rate >= 75 ? 'text-emerald-400' : row.attendance_rate >= 50 ? 'text-amber-400' : 'text-red-400'}`}
                >
                    {pct(row.attendance_rate)}
                </span>
            </TableCell>
            <TableCell className="text-right tabular-nums">
                {num(row.evaluation_responses)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
                {pct(row.evaluation_response_rate)}
            </TableCell>
            <TableCell className="text-right">
                {row.average_rating === null ? (
                    <span className="text-xs text-muted-foreground">
                        No ratings
                    </span>
                ) : (
                    <span className="font-semibold tabular-nums">
                        {row.average_rating.toFixed(2)}
                    </span>
                )}
            </TableCell>
            <TableCell>
                <div className="flex justify-end gap-1">
                    <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1 px-2"
                    >
                        <Link href={eventReportShow.url({ event: row.id })}>
                            <FileText className="size-3.5" /> View
                        </Link>
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                aria-label={`Export report for ${row.title}`}
                            >
                                <Download className="size-3.5" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                                <a
                                    href={exportEventCsv.url({ event: row.id })}
                                    download
                                >
                                    <FileSpreadsheet className="size-4" /> CSV
                                    report
                                </a>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                                <a href={exportEventPdf.url({ event: row.id })}>
                                    <FileText className="size-4" /> PDF report
                                </a>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </TableCell>
        </TableRow>
    );
}
