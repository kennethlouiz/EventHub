import { Head, Link } from '@inertiajs/react';
import {
    BarChart3,
    TrendingUp,
    Users,
    Calendar,
    Download,
    FileText,
    PieChart,
    Activity,
    Building2,
    Trophy,
    Medal,
    Award,
    Star,
    CheckCircle2,
    Clock,
    Layers,
    GraduationCap,
    ExternalLink,
    AlertCircle,
    BadgeCheck,
} from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Reports', href: '/admin/reports' },
];

interface RegistrationGrowthPoint {
    label: string;
    month: string;
    total: number;
}

interface DepartmentCount {
    department: string;
    total: number;
}

interface YearLevelCount {
    year_level: string;
    total: number;
}

interface EventStatusCount {
    status: string;
    label: string;
    total: number;
}

interface EventCategoryCount {
    category: string;
    total: number;
}

interface TopOrganization {
    id: number;
    name: string;
    events_count: number;
    registrations_count: number;
}

interface RecentEventPerformance {
    id: number;
    title: string;
    category: string;
    status: string;
    organization_name: string;
    start_datetime: string | null;
    venue: string | null;
    registrations_count: number;
    confirmed_count: number;
    attendances_count: number;
    attendance_rate: number;
}

interface ReportsProps {
    summary: {
        total_students: number;
        student_profile_completion_rate: number;
        total_organizations: number;
        approved_organizations: number;
        pending_organizations: number;
        suspended_organizations: number;
        total_events: number;
        total_registrations: number;
        confirmed_registrations: number;
        waitlisted_registrations: number;
        cancelled_registrations: number;
        paid_registrations: number;
        total_check_ins: number;
        distinct_attendees: number;
        avg_participation_rate: number;
        active_orgs_rate: number;
        total_certificates: number;
        total_evaluations: number;
        average_rating: number | null;
    };
    eventsByStatus: EventStatusCount[];
    eventsByCategory: EventCategoryCount[];
    registrationGrowth: RegistrationGrowthPoint[];
    studentsByDepartment: DepartmentCount[];
    studentsByYearLevel: YearLevelCount[];
    topOrganizations: TopOrganization[];
    recentEventPerformance: RecentEventPerformance[];
}

const DEPT_COLORS = [
    'bg-blue-500',
    'bg-purple-500',
    'bg-emerald-500',
    'bg-orange-500',
    'bg-rose-500',
    'bg-cyan-500',
    'bg-yellow-500',
    'bg-indigo-500',
];

const CATEGORY_COLORS = [
    'bg-emerald-500',
    'bg-blue-500',
    'bg-purple-500',
    'bg-amber-500',
    'bg-rose-500',
    'bg-teal-500',
    'bg-indigo-500',
];

const RANK_STYLES = [
    { bg: 'bg-yellow-400/20 text-yellow-600', Icon: Trophy },
    { bg: 'bg-slate-400/20 text-slate-500', Icon: Medal },
    { bg: 'bg-orange-400/20 text-orange-500', Icon: Medal },
];

function SvgBarChart({ data, maxValue }: { data: RegistrationGrowthPoint[]; maxValue: number }) {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

    const chartHeight = 210;
    const barCount = data.length;
    const gapPx = 14;
    const totalGap = (barCount - 1) * gapPx;
    const viewWidth = 520;
    const barWidth = Math.floor((viewWidth - totalGap) / barCount);

    return (
        <div className="w-full overflow-x-auto py-2">
            <svg
                viewBox={`0 0 ${viewWidth} ${chartHeight + 42}`}
                className="w-full max-w-2xl mx-auto"
                style={{ minWidth: '320px' }}
            >
                <defs>
                    <linearGradient id="barGradientActive" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38bdf8" />
                        <stop offset="100%" stopColor="#2563eb" />
                    </linearGradient>
                    <linearGradient id="barGradientNormal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.75" />
                        <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.55" />
                    </linearGradient>
                    <filter id="barGlow" x="-20%" y="-20%" width="140%" height="140%">
                        <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="#38bdf8" floodOpacity="0.3" />
                    </filter>
                </defs>

                {/* Grid lines */}
                {[0.25, 0.5, 0.75, 1].map((fraction) => {
                    const y = chartHeight - fraction * chartHeight;
                    const value = Math.round(fraction * maxValue);
                    return (
                        <g key={fraction}>
                            <line
                                x1={0}
                                y1={y}
                                x2={viewWidth}
                                y2={y}
                                stroke="currentColor"
                                strokeOpacity={0.12}
                                strokeWidth={1}
                                strokeDasharray="4 4"
                            />
                            <text
                                x={viewWidth - 4}
                                y={y - 4}
                                textAnchor="end"
                                fontSize={9}
                                fill="currentColor"
                                fillOpacity={0.35}
                                fontWeight={600}
                            >
                                {value}
                            </text>
                        </g>
                    );
                })}

                {/* Baseline */}
                <line x1={0} y1={chartHeight} x2={viewWidth} y2={chartHeight} stroke="currentColor" strokeOpacity={0.2} strokeWidth={1.5} />

                {/* Bars */}
                {data.map((point, i) => {
                    const barH = maxValue > 0 ? Math.max(6, (point.total / maxValue) * chartHeight) : 6;
                    const x = i * (barWidth + gapPx);
                    const y = chartHeight - barH;
                    const isHovered = hoveredIndex === i;

                    return (
                        <g
                            key={point.month}
                            onMouseEnter={() => setHoveredIndex(i)}
                            onMouseLeave={() => setHoveredIndex(null)}
                            style={{ cursor: 'pointer' }}
                        >
                            {/* Background pillar slot for depth */}
                            <rect
                                x={x}
                                y={0}
                                width={barWidth}
                                height={chartHeight}
                                rx={6}
                                fill="currentColor"
                                fillOpacity={isHovered ? 0.06 : 0.02}
                                style={{ transition: 'fill-opacity 0.2s ease' }}
                            />

                            {/* Bar with rounded top and vibrant gradient */}
                            <rect
                                x={x}
                                y={y}
                                width={barWidth}
                                height={barH}
                                rx={6}
                                fill={isHovered ? 'url(#barGradientActive)' : 'url(#barGradientNormal)'}
                                filter={isHovered ? 'url(#barGlow)' : undefined}
                                style={{
                                    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                                }}
                            />

                            {/* Value label on top of bar */}
                            {point.total > 0 && (
                                <text
                                    x={x + barWidth / 2}
                                    y={Math.max(y - 6, 12)}
                                    textAnchor="middle"
                                    fontSize={10}
                                    fontWeight="700"
                                    fill={isHovered ? '#38bdf8' : 'currentColor'}
                                    fillOpacity={isHovered ? 1 : 0.75}
                                >
                                    {point.total}
                                </text>
                            )}

                            {/* Tooltip on hover */}
                            {isHovered && (
                                <g>
                                    <rect
                                        x={Math.min(Math.max(x + barWidth / 2 - 40, 4), viewWidth - 84)}
                                        y={Math.max(y - 34, 4)}
                                        width={80}
                                        height={24}
                                        rx={6}
                                        fill="#0f172a"
                                        stroke="#38bdf8"
                                        strokeWidth={1}
                                        filter="drop-shadow(0 4px 6px rgba(0,0,0,0.4))"
                                    />
                                    <text
                                        x={Math.min(Math.max(x + barWidth / 2, 44), viewWidth - 44)}
                                        y={Math.max(y - 18, 20)}
                                        textAnchor="middle"
                                        fontSize={10}
                                        fontWeight="700"
                                        fill="#ffffff"
                                    >
                                        {point.total} {point.total === 1 ? 'sign-up' : 'sign-ups'}
                                    </text>
                                </g>
                            )}

                            {/* X-axis Month label */}
                            <text
                                x={x + barWidth / 2}
                                y={chartHeight + 18}
                                textAnchor="middle"
                                fontSize={11}
                                fill={isHovered ? '#38bdf8' : 'currentColor'}
                                fillOpacity={isHovered ? 1 : 0.6}
                                fontWeight={isHovered ? 700 : 500}
                            >
                                {point.label}
                            </text>
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

function exportCsv(
    summary: ReportsProps['summary'],
    growth: RegistrationGrowthPoint[],
    departments: DepartmentCount[],
    yearLevels: YearLevelCount[],
    categories: EventCategoryCount[],
    orgs: TopOrganization[],
    events: RecentEventPerformance[],
) {
    const rows: string[][] = [];

    // Decorative top header block
    rows.push(['========================================================================================']);
    rows.push(['CSPC EVENTHUB - PLATFORM MANAGEMENT INFORMATION SYSTEM']);
    rows.push(['EXECUTIVE REPORTS & ANALYTICS DOSSIER']);
    rows.push([`Generated On: ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`]);
    rows.push(['========================================================================================']);
    rows.push([]);

    rows.push(['========================================================================================']);
    rows.push(['1. SYSTEM METRICS & PERFORMANCE OVERVIEW']);
    rows.push(['========================================================================================']);
    rows.push(['Core Metric Indicator', 'Value / Count', 'Operational Status / Notes']);
    rows.push(['Total Students Enrolled', String(summary.total_students), `${summary.student_profile_completion_rate}% Profiles Completed`]);
    rows.push(['Total Organizations', String(summary.total_organizations), `${summary.approved_organizations} Approved · ${summary.pending_organizations} Pending · ${summary.suspended_organizations} Suspended`]);
    rows.push(['Active Organizations Rate', `${summary.active_orgs_rate}%`, 'Percentage of approved orgs with published events']);
    rows.push(['Total Campus Events Created', String(summary.total_events), 'Platform-wide event count']);
    rows.push(['Total Event Sign-ups', String(summary.total_registrations), `${summary.confirmed_registrations} Confirmed · ${summary.waitlisted_registrations} Waitlisted · ${summary.cancelled_registrations} Cancelled`]);
    rows.push(['Fee-Confirmed Registrations', String(summary.paid_registrations), 'Transactions marked as paid']);
    rows.push(['Total Recorded Check-ins', String(summary.total_check_ins), `${summary.distinct_attendees} Unique student participants`]);
    rows.push(['Platform Attendance Rate', `${summary.avg_participation_rate}%`, 'Average participation across all events']);
    rows.push(['Digital Certificates Issued', String(summary.total_certificates), 'Credentials generated for attendees']);
    rows.push(['Feedback Evaluations Submitted', String(summary.total_evaluations), 'Completed feedback questionnaires']);
    rows.push(['Overall Satisfaction Rating', summary.average_rating !== null ? `${summary.average_rating} / 5.0` : 'No ratings yet', 'Average student satisfaction rating']);
    rows.push([]);

    rows.push(['========================================================================================']);
    rows.push(['2. REGISTRATION GROWTH TREND (LAST 6 MONTHS)']);
    rows.push(['========================================================================================']);
    rows.push(['Month Label', 'Calendar Month', 'Total Registrations']);
    growth.forEach((p) => rows.push([p.label, p.month, String(p.total)]));
    rows.push([]);

    rows.push(['========================================================================================']);
    rows.push(['3. STUDENT POPULATION BY DEPARTMENT']);
    rows.push(['========================================================================================']);
    rows.push(['Department / College', 'Registered Students Count', 'Percentage of Total']);
    const totalStudents = Math.max(1, summary.total_students);
    departments.forEach((d) => {
        const pct = Math.round((d.total / totalStudents) * 100);
        rows.push([d.department, String(d.total), `${pct}%`]);
    });
    rows.push([]);

    rows.push(['========================================================================================']);
    rows.push(['4. STUDENT POPULATION BY YEAR LEVEL']);
    rows.push(['========================================================================================']);
    rows.push(['Year Level Classification', 'Students Count', 'Percentage of Total']);
    yearLevels.forEach((y) => {
        const pct = Math.round((y.total / totalStudents) * 100);
        const label = y.year_level ? `${y.year_level} Year` : 'Unassigned';
        rows.push([label, String(y.total), `${pct}%`]);
    });
    rows.push([]);

    rows.push(['========================================================================================']);
    rows.push(['5. EVENTS DISTRIBUTION BY CATEGORY']);
    rows.push(['========================================================================================']);
    rows.push(['Event Category', 'Total Events Hosted', 'Percentage of Total Events']);
    const totalEvents = Math.max(1, summary.total_events);
    categories.forEach((c) => {
        const pct = Math.round((c.total / totalEvents) * 100);
        rows.push([c.category, String(c.total), `${pct}%`]);
    });
    rows.push([]);

    rows.push(['========================================================================================']);
    rows.push(['6. TOP PERFORMING ORGANIZATIONS']);
    rows.push(['========================================================================================']);
    rows.push(['Rank', 'Organization Name', 'Total Events Hosted', 'Total Sign-ups Generated']);
    orgs.forEach((o, i) => rows.push([`#${i + 1}`, o.name, String(o.events_count), String(o.registrations_count)]));
    rows.push([]);

    rows.push(['========================================================================================']);
    rows.push(['7. RECENT CAMPUS EVENTS PERFORMANCE & ENGAGEMENT']);
    rows.push(['========================================================================================']);
    rows.push(['Event ID', 'Event Title', 'Category', 'Host Organization', 'Status', 'Event Schedule', 'Total Sign-ups', 'Confirmed', 'Actual Attendance', 'Turnout Rate (%)']);
    events.forEach((e) => {
        rows.push([
            `#${e.id}`,
            e.title,
            e.category,
            e.organization_name,
            e.status.toUpperCase(),
            e.start_datetime ? new Date(e.start_datetime).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'TBA',
            String(e.registrations_count),
            String(e.confirmed_count),
            String(e.attendances_count),
            `${e.attendance_rate}%`,
        ]);
    });

    const csv = rows
        .map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cspc-eventhub-admin-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

export default function AdminReports({
    summary,
    eventsByStatus,
    eventsByCategory,
    registrationGrowth,
    studentsByDepartment,
    studentsByYearLevel,
    topOrganizations,
    recentEventPerformance,
}: ReportsProps) {
    const maxRegistrations = Math.max(...registrationGrowth.map((p) => p.total), 1);
    const maxDeptTotal = Math.max(...studentsByDepartment.map((d) => d.total), 1);
    const maxCategoryTotal = Math.max(...eventsByCategory.map((c) => c.total), 1);
    const maxYearTotal = Math.max(...studentsByYearLevel.map((y) => y.total), 1);

    const primaryMetrics = [
        {
            label: 'Total Students',
            value: summary.total_students,
            sub: `${summary.student_profile_completion_rate}% completed profile`,
            Icon: Users,
            color: 'text-blue-500',
            bg: 'bg-blue-500/10',
        },
        {
            label: 'Organizations',
            value: summary.total_organizations,
            sub: `${summary.approved_organizations} approved • ${summary.pending_organizations} pending`,
            Icon: Building2,
            color: 'text-purple-500',
            bg: 'bg-purple-500/10',
        },
        {
            label: 'Total Events',
            value: summary.total_events,
            sub: `${eventsByStatus.find((s) => s.status === 'ongoing')?.total ?? 0} active now`,
            Icon: Calendar,
            color: 'text-emerald-500',
            bg: 'bg-emerald-500/10',
        },
        {
            label: 'Registrations',
            value: summary.total_registrations,
            sub: `${summary.confirmed_registrations} confirmed • ${summary.waitlisted_registrations} waitlisted`,
            Icon: FileText,
            color: 'text-orange-500',
            bg: 'bg-orange-500/10',
        },
        {
            label: 'Attendance Rate',
            value: `${summary.avg_participation_rate}%`,
            sub: `${summary.total_check_ins} check-ins recorded`,
            Icon: Activity,
            color: 'text-rose-500',
            bg: 'bg-rose-500/10',
        },
        {
            label: 'Satisfaction Rating',
            value: summary.average_rating !== null ? `${summary.average_rating} / 5.0` : 'N/A',
            sub: `${summary.total_evaluations} evaluations submitted`,
            Icon: Star,
            color: 'text-amber-500',
            bg: 'bg-amber-500/10',
        },
    ];

    const secondaryStats = [
        {
            label: 'Certificates Issued',
            value: summary.total_certificates,
            desc: 'Digital certificates generated',
            Icon: Award,
        },
        {
            label: 'Distinct Attendees',
            value: summary.distinct_attendees,
            desc: 'Unique student participants',
            Icon: BadgeCheck,
        },
        {
            label: 'Paid Registrations',
            value: summary.paid_registrations,
            desc: 'Fee confirmed transactions',
            Icon: CheckCircle2,
        },
        {
            label: 'Active Orgs Rate',
            value: `${summary.active_orgs_rate}%`,
            desc: 'Orgs with published events',
            Icon: PieChart,
        },
    ];

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'published':
                return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20 capitalize">Published</Badge>;
            case 'ongoing':
                return <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 capitalize animate-pulse">Ongoing</Badge>;
            case 'completed':
                return <Badge className="bg-slate-500/10 text-slate-600 border-slate-500/20 capitalize">Completed</Badge>;
            case 'draft':
                return <Badge variant="outline" className="capitalize">Draft</Badge>;
            case 'cancelled':
                return <Badge variant="destructive" className="capitalize">Cancelled</Badge>;
            default:
                return <Badge variant="outline" className="capitalize">{status}</Badge>;
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Admin Reports & Analytics" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Reports &amp; Analytics</h1>
                        <p className="text-muted-foreground text-sm">
                            Platform-wide data analysis, student engagement, event performance, and operational metrics.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            asChild
                            variant="outline"
                            className="rounded-xl gap-2 shadow-xs"
                        >
                            <a href="/admin/reports/export.pdf" download>
                                <FileText className="h-4 w-4 text-rose-500" /> Export PDF Dossier
                            </a>
                        </Button>
                        <Button
                            className="rounded-xl gap-2 shadow-lg shadow-primary/20"
                            onClick={() =>
                                exportCsv(
                                    summary,
                                    registrationGrowth,
                                    studentsByDepartment,
                                    studentsByYearLevel,
                                    eventsByCategory,
                                    topOrganizations,
                                    recentEventPerformance,
                                )
                            }
                        >
                            <Download className="h-4 w-4 text-emerald-300" /> Export CSV Spreadsheet
                        </Button>
                    </div>
                </div>

                {/* Primary KPI stat cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                    {primaryMetrics.map((card) => (
                        <Card key={card.label} className="border-border shadow-sm flex flex-col justify-between">
                            <CardContent className="p-4 flex flex-col gap-2">
                                <div className="flex items-center justify-between">
                                    <div className={`p-2 rounded-xl w-fit ${card.bg}`}>
                                        <card.Icon className={`h-4 w-4 ${card.color}`} />
                                    </div>
                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                                        Platform
                                    </span>
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-muted-foreground">{card.label}</p>
                                    <p className="text-2xl font-black mt-0.5 tracking-tight">{card.value}</p>
                                </div>
                                <p className="text-[11px] text-muted-foreground leading-tight">{card.sub}</p>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {/* Secondary Quick Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {secondaryStats.map((stat) => (
                        <div key={stat.label} className="bg-card border rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
                            <div className="p-2.5 rounded-xl bg-muted/60 text-muted-foreground shrink-0">
                                <stat.Icon className="h-5 w-5 text-primary" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs text-muted-foreground font-medium truncate">{stat.label}</p>
                                <p className="text-lg font-bold tracking-tight">{stat.value}</p>
                                <p className="text-[10px] text-muted-foreground/80 truncate">{stat.desc}</p>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Charts & Status Breakdown Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left 2 cols: Registration Growth & Category Breakdown */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Registration Growth SVG Chart */}
                        <Card className="border-border shadow-sm overflow-hidden">
                            <CardHeader className="bg-muted/30 border-b py-4 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <TrendingUp className="h-4 w-4 text-primary" /> Registration Growth
                                    </CardTitle>
                                    <CardDescription className="text-xs mt-0.5">
                                        Monthly trend of student event sign-ups across all organizations
                                    </CardDescription>
                                </div>
                                <Badge variant="outline" className="text-[10px]">
                                    Last 6 Months
                                </Badge>
                            </CardHeader>
                            <CardContent className="p-6">
                                {registrationGrowth.some((p) => p.total > 0) ? (
                                    <SvgBarChart data={registrationGrowth} maxValue={maxRegistrations} />
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-40 text-muted-foreground gap-2">
                                        <BarChart3 className="h-10 w-10 opacity-20" />
                                        <p className="text-sm">No registration data recorded in the last 6 months.</p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Events by Category & Status Pills */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Events by Category */}
                            <Card className="border-border shadow-sm">
                                <CardHeader className="border-b py-3.5">
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <Layers className="h-4 w-4 text-primary" /> Events by Category
                                    </CardTitle>
                                    <CardDescription className="text-xs">Distribution across event types</CardDescription>
                                </CardHeader>
                                <CardContent className="p-5 space-y-3">
                                    {eventsByCategory.length > 0 ? (
                                        eventsByCategory.map((cat, i) => {
                                            const pct = Math.max(5, Math.round((cat.total / maxCategoryTotal) * 100));
                                            const colorClass = CATEGORY_COLORS[i % CATEGORY_COLORS.length];
                                            return (
                                                <div key={cat.category} className="space-y-1">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="font-semibold capitalize">{cat.category}</span>
                                                        <span className="text-muted-foreground font-bold tabular-nums">
                                                            {cat.total} {cat.total === 1 ? 'event' : 'events'}
                                                        </span>
                                                    </div>
                                                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full ${colorClass} transition-all duration-700`}
                                                            style={{ width: `${pct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <p className="text-xs text-muted-foreground text-center py-4">No events categorized yet.</p>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Event Lifecycle Status */}
                            <Card className="border-border shadow-sm flex flex-col justify-between">
                                <CardHeader className="border-b py-3.5">
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <Clock className="h-4 w-4 text-primary" /> Event Lifecycle
                                    </CardTitle>
                                    <CardDescription className="text-xs">Current state of platform events</CardDescription>
                                </CardHeader>
                                <CardContent className="p-5">
                                    <div className="grid grid-cols-2 gap-2.5">
                                        {eventsByStatus.map((st) => (
                                            <div key={st.status} className="bg-muted/40 rounded-xl p-3 border border-border/60">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-medium text-muted-foreground capitalize">
                                                        {st.label}
                                                    </span>
                                                    {st.status === 'ongoing' && (
                                                        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                                                    )}
                                                </div>
                                                <p className="text-xl font-black mt-1 tabular-nums">{st.total}</p>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground">
                                        <span>Total Events Managed</span>
                                        <span className="font-bold text-foreground">{summary.total_events}</span>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>

                    {/* Right col: Top Organizations Leaderboard */}
                    <div className="space-y-6">
                        <Card className="border-border shadow-sm h-full flex flex-col">
                            <CardHeader className="border-b py-4">
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Trophy className="h-5 w-5 text-yellow-500" /> Top Organizations
                                </CardTitle>
                                <CardDescription>Recognized organizations by events and signups</CardDescription>
                            </CardHeader>
                            <CardContent className="p-0 flex-1 divide-y divide-border/50">
                                {topOrganizations.length > 0 ? (
                                    topOrganizations.map((org, i) => {
                                        const rankStyle = RANK_STYLES[i] ?? { bg: 'bg-muted text-muted-foreground', Icon: Medal };
                                        const RankIcon = rankStyle.Icon;
                                        const maxEvents = topOrganizations[0]?.events_count ?? 1;
                                        const pct = Math.max(6, Math.round((org.events_count / maxEvents) * 100));

                                        return (
                                            <div key={org.id} className="p-4 space-y-2 hover:bg-muted/30 transition-colors">
                                                <div className="flex items-center gap-3">
                                                    <div className={`p-1.5 rounded-lg shrink-0 ${rankStyle.bg}`}>
                                                        <RankIcon className="h-3.5 w-3.5" />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-sm font-bold truncate">{org.name}</p>
                                                        <p className="text-[11px] text-muted-foreground">
                                                            {org.registrations_count} total {org.registrations_count === 1 ? 'signup' : 'signups'}
                                                        </p>
                                                    </div>
                                                    <Badge variant="outline" className="text-[11px] shrink-0 tabular-nums">
                                                        {org.events_count} {org.events_count === 1 ? 'event' : 'events'}
                                                    </Badge>
                                                </div>
                                                <div className="h-1.5 rounded-full bg-muted overflow-hidden ml-8">
                                                    <div
                                                        className="h-full rounded-full bg-primary/60 transition-all duration-700"
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })
                                ) : (
                                    <p className="p-6 text-sm text-muted-foreground text-center">No active organizations recorded.</p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>

                {/* Demographics: Department and Year Level Breakdown */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Students by Department */}
                    <Card className="border-border shadow-sm">
                        <CardHeader className="border-b py-4">
                            <CardTitle className="text-sm flex items-center gap-2">
                                <Users className="h-4 w-4 text-primary" /> Students by Department
                            </CardTitle>
                            <CardDescription>Academic colleges distribution of registered students.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-6 space-y-4">
                            {studentsByDepartment.length > 0 ? (
                                studentsByDepartment.map((row, i) => {
                                    const pct = Math.max(4, Math.round((row.total / maxDeptTotal) * 100));
                                    const colorClass = DEPT_COLORS[i % DEPT_COLORS.length];
                                    return (
                                        <div key={row.department} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-semibold truncate max-w-[240px]">{row.department}</span>
                                                <span className="text-muted-foreground font-bold tabular-nums">
                                                    {row.total} ({Math.round((row.total / Math.max(1, summary.total_students)) * 100)}%)
                                                </span>
                                            </div>
                                            <div className="h-2 rounded-full bg-muted overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${colorClass} transition-all duration-700`}
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <p className="text-sm text-muted-foreground text-center py-6">No department data recorded.</p>
                            )}
                        </CardContent>
                    </Card>

                    {/* Students by Year Level */}
                    <Card className="border-border shadow-sm">
                        <CardHeader className="border-b py-4">
                            <CardTitle className="text-sm flex items-center gap-2">
                                <GraduationCap className="h-4 w-4 text-primary" /> Students by Year Level
                            </CardTitle>
                            <CardDescription>Student year classification across all active accounts.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-6 space-y-4">
                            {studentsByYearLevel.length > 0 ? (
                                studentsByYearLevel.map((row, i) => {
                                    const pct = Math.max(4, Math.round((row.total / maxYearTotal) * 100));
                                    const colorClass = DEPT_COLORS[(i + 3) % DEPT_COLORS.length];
                                    const label = row.year_level ? `${row.year_level} Year` : 'Unspecified';
                                    return (
                                        <div key={row.year_level || 'unspecified'} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-semibold">{label}</span>
                                                <span className="text-muted-foreground font-bold tabular-nums">{row.total}</span>
                                            </div>
                                            <div className="h-2 rounded-full bg-muted overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${colorClass} transition-all duration-700`}
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <p className="text-sm text-muted-foreground text-center py-6">No year level data recorded.</p>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Recent Event Performance & Engagement Table */}
                <Card className="border-border shadow-sm overflow-hidden">
                    <CardHeader className="border-b py-4 flex flex-row items-center justify-between">
                        <div>
                            <CardTitle className="text-md flex items-center gap-2">
                                <BarChart3 className="h-5 w-5 text-primary" /> Event Performance &amp; Engagement
                            </CardTitle>
                            <CardDescription className="text-xs mt-0.5">
                                Real-time operational status, registrations, and check-in rates across campus events
                            </CardDescription>
                        </div>
                        <Link href="/admin/events">
                            <Button variant="ghost" size="sm" className="text-xs gap-1.5">
                                View all events <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                        </Link>
                    </CardHeader>
                    <CardContent className="p-0">
                        {recentEventPerformance.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wider border-b">
                                        <tr>
                                            <th className="px-5 py-3.5 font-semibold">Event</th>
                                            <th className="px-4 py-3.5 font-semibold">Organizer</th>
                                            <th className="px-4 py-3.5 font-semibold">Status</th>
                                            <th className="px-4 py-3.5 font-semibold">Schedule</th>
                                            <th className="px-4 py-3.5 font-semibold text-center">Registrations</th>
                                            <th className="px-4 py-3.5 font-semibold text-center">Attendance</th>
                                            <th className="px-4 py-3.5 font-semibold text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {recentEventPerformance.map((event) => (
                                            <tr key={event.id} className="hover:bg-muted/30 transition-colors">
                                                <td className="px-5 py-4 max-w-xs">
                                                    <div className="font-semibold text-foreground truncate">{event.title}</div>
                                                    <div className="text-xs text-muted-foreground capitalize">{event.category}</div>
                                                </td>
                                                <td className="px-4 py-4 text-xs font-medium text-foreground">
                                                    {event.organization_name}
                                                </td>
                                                <td className="px-4 py-4">{getStatusBadge(event.status)}</td>
                                                <td className="px-4 py-4 text-xs text-muted-foreground">
                                                    {event.start_datetime ? (
                                                        <span>{new Date(event.start_datetime).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                                                    ) : (
                                                        <span>TBA</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-4 text-center">
                                                    <div className="font-bold tabular-nums text-foreground">{event.registrations_count}</div>
                                                    <div className="text-[10px] text-muted-foreground">({event.confirmed_count} confirmed)</div>
                                                </td>
                                                <td className="px-4 py-4 text-center">
                                                    <div className="font-bold tabular-nums text-foreground">{event.attendances_count}</div>
                                                    <div className="text-[10px] text-muted-foreground font-semibold">
                                                        {event.attendance_rate}% rate
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4 text-right">
                                                    <Link href={`/admin/events/${event.id}`}>
                                                        <Button variant="outline" size="sm" className="h-8 text-xs gap-1">
                                                            Details <ExternalLink className="h-3 w-3 opacity-60" />
                                                        </Button>
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="p-8 text-center text-muted-foreground flex flex-col items-center gap-2">
                                <AlertCircle className="h-8 w-8 opacity-30" />
                                <p className="text-sm">No campus events have been created yet.</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
