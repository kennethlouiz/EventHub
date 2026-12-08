import { Head, Link, router } from '@inertiajs/react';
import {
    BarChart3,
    TrendingUp,
    Users,
    Calendar,
    Download,
    FileText,
    PieChart,
    Building2,
    Trophy,
    Medal,
    Star,
    Clock,
    Layers,
    GraduationCap,
    ExternalLink,
    AlertCircle,
} from 'lucide-react';
import { useState } from 'react';

import { DataTableShell } from '@/components/layout/data-table-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useDepartmentCatalog } from '@/hooks/use-academic-catalog';
import AppLayout from '@/layouts/app-layout';
import { reports as adminReports } from '@/routes/admin';
import { pdf as exportReportPdf } from '@/routes/admin/reports/export';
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
    code: string;
    label: string;
    total: number;
}

interface GrowthFilter {
    range: string;
    label: string;
    from: string;
    to: string;
    status: string;
    show_year: boolean;
}

interface LabeledCount {
    label: string;
    total: number;
}

interface TopEvent {
    id: number;
    title: string;
    organization_name: string;
    registrations_count: number;
    max_participants: number | null;
    fill_rate: number | null;
}

interface CompetitionOverview {
    sport_events: number;
    sport_teams: number;
    cultural_events: number;
    cultural_entries: number;
    finalized_cultural: number;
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
        total_check_ins: number;
        active_orgs_rate: number;
        total_evaluations: number;
        average_rating: number | null;
    };
    eventsByStatus: EventStatusCount[];
    eventsByCategory: EventCategoryCount[];
    registrationGrowth: RegistrationGrowthPoint[];
    growthFilter: GrowthFilter;
    studentGrowth: RegistrationGrowthPoint[];
    registrationsByStatus: { status: string; label: string; total: number }[];
    registrationsByDepartment: DepartmentCount[];
    topEvents: TopEvent[];
    competitionOverview: CompetitionOverview;
    ratingDistribution: { rating: number; total: number }[];
    organizationBreakdown: { statuses: LabeledCount[]; affiliations: LabeledCount[] };
    studentsByDepartment: DepartmentCount[];
    studentsByYearLevel: YearLevelCount[];
    topOrganizations: TopOrganization[];
    recentEventPerformance: RecentEventPerformance[];
}

const YEAR_COLORS = ['bg-blue-500', 'bg-purple-500', 'bg-emerald-500', 'bg-orange-500', 'bg-rose-500', 'bg-cyan-500'];

const GROWTH_RANGES = [
    { value: '3m', label: 'Last 3 months' },
    { value: '6m', label: 'Last 6 months' },
    { value: '12m', label: 'Last 12 months' },
    { value: 'year', label: 'This year' },
    { value: 'all', label: 'All time' },
    { value: 'custom', label: 'Custom range' },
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
    const gapPx = barCount > 14 ? 4 : 14;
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
                            {point.total > 0 && barCount <= 14 && (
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
                                fontSize={barCount > 14 ? 7 : 11}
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

function csvSection(rows: string[][], title: string, header: string[]) {
    rows.push(['========================================================================================']);
    rows.push([title]);
    rows.push(['========================================================================================']);
    rows.push(header);
}

function exportCsv(props: ReportsProps) {
    const {
        summary,
        registrationGrowth,
        growthFilter,
        studentGrowth,
        registrationsByStatus,
        registrationsByDepartment,
        topEvents,
        competitionOverview,
        ratingDistribution,
        organizationBreakdown,
        studentsByDepartment,
        studentsByYearLevel,
        eventsByCategory,
        topOrganizations,
        recentEventPerformance,
    } = props;
    const rows: string[][] = [];
    const generated = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

    rows.push(['CSPC EVENTHUB - PLATFORM REPORTS & ANALYTICS']);
    rows.push([`Generated On: ${generated}`]);
    rows.push([]);

    csvSection(rows, '1. SYSTEM METRICS OVERVIEW', ['Metric', 'Value / Count', 'Notes']);
    rows.push(['Total Students', String(summary.total_students), `${summary.student_profile_completion_rate}% profiles completed`]);
    rows.push(['Total Organizations', String(summary.total_organizations), `${summary.approved_organizations} approved, ${summary.pending_organizations} pending, ${summary.suspended_organizations} suspended`]);
    rows.push(['Active Organizations Rate', `${summary.active_orgs_rate}%`, 'Approved organizations with events']);
    rows.push(['Total Events', String(summary.total_events), 'Platform-wide event count']);
    rows.push(['Total Registrations', String(summary.total_registrations), `${summary.confirmed_registrations} confirmed, ${summary.waitlisted_registrations} waitlisted, ${summary.cancelled_registrations} cancelled`]);
    rows.push(['Evaluations Submitted', String(summary.total_evaluations), 'Completed feedback forms']);
    rows.push(['Satisfaction Rating', summary.average_rating !== null ? `${summary.average_rating} / 5.0` : 'No ratings yet', 'Average rating']);
    rows.push([]);

    csvSection(rows, `2. REGISTRATION GROWTH (${growthFilter.label.toUpperCase()})`, ['Month', 'Calendar Month', 'Registrations']);
    registrationGrowth.forEach((p) => rows.push([p.label, p.month, String(p.total)]));
    rows.push([]);

    csvSection(rows, `3. NEW STUDENT ACCOUNTS (${growthFilter.range === 'custom' ? `${growthFilter.from} to ${growthFilter.to}` : growthFilter.label.toUpperCase()})`, ['Month', 'Calendar Month', 'New Students']);
    studentGrowth.forEach((p) => rows.push([p.label, p.month, String(p.total)]));
    rows.push([]);

    csvSection(rows, '4. REGISTRATIONS BY STATUS', ['Status', 'Total']);
    registrationsByStatus.forEach((r) => rows.push([r.label, String(r.total)]));
    rows.push([]);

    csvSection(rows, '5. REGISTRATIONS BY DEPARTMENT', ['Department', 'Code', 'Registrations']);
    registrationsByDepartment.forEach((r) => rows.push([r.label, r.code, String(r.total)]));
    rows.push([]);

    csvSection(rows, '6. STUDENTS BY DEPARTMENT', ['Department', 'Code', 'Students', 'Share']);
    const totalStudents = Math.max(1, summary.total_students);
    studentsByDepartment.forEach((d) =>
        rows.push([d.label, d.code, String(d.total), `${Math.round((d.total / totalStudents) * 100)}%`]),
    );
    rows.push([]);

    csvSection(rows, '7. STUDENTS BY YEAR LEVEL', ['Year Level', 'Students', 'Share']);
    studentsByYearLevel.forEach((y) =>
        rows.push([
            y.year_level ? `${y.year_level} Year` : 'Unassigned',
            String(y.total),
            `${Math.round((y.total / totalStudents) * 100)}%`,
        ]),
    );
    rows.push([]);

    csvSection(rows, '8. EVENTS BY CATEGORY', ['Category', 'Events', 'Share']);
    const totalEvents = Math.max(1, summary.total_events);
    eventsByCategory.forEach((c) =>
        rows.push([c.category, String(c.total), `${Math.round((c.total / totalEvents) * 100)}%`]),
    );
    rows.push([]);

    csvSection(rows, '9. COMPETITIONS OVERVIEW', ['Item', 'Total']);
    rows.push(['Sport events', String(competitionOverview.sport_events)]);
    rows.push(['Sport teams', String(competitionOverview.sport_teams)]);
    rows.push(['Cultural events', String(competitionOverview.cultural_events)]);
    rows.push(['Cultural entries', String(competitionOverview.cultural_entries)]);
    rows.push(['Finalized cultural contests', String(competitionOverview.finalized_cultural)]);
    rows.push([]);

    csvSection(rows, '10. EVALUATION RATINGS', ['Rating', 'Answers']);
    ratingDistribution.forEach((r) => rows.push([`${r.rating} star`, String(r.total)]));
    rows.push([]);

    csvSection(rows, '11. ORGANIZATIONS', ['Group', 'Total']);
    organizationBreakdown.statuses.forEach((r) => rows.push([r.label, String(r.total)]));
    organizationBreakdown.affiliations.forEach((r) => rows.push([r.label, String(r.total)]));
    rows.push([]);

    csvSection(rows, '12. TOP EVENTS BY REGISTRATIONS', ['Event', 'Organizer', 'Registrations', 'Capacity', 'Fill Rate']);
    topEvents.forEach((e) =>
        rows.push([
            e.title,
            e.organization_name,
            String(e.registrations_count),
            e.max_participants !== null ? String(e.max_participants) : 'No limit',
            e.fill_rate !== null ? `${e.fill_rate}%` : 'N/A',
        ]),
    );
    rows.push([]);

    csvSection(rows, '13. TOP ORGANIZATIONS', ['Rank', 'Organization', 'Events', 'Sign-ups']);
    topOrganizations.forEach((o, i) =>
        rows.push([`#${i + 1}`, o.name, String(o.events_count), String(o.registrations_count)]),
    );
    rows.push([]);

    csvSection(rows, '14. RECENT EVENT PERFORMANCE', ['Event ID', 'Title', 'Category', 'Organizer', 'Status', 'Schedule', 'Sign-ups', 'Confirmed', 'Attendance', 'Turnout (%)']);
    recentEventPerformance.forEach((e) =>
        rows.push([
            `#${e.id}`,
            e.title,
            e.category,
            e.organization_name,
            e.status.toUpperCase(),
            e.start_datetime
                ? new Date(e.start_datetime).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                : 'TBA',
            String(e.registrations_count),
            String(e.confirmed_count),
            String(e.attendances_count),
            `${e.attendance_rate}%`,
        ]),
    );

    const csv = rows.map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cspc-eventhub-admin-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

function ProgressRow({ label, value, total, color, suffix }: { label: string; value: number; total: number; color: string; suffix?: string }) {
    const pct = total > 0 ? Math.max(value > 0 ? 4 : 0, Math.round((value / total) * 100)) : 0;

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
                <span className="font-semibold truncate max-w-[240px]">{label}</span>
                <span className="text-muted-foreground font-bold tabular-nums">
                    {value}
                    {suffix}
                </span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${pct}%`, backgroundColor: color }}
                />
            </div>
        </div>
    );
}

export default function AdminReports(props: ReportsProps) {
    const { getDepartmentHexColor } = useDepartmentCatalog();
    const {
        summary,
        eventsByStatus,
        eventsByCategory,
        registrationGrowth,
        growthFilter,
        studentGrowth,
        registrationsByStatus,
        registrationsByDepartment,
        topEvents,
        ratingDistribution,
        organizationBreakdown,
        studentsByDepartment,
        studentsByYearLevel,
        topOrganizations,
        recentEventPerformance,
    } = props;

    const [customFrom, setCustomFrom] = useState(growthFilter.from);
    const [customTo, setCustomTo] = useState(growthFilter.to);

    const applyGrowthFilter = (next: { range?: string; status?: string; from?: string; to?: string }) => {
        const range = next.range ?? growthFilter.range;
        const query: Record<string, string> = {
            growth_range: range,
            growth_status: next.status ?? growthFilter.status,
        };

        if (range === 'custom') {
            query.growth_from = next.from ?? customFrom;
            query.growth_to = next.to ?? customTo;
        }

        router.get(adminReports.url(), query, {
            only: ['registrationGrowth', 'studentGrowth', 'growthFilter'],
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const pdfQuery: Record<string, string> = { growth_range: growthFilter.range, growth_status: growthFilter.status };
    if (growthFilter.range === 'custom') {
        pdfQuery.growth_from = growthFilter.from;
        pdfQuery.growth_to = growthFilter.to;
    }

    const maxRegistrations = Math.max(...registrationGrowth.map((p) => p.total), 1);
    const maxStudentGrowth = Math.max(...studentGrowth.map((p) => p.total), 1);
    const maxCategoryTotal = Math.max(...eventsByCategory.map((c) => c.total), 1);
    const maxYearTotal = Math.max(...studentsByYearLevel.map((y) => y.total), 1);
    const maxDeptTotal = Math.max(...studentsByDepartment.map((d) => d.total), 1);
    const maxRegDeptTotal = Math.max(...registrationsByDepartment.map((d) => d.total), 1);
    const totalRatings = ratingDistribution.reduce((sum, r) => sum + r.total, 0);
    const growthTotal = registrationGrowth.reduce((sum, p) => sum + p.total, 0);
    const statusColors: Record<string, string> = { registered: '#10b981', waitlisted: '#f59e0b', cancelled: '#ef4444' };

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
            label: 'Active Orgs Rate',
            value: `%`,
            sub: 'Orgs with published events',
            Icon: PieChart,
            color: 'text-amber-500',
            bg: 'bg-amber-500/10',
        },    ];

    const secondaryStats = [
        {
            label: 'Satisfaction Rating',
            value: summary.average_rating !== null ? ` / 5.0` : 'N/A',
            desc: ` evaluations submitted`,
            Icon: Star,
        },    ];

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
                        <Button asChild variant="outline" className="rounded-xl gap-2 shadow-xs">
                            <a href={exportReportPdf.url({ query: pdfQuery })} download>
                                <FileText className="h-4 w-4 text-rose-500" /> Export PDF
                            </a>
                        </Button>
                        <Button
                            className="rounded-xl gap-2 shadow-lg shadow-primary/20"
                            onClick={() => exportCsv(props)}
                        >
                            <Download className="h-4 w-4 text-emerald-300" /> Export CSV
                        </Button>
                    </div>
                </div>

                {/* Primary KPI stat cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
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
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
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
                    <div className="lg:col-span-2 space-y-6">
                        {/* Registration Growth */}
                        <Card className="border-border shadow-sm overflow-hidden">
                            <CardHeader className="bg-muted/30 border-b py-4 space-y-3">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <CardTitle className="text-sm flex items-center gap-2">
                                            <TrendingUp className="h-4 w-4 text-primary" /> Registration Growth
                                        </CardTitle>
                                        <CardDescription className="text-xs mt-0.5">
                                            {growthFilter.label}: {growthTotal} {growthTotal === 1 ? 'sign-up' : 'sign-ups'} across all organizations
                                        </CardDescription>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <select
                                            aria-label="Growth range"
                                            className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                                            value={growthFilter.range}
                                            onChange={(e) => applyGrowthFilter({ range: e.target.value })}
                                        >
                                            {GROWTH_RANGES.map((r) => (
                                                <option key={r.value} value={r.value}>
                                                    {r.label}
                                                </option>
                                            ))}
                                        </select>
                                        <select
                                            aria-label="Registration status"
                                            className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                                            value={growthFilter.status}
                                            onChange={(e) => applyGrowthFilter({ status: e.target.value })}
                                        >
                                            <option value="all">All registrations</option>
                                            <option value="confirmed">Confirmed only</option>
                                        </select>
                                    </div>
                                </div>
                                {growthFilter.range === 'custom' && (
                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                        <input
                                            type="date"
                                            aria-label="From date"
                                            className="h-8 rounded-lg border border-input bg-background px-2"
                                            value={customFrom}
                                            onChange={(e) => setCustomFrom(e.target.value)}
                                        />
                                        <span className="text-muted-foreground">to</span>
                                        <input
                                            type="date"
                                            aria-label="To date"
                                            className="h-8 rounded-lg border border-input bg-background px-2"
                                            value={customTo}
                                            onChange={(e) => setCustomTo(e.target.value)}
                                        />
                                        <Button
                                            size="sm"
                                            className="h-8 rounded-lg text-xs"
                                            onClick={() => applyGrowthFilter({ from: customFrom, to: customTo })}
                                        >
                                            Apply
                                        </Button>
                                    </div>
                                )}
                            </CardHeader>
                            <CardContent className="p-6">
                                {registrationGrowth.some((p) => p.total > 0) ? (
                                    <SvgBarChart data={registrationGrowth} maxValue={maxRegistrations} />
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-40 text-muted-foreground gap-2">
                                        <BarChart3 className="h-10 w-10 opacity-20" />
                                        <p className="text-sm">No registration data recorded for this range.</p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* New Student Accounts */}
                        <Card className="border-border shadow-sm overflow-hidden">
                            <CardHeader className="border-b py-3.5">
                                <CardTitle className="text-sm flex items-center gap-2">
                                    <Users className="h-4 w-4 text-primary" /> New Student Accounts
                                </CardTitle>
                                <CardDescription className="text-xs">Student sign-ups per month ({growthFilter.label})</CardDescription>
                            </CardHeader>
                            <CardContent className="p-6">
                                {studentGrowth.some((p) => p.total > 0) ? (
                                    <SvgBarChart data={studentGrowth} maxValue={maxStudentGrowth} />
                                ) : (
                                    <p className="text-xs text-muted-foreground text-center py-6">No new student accounts in this range.</p>
                                )}
                            </CardContent>
                        </Card>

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
                                                    <span className="text-xs font-medium text-muted-foreground capitalize">{st.label}</span>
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

                    {/* Right col */}
                    <div className="space-y-6">
                        <Card className="border-border shadow-sm flex flex-col">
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

                        {/* Organizations breakdown */}
                        <Card className="border-border shadow-sm">
                            <CardHeader className="border-b py-3.5">
                                <CardTitle className="text-sm flex items-center gap-2">
                                    <Building2 className="h-4 w-4 text-primary" /> Organization Mix
                                </CardTitle>
                                <CardDescription className="text-xs">By status and affiliation</CardDescription>
                            </CardHeader>
                            <CardContent className="p-5 space-y-2">
                                {[...organizationBreakdown.statuses, ...organizationBreakdown.affiliations].map((row) => (
                                    <div key={row.label} className="flex items-center justify-between text-xs">
                                        <span className="text-muted-foreground">{row.label}</span>
                                        <span className="font-bold tabular-nums">{row.total}</span>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>

                        {/* Ratings */}
                        <Card className="border-border shadow-sm">
                            <CardHeader className="border-b py-3.5">
                                <CardTitle className="text-sm flex items-center gap-2">
                                    <Star className="h-4 w-4 text-amber-500" /> Evaluation Ratings
                                </CardTitle>
                                <CardDescription className="text-xs">Distribution of rating answers</CardDescription>
                            </CardHeader>
                            <CardContent className="p-5 space-y-3">
                                {totalRatings > 0 ? (
                                    ratingDistribution.map((r) => (
                                        <ProgressRow
                                            key={r.rating}
                                            label={`${r.rating} star`}
                                            value={r.total}
                                            total={totalRatings}
                                            color="#f59e0b"
                                        />
                                    ))
                                ) : (
                                    <p className="text-xs text-muted-foreground text-center py-4">No ratings submitted yet.</p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>

                {/* Registrations by status and department */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card className="border-border shadow-sm">
                        <CardHeader className="border-b py-4">
                            <CardTitle className="text-sm flex items-center gap-2">
                                <FileText className="h-4 w-4 text-primary" /> Registrations by Status
                            </CardTitle>
                            <CardDescription>Confirmed, waitlisted and cancelled sign-ups.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-6 space-y-4">
                            {registrationsByStatus.map((row) => (
                                <ProgressRow
                                    key={row.status}
                                    label={row.label}
                                    value={row.total}
                                    total={Math.max(1, summary.total_registrations)}
                                    color={statusColors[row.status] ?? '#3b82f6'}
                                    suffix={` (${Math.round((row.total / Math.max(1, summary.total_registrations)) * 100)}%)`}
                                />
                            ))}
                        </CardContent>
                    </Card>

                    <Card className="border-border shadow-sm">
                        <CardHeader className="border-b py-4">
                            <CardTitle className="text-sm flex items-center gap-2">
                                <Building2 className="h-4 w-4 text-primary" /> Registrations by Department
                            </CardTitle>
                            <CardDescription>Which colleges are joining events.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-6 space-y-4">
                            {registrationsByDepartment.length > 0 ? (
                                registrationsByDepartment.map((row) => (
                                    <ProgressRow
                                        key={row.code}
                                        label={`${row.code} - ${row.label}`}
                                        value={row.total}
                                        total={maxRegDeptTotal}
                                        color={getDepartmentHexColor(row.code)}
                                    />
                                ))
                            ) : (
                                <p className="text-sm text-muted-foreground text-center py-6">No registrations yet.</p>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Demographics */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card className="border-border shadow-sm">
                        <CardHeader className="border-b py-4">
                            <CardTitle className="text-sm flex items-center gap-2">
                                <Users className="h-4 w-4 text-primary" /> Students by Department
                            </CardTitle>
                            <CardDescription>Academic colleges distribution of registered students.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-6 space-y-4">
                            {studentsByDepartment.length > 0 ? (
                                studentsByDepartment.map((row) => (
                                    <ProgressRow
                                        key={row.code}
                                        label={`${row.label} (${row.code})`}
                                        value={row.total}
                                        total={maxDeptTotal}
                                        color={getDepartmentHexColor(row.code)}
                                        suffix={` (${Math.round((row.total / Math.max(1, summary.total_students)) * 100)}%)`}
                                    />
                                ))
                            ) : (
                                <p className="text-sm text-muted-foreground text-center py-6">No department data recorded.</p>
                            )}
                        </CardContent>
                    </Card>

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
                                    const colorClass = YEAR_COLORS[i % YEAR_COLORS.length];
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

                {/* Top events */}
                <Card className="border-border shadow-sm overflow-hidden">
                    <CardHeader className="border-b py-4">
                        <CardTitle className="text-md flex items-center gap-2">
                            <Trophy className="h-5 w-5 text-yellow-500" /> Top Events by Registrations
                        </CardTitle>
                        <CardDescription className="text-xs">Most popular events and their fill rate.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-0 divide-y divide-border/50">
                        {topEvents.length > 0 ? (
                            topEvents.map((event, i) => (
                                <div key={event.id} className="flex items-center gap-4 px-5 py-3.5">
                                    <span className="text-xs font-black text-muted-foreground w-5">#{i + 1}</span>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold truncate">{event.title}</p>
                                        <p className="text-[11px] text-muted-foreground">{event.organization_name}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm font-bold tabular-nums">{event.registrations_count}</p>
                                        <p className="text-[10px] text-muted-foreground">
                                            {event.fill_rate !== null ? `${event.fill_rate}% of ${event.max_participants}` : 'No limit'}
                                        </p>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p className="p-6 text-sm text-muted-foreground text-center">No registrations recorded yet.</p>
                        )}
                    </CardContent>
                </Card>

                {/* Recent Event Performance */}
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
                            <DataTableShell>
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
                                                <td className="px-4 py-4 text-xs font-medium text-foreground">{event.organization_name}</td>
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
                                                    <div className="text-[10px] text-muted-foreground font-semibold">{event.attendance_rate}% rate</div>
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
                            </DataTableShell>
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
