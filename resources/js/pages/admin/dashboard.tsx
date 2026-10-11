import { Head, Link } from '@inertiajs/react';
import {
    Activity,
    ArrowUpRight,
    Award,
    BarChart3,
    Building2,
    CalendarDays,
    CheckCircle,
    Clock,
    GraduationCap,
    Layers,
    LayoutGrid,
    Medal,
    Star,
    TrendingUp,
    Trophy,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import EventCalendar from '@/components/calendar/event-calendar';
import { DashboardCard } from '@/components/dashboard-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DEPARTMENT_HEX_COLORS, type DepartmentCode } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Dashboard', href: '/admin/dashboard' },
];

const navyIcon = 'bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300';

interface RegistrationGrowthPoint {
    label: string;
    month: string;
    total: number;
}

interface EventCategoryCount {
    category: string;
    total: number;
}

interface EventStatusCount {
    status: string;
    label: string;
    total: number;
}

interface DepartmentCount {
    department: string;
    total: number;
}

interface TopOrganization {
    id: number;
    name: string;
    events_count: number;
    registrations_count: number;
}

interface AdminDashboardProps {
    stats: {
        total_users: number;
        total_organizations: number;
        ongoing_events: number;
        completed_events: number;
        cancelled_events: number;
        active_events: number;
        total_registrations?: number;
        total_check_ins?: number;
        attendance_rate?: number;
        average_rating?: number | null;
    };
    registrationGrowth?: RegistrationGrowthPoint[];
    eventsByCategory?: EventCategoryCount[];
    eventsByStatus?: EventStatusCount[];
    studentsByDepartment?: DepartmentCount[];
    topOrganizations?: TopOrganization[];
    events?: { data: EventResource[] } | EventResource[];
}

const CATEGORY_STYLES = [
    { bar: 'bg-indigo-500', badge: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20' },
    { bar: 'bg-emerald-500', badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20' },
    { bar: 'bg-amber-500', badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20' },
    { bar: 'bg-purple-500', badge: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20' },
    { bar: 'bg-rose-500', badge: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20' },
    { bar: 'bg-sky-500', badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20' },
];

const RANK_BADGES = [
    { bg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30', label: '1st', Icon: Trophy },
    { bg: 'bg-slate-400/20 text-slate-700 dark:text-slate-300 border-slate-400/30', label: '2nd', Icon: Medal },
    { bg: 'bg-amber-700/15 text-amber-800 dark:text-amber-300 border-amber-700/30', label: '3rd', Icon: Medal },
];

/**
 * Interactive SVG Bar Chart for Registration Growth
 */
function RegistrationGrowthChart({ data }: { data: RegistrationGrowthPoint[] }) {
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

    const maxVal = Math.max(...data.map((d) => d.total), 1);
    const chartHeight = 140;
    const viewWidth = 540;
    const barWidth = 44;
    const spacing = (viewWidth - barWidth * data.length) / (data.length + 1);

    return (
        <div className="w-full overflow-x-auto">
            <svg
                viewBox={`0 0 ${viewWidth} 200`}
                className="w-full min-w-[420px] h-52 select-none"
                style={{ overflow: 'visible' }}
            >
                <defs>
                    <linearGradient id="barGradientActive" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38bdf8" />
                        <stop offset="100%" stopColor="#2563eb" />
                    </linearGradient>
                    <linearGradient id="barGradientDefault" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.85" />
                        <stop offset="100%" stopColor="#1e40af" stopOpacity="0.85" />
                    </linearGradient>
                </defs>

                {/* Horizontal reference gridlines */}
                {[0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = chartHeight - chartHeight * ratio + 24;
                    const val = Math.round(maxVal * ratio);
                    return (
                        <g key={ratio}>
                            <line
                                x1="0"
                                y1={y}
                                x2={viewWidth}
                                y2={y}
                                stroke="currentColor"
                                strokeOpacity="0.08"
                                strokeDasharray="3 3"
                            />
                            <text
                                x={viewWidth - 4}
                                y={y - 4}
                                textAnchor="end"
                                fontSize="9"
                                fill="currentColor"
                                fillOpacity="0.35"
                            >
                                {val}
                            </text>
                        </g>
                    );
                })}

                {/* Bars */}
                {data.map((point, idx) => {
                    const barHeight = Math.max((point.total / maxVal) * chartHeight, 6);
                    const x = spacing + idx * (barWidth + spacing);
                    const y = chartHeight - barHeight + 24;
                    const isHovered = hoveredIdx === idx;

                    return (
                        <g
                            key={point.month}
                            onMouseEnter={() => setHoveredIdx(idx)}
                            onMouseLeave={() => setHoveredIdx(null)}
                            className="cursor-pointer transition-all"
                        >
                            {/* Bar rect */}
                            <rect
                                x={x}
                                y={y}
                                width={barWidth}
                                height={barHeight}
                                rx="6"
                                fill={isHovered ? 'url(#barGradientActive)' : 'url(#barGradientDefault)'}
                                className="transition-all duration-200"
                                filter={isHovered ? 'drop-shadow(0 4px 10px rgba(56, 189, 248, 0.4))' : undefined}
                            />

                            {/* Value label above bar */}
                            <text
                                x={x + barWidth / 2}
                                y={Math.max(y - 6, 14)}
                                textAnchor="middle"
                                fontSize="11"
                                fontWeight="700"
                                fill={isHovered ? '#0284c7' : 'currentColor'}
                                fillOpacity={isHovered ? 1 : 0.75}
                            >
                                {point.total}
                            </text>

                            {/* Hover tooltip popover */}
                            {isHovered && (
                                <g>
                                    <rect
                                        x={Math.min(Math.max(x + barWidth / 2 - 46, 4), viewWidth - 96)}
                                        y={Math.max(y - 36, 4)}
                                        width="92"
                                        height="24"
                                        rx="6"
                                        fill="#0f172a"
                                        stroke="#38bdf8"
                                        strokeWidth="1"
                                    />
                                    <text
                                        x={Math.min(Math.max(x + barWidth / 2, 50), viewWidth - 50)}
                                        y={Math.max(y - 20, 20)}
                                        textAnchor="middle"
                                        fontSize="10"
                                        fontWeight="700"
                                        fill="#ffffff"
                                    >
                                        {point.total} {point.total === 1 ? 'sign-up' : 'sign-ups'}
                                    </text>
                                </g>
                            )}

                            {/* X-axis Month Label */}
                            <text
                                x={x + barWidth / 2}
                                y={chartHeight + 42}
                                textAnchor="middle"
                                fontSize="11"
                                fontWeight={isHovered ? '700' : '500'}
                                fill="currentColor"
                                fillOpacity={isHovered ? 1 : 0.65}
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

export default function AdminDashboard({
    stats,
    registrationGrowth = [],
    eventsByCategory = [],
    eventsByStatus = [],
    studentsByDepartment = [],
    topOrganizations = [],
    events = [],
}: AdminDashboardProps) {
    const eventList = Array.isArray(events) ? events : events?.data ?? [];
    const maxRegistrations = Math.max(...registrationGrowth.map((p) => p.total), 1);
    const totalSignups6Mos = registrationGrowth.reduce((acc, curr) => acc + curr.total, 0);
    const maxCategoryTotal = Math.max(...eventsByCategory.map((c) => c.total), 1);
    const maxDeptTotal = Math.max(...studentsByDepartment.map((d) => d.total), 1);
    const totalCategorizedEvents = eventsByCategory.reduce((acc, curr) => acc + curr.total, 0);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Admin Dashboard" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                            Administrative Overview
                        </h2>
                        <p className="text-muted-foreground text-sm mt-1">
                            Campus-wide institutional pulse, telemetry graphs, and live master calendar.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button asChild variant="outline" size="sm" className="rounded-xl gap-1.5 shadow-2xs">
                            <Link href="/admin/reports">
                                <BarChart3 className="h-4 w-4 text-primary" />
                                <span>Detailed Reports</span>
                            </Link>
                        </Button>
                        <Button asChild size="sm" className="rounded-xl gap-1.5 shadow-2xs">
                            <Link href="/admin/events">
                                <CalendarDays className="h-4 w-4" />
                                <span>Manage Events</span>
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* 4 Core Relevant Cards */}
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    <DashboardCard
                        title="Total Users"
                        value={String(stats.total_users)}
                        description="Students, orgs &amp; administrators"
                        icon={Users}
                        iconClassName={navyIcon}
                    />
                    <DashboardCard
                        title="Total Organizations"
                        value={String(stats.total_organizations)}
                        description="Recognized campus student orgs"
                        icon={Building2}
                        iconClassName={navyIcon}
                    />
                    <DashboardCard
                        title="Active Events"
                        value={String(stats.active_events)}
                        description={stats.ongoing_events > 0 ? `${stats.ongoing_events} live ongoing now` : 'Upcoming & published'}
                        icon={CalendarDays}
                        iconClassName="bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300"
                    />
                    <DashboardCard
                        title="Concluded Events"
                        value={String(stats.completed_events)}
                        description="Successfully completed events"
                        icon={CheckCircle}
                        iconClassName="bg-blue-500/10 text-blue-600 dark:bg-blue-400/20 dark:text-blue-300"
                    />
                </div>

                {/* Institutional Highlights Quick Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-card border rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs">
                        <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 shrink-0">
                            <Activity className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-muted-foreground font-medium">Turnout / Attendance</p>
                            <p className="text-xl font-bold tracking-tight">
                                {stats.attendance_rate !== undefined ? `${stats.attendance_rate}%` : '0%'}
                            </p>
                            <p className="text-[10px] text-muted-foreground/80 truncate">QR Check-in confirmation rate</p>
                        </div>
                    </div>

                    <div className="bg-card border rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs">
                        <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                            <Star className="h-5 w-5 fill-amber-500 text-amber-500" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-muted-foreground font-medium">Student Satisfaction</p>
                            <p className="text-xl font-bold tracking-tight">
                                {stats.average_rating ? `${stats.average_rating} / 5.0` : 'N/A'}
                            </p>
                            <p className="text-[10px] text-muted-foreground/80 truncate">Evaluations submitted</p>
                        </div>
                    </div>

                    <div className="bg-card border rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs">
                        <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 shrink-0">
                            <TrendingUp className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-muted-foreground font-medium">Platform Sign-ups</p>
                            <p className="text-xl font-bold tracking-tight">
                                {stats.total_registrations ?? 0}
                            </p>
                            <p className="text-[10px] text-muted-foreground/80 truncate">Total registrations recorded</p>
                        </div>
                    </div>

                    <div className="bg-card border rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs">
                        <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                            <CheckCircle className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-muted-foreground font-medium">Verified Check-ins</p>
                            <p className="text-xl font-bold tracking-tight">
                                {stats.total_check_ins ?? 0}
                            </p>
                            <p className="text-[10px] text-muted-foreground/80 truncate">Scanned attendances</p>
                        </div>
                    </div>
                </div>

                {/* Dashboard Tabs: Overview & Graphs vs Master Event Calendar */}
                <Tabs defaultValue="graphs" className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-4">
                        <TabsList className="bg-muted/60 p-1 rounded-xl h-auto self-start sm:self-auto">
                            <TabsTrigger
                                value="graphs"
                                className="rounded-lg gap-2 text-xs font-semibold py-2 px-3.5 data-[state=active]:bg-background data-[state=active]:shadow-xs"
                            >
                                <TrendingUp className="h-4 w-4" />
                                <span>Overview &amp; Visual Analytics</span>
                            </TabsTrigger>
                            <TabsTrigger
                                value="calendar"
                                className="rounded-lg gap-2 text-xs font-semibold py-2 px-3.5 data-[state=active]:bg-background data-[state=active]:shadow-xs"
                            >
                                <CalendarDays className="h-4 w-4 text-primary" />
                                <span>Institutional Event Calendar</span>
                                {eventList.length > 0 && (
                                    <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0 font-bold">
                                        {eventList.length}
                                    </Badge>
                                )}
                            </TabsTrigger>
                        </TabsList>

                        <p className="text-xs text-muted-foreground">
                            Switch views to toggle between trend graphs and the institutional schedule.
                        </p>
                    </div>

                    {/* Graphs Tab Content */}
                    <TabsContent value="graphs" className="space-y-6 mt-0">
                        {/* Row 1 Graphs: Registration Growth & Events by Category */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Graph 1: Registration Growth Timeline (2 Cols) */}
                            <Card className="lg:col-span-2 border-border shadow-2xs overflow-hidden">
                                <CardHeader className="bg-muted/30 border-b py-4 flex flex-row items-center justify-between">
                                    <div>
                                        <CardTitle className="text-base flex items-center gap-2">
                                            <TrendingUp className="h-4 w-4 text-primary" />
                                            <span>Registration Growth Timeline</span>
                                        </CardTitle>
                                        <CardDescription className="text-xs mt-0.5">
                                            Monthly volume of student event registrations over the last 6 months
                                        </CardDescription>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Badge variant="secondary" className="text-[10px] font-semibold">
                                            {totalSignups6Mos} Total (6 Mos)
                                        </Badge>
                                        <Badge variant="outline" className="text-[10px]">
                                            Peak: {maxRegistrations}
                                        </Badge>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6">
                                    {registrationGrowth.length > 0 && registrationGrowth.some((p) => p.total > 0) ? (
                                        <RegistrationGrowthChart data={registrationGrowth} />
                                    ) : (
                                        <div className="flex flex-col items-center justify-center h-52 text-muted-foreground gap-2">
                                            <BarChart3 className="h-10 w-10 opacity-20" />
                                            <p className="text-sm font-medium">No registrations recorded in the last 6 months.</p>
                                            <p className="text-xs text-muted-foreground/70">Data points will populate once students sign up for events.</p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Graph 2: Events by Category (1 Col) */}
                            <Card className="border-border shadow-2xs flex flex-col justify-between">
                                <CardHeader className="bg-muted/30 border-b py-4 flex flex-row items-center justify-between">
                                    <div>
                                        <CardTitle className="text-base flex items-center gap-2">
                                            <Layers className="h-4 w-4 text-primary" />
                                            <span>Events by Category</span>
                                        </CardTitle>
                                        <CardDescription className="text-xs mt-0.5">
                                            Distribution across campus event domains
                                        </CardDescription>
                                    </div>
                                    <Badge variant="outline" className="text-[10px]">
                                        {totalCategorizedEvents} Total
                                    </Badge>
                                </CardHeader>
                                <CardContent className="p-5 space-y-4">
                                    {eventsByCategory.length > 0 ? (
                                        eventsByCategory.map((cat, idx) => {
                                            const style = CATEGORY_STYLES[idx % CATEGORY_STYLES.length];
                                            const pct = totalCategorizedEvents > 0 ? Math.round((cat.total / totalCategorizedEvents) * 100) : 0;
                                            const barWidthPct = Math.max(8, Math.round((cat.total / maxCategoryTotal) * 100));

                                            return (
                                                <div key={cat.category} className="space-y-1.5">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="font-semibold capitalize text-foreground flex items-center gap-1.5">
                                                            <span className={`h-2 w-2 rounded-full ${style.bar}`} />
                                                            {cat.category}
                                                        </span>
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-muted-foreground font-bold tabular-nums">
                                                                {cat.total} {cat.total === 1 ? 'event' : 'events'}
                                                            </span>
                                                            <span className="text-[10px] font-bold text-muted-foreground/80 bg-muted px-1.5 py-0.5 rounded">
                                                                {pct}%
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full ${style.bar} transition-all duration-500`}
                                                            style={{ width: `${barWidthPct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <p className="text-xs text-muted-foreground text-center py-8">No categorized events yet.</p>
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        {/* Row 2 Graphs: Department Engagement, Event Lifecycle, & Top Organizations */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Graph 3: Student Engagement by Academic Department */}
                            <Card className="border-border shadow-2xs">
                                <CardHeader className="bg-muted/30 border-b py-4">
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <GraduationCap className="h-4 w-4 text-primary" />
                                        <span>Department Engagement</span>
                                    </CardTitle>
                                    <CardDescription className="text-xs mt-0.5">
                                        Student enrollment &amp; participation across colleges
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="p-5 space-y-3.5">
                                    {studentsByDepartment.length > 0 ? (
                                        studentsByDepartment.map((dept) => {
                                            const code = dept.department as DepartmentCode;
                                            const hex = DEPARTMENT_HEX_COLORS[code] ?? '#64748b';
                                            const pct = Math.max(6, Math.round((dept.total / maxDeptTotal) * 100));

                                            return (
                                                <div key={dept.department} className="space-y-1.5">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <div className="flex items-center gap-2">
                                                            <span
                                                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                                                style={{ backgroundColor: hex }}
                                                            />
                                                            <span className="font-semibold text-foreground">{dept.department}</span>
                                                        </div>
                                                        <span className="text-xs font-bold text-muted-foreground tabular-nums">
                                                            {dept.total} {dept.total === 1 ? 'student' : 'students'}
                                                        </span>
                                                    </div>
                                                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                                                        <div
                                                            className="h-full rounded-full transition-all duration-500"
                                                            style={{ width: `${pct}%`, backgroundColor: hex }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <p className="text-xs text-muted-foreground text-center py-6">No departmental student data.</p>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Graph 4: Event Lifecycle Status */}
                            <Card className="border-border shadow-2xs flex flex-col justify-between">
                                <CardHeader className="bg-muted/30 border-b py-4">
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <Clock className="h-4 w-4 text-primary" />
                                        <span>Event Status Lifecycle</span>
                                    </CardTitle>
                                    <CardDescription className="text-xs mt-0.5">
                                        Current pipeline of platform activities
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="p-5 space-y-4">
                                    <div className="grid grid-cols-2 gap-3">
                                        {eventsByStatus.map((st) => (
                                            <div
                                                key={st.status}
                                                className="bg-muted/40 rounded-xl p-3 border border-border/60 hover:bg-muted/60 transition-colors"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-medium text-muted-foreground capitalize">
                                                        {st.label}
                                                    </span>
                                                    {st.status === 'ongoing' && (
                                                        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                                                    )}
                                                </div>
                                                <p className="text-2xl font-black mt-1 tabular-nums text-foreground">
                                                    {st.total}
                                                </p>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="pt-3 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground">
                                        <span>Total Platform Events</span>
                                        <span className="font-bold text-foreground">
                                            {eventsByStatus.reduce((acc, curr) => acc + curr.total, 0)}
                                        </span>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Graph 5: Top Organizations Leaderboard */}
                            <Card className="border-border shadow-2xs flex flex-col justify-between">
                                <CardHeader className="bg-muted/30 border-b py-4 flex flex-row items-center justify-between">
                                    <div>
                                        <CardTitle className="text-base flex items-center gap-2">
                                            <Trophy className="h-4 w-4 text-amber-500" />
                                            <span>Top Organizations</span>
                                        </CardTitle>
                                        <CardDescription className="text-xs mt-0.5">
                                            Most active campus clubs by event turnout
                                        </CardDescription>
                                    </div>
                                    <Button asChild variant="ghost" size="sm" className="h-7 text-xs px-2 gap-1">
                                        <Link href="/admin/organizations">
                                            <span>View All</span>
                                            <ArrowUpRight className="h-3.5 w-3.5" />
                                        </Link>
                                    </Button>
                                </CardHeader>
                                <CardContent className="p-0 flex-1 divide-y divide-border/60">
                                    {topOrganizations.length > 0 ? (
                                        topOrganizations.map((org, i) => {
                                            const rankStyle = RANK_BADGES[i] ?? {
                                                bg: 'bg-muted text-muted-foreground border-border',
                                                label: `${i + 1}th`,
                                                Icon: Award,
                                            };
                                            const RankIcon = rankStyle.Icon;

                                            return (
                                                <div key={org.id} className="p-3.5 flex items-center justify-between gap-3 hover:bg-muted/30 transition-colors">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className={`p-1.5 rounded-lg border shrink-0 ${rankStyle.bg}`}>
                                                            <RankIcon className="h-3.5 w-3.5" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-semibold text-foreground truncate">
                                                                {org.name}
                                                            </p>
                                                            <p className="text-[11px] text-muted-foreground">
                                                                {org.registrations_count} total {org.registrations_count === 1 ? 'signup' : 'signups'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <Badge variant="outline" className="text-xs shrink-0 tabular-nums font-semibold">
                                                        {org.events_count} {org.events_count === 1 ? 'event' : 'events'}
                                                    </Badge>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <p className="text-xs text-muted-foreground text-center py-8">No organization activity logged yet.</p>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    {/* Master Event Calendar Tab Content */}
                    <TabsContent value="calendar" className="mt-0">
                        <Card className="border-border shadow-2xs overflow-hidden">
                            <CardHeader className="bg-muted/30 border-b py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                <div>
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <CalendarDays className="h-4 w-4 text-primary" />
                                        <span>Master Event Calendar</span>
                                    </CardTitle>
                                    <CardDescription className="text-xs mt-0.5">
                                        Interactive campus-wide institutional schedule across all organizations and academic units
                                    </CardDescription>
                                </div>
                                <Badge variant="outline" className="w-fit text-xs font-semibold">
                                    {eventList.length} Scheduled {eventList.length === 1 ? 'Event' : 'Events'}
                                </Badge>
                            </CardHeader>
                            <CardContent className="p-4 sm:p-6">
                                <EventCalendar
                                    events={eventList}
                                    role="admin"
                                />
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>
        </AppLayout>
    );
}
