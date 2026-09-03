import { Head } from '@inertiajs/react';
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

interface TopOrganization {
    id: number;
    name: string;
    events_count: number;
}

interface ReportsProps {
    summary: {
        total_students: number;
        total_organizations: number;
        total_events: number;
        total_registrations: number;
        avg_participation_rate: number;
        active_orgs_rate: number;
    };
    registrationGrowth: RegistrationGrowthPoint[];
    studentsByDepartment: DepartmentCount[];
    topOrganizations: TopOrganization[];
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

const RANK_STYLES = [
    { bg: 'bg-yellow-400/20 text-yellow-600', Icon: Trophy },
    { bg: 'bg-slate-400/20 text-slate-500', Icon: Medal },
    { bg: 'bg-orange-400/20 text-orange-500', Icon: Medal },
];

function SvgBarChart({ data, maxValue }: { data: RegistrationGrowthPoint[]; maxValue: number }) {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

    const chartHeight = 200;
    const barCount = data.length;
    const gapPx = 8;
    const totalGap = (barCount - 1) * gapPx;
    const viewWidth = 480;
    const barWidth = Math.floor((viewWidth - totalGap) / barCount);

    return (
        <div className="w-full overflow-x-auto">
            <svg
                viewBox={`0 0 ${viewWidth} ${chartHeight + 36}`}
                className="w-full max-w-2xl mx-auto"
                style={{ minWidth: '280px' }}
            >
                {/* Grid lines */}
                {[0.25, 0.5, 0.75, 1].map((fraction) => {
                    const y = chartHeight - fraction * chartHeight;
                    return (
                        <line
                            key={fraction}
                            x1={0}
                            y1={y}
                            x2={viewWidth}
                            y2={y}
                            stroke="currentColor"
                            strokeOpacity={0.08}
                            strokeWidth={1}
                            strokeDasharray="4 4"
                        />
                    );
                })}

                {/* Baseline */}
                <line x1={0} y1={chartHeight} x2={viewWidth} y2={chartHeight} stroke="currentColor" strokeOpacity={0.15} strokeWidth={1} />

                {/* Bars */}
                {data.map((point, i) => {
                    const barH = maxValue > 0 ? Math.max(4, (point.total / maxValue) * chartHeight) : 4;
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
                            {/* Invisible hover target */}
                            <rect x={x} y={0} width={barWidth} height={chartHeight} fill="transparent" />
                            {/* Bar */}
                            <rect
                                x={x}
                                y={y}
                                width={barWidth}
                                height={barH}
                                rx={3}
                                ry={3}
                                fill={isHovered ? 'hsl(var(--primary))' : 'hsl(var(--primary) / 0.5)'}
                                style={{ transition: 'fill 0.15s ease' }}
                            />
                            {/* Tooltip */}
                            {isHovered && (
                                <g>
                                    <rect
                                        x={Math.min(x + barWidth / 2 - 20, viewWidth - 42)}
                                        y={Math.max(y - 28, 2)}
                                        width={42}
                                        height={20}
                                        rx={4}
                                        fill="hsl(var(--popover))"
                                        stroke="hsl(var(--border))"
                                        strokeWidth={1}
                                    />
                                    <text
                                        x={Math.min(x + barWidth / 2, viewWidth - 22)}
                                        y={Math.max(y - 14, 16)}
                                        textAnchor="middle"
                                        fontSize={10}
                                        fontWeight="700"
                                        fill="hsl(var(--popover-foreground))"
                                    >
                                        {point.total}
                                    </text>
                                </g>
                            )}
                            {/* X-axis label */}
                            <text
                                x={x + barWidth / 2}
                                y={chartHeight + 16}
                                textAnchor="middle"
                                fontSize={10}
                                fill="currentColor"
                                fillOpacity={0.5}
                                fontWeight={500}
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
    orgs: TopOrganization[],
) {
    const rows: string[][] = [];

    rows.push(['EventHub Platform Report', new Date().toLocaleDateString()]);
    rows.push([]);
    rows.push(['=== SUMMARY ===']);
    rows.push(['Metric', 'Value']);
    rows.push(['Total Students', String(summary.total_students)]);
    rows.push(['Total Organizations', String(summary.total_organizations)]);
    rows.push(['Total Events', String(summary.total_events)]);
    rows.push(['Total Registrations', String(summary.total_registrations)]);
    rows.push(['Avg Participation Rate', `${summary.avg_participation_rate}%`]);
    rows.push(['Active Orgs Rate', `${summary.active_orgs_rate}%`]);
    rows.push([]);
    rows.push(['=== REGISTRATION GROWTH (LAST 6 MONTHS) ===']);
    rows.push(['Month', 'Registrations']);
    growth.forEach((p) => rows.push([p.label, String(p.total)]));
    rows.push([]);
    rows.push(['=== STUDENTS BY DEPARTMENT ===']);
    rows.push(['Department', 'Count']);
    departments.forEach((d) => rows.push([d.department, String(d.total)]));
    rows.push([]);
    rows.push(['=== TOP ORGANIZATIONS ===']);
    rows.push(['Rank', 'Organization', 'Events']);
    orgs.forEach((o, i) => rows.push([String(i + 1), o.name, String(o.events_count)]));

    const csv = rows
        .map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eventhub-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

export default function AdminReports({
    summary,
    registrationGrowth,
    studentsByDepartment,
    topOrganizations,
}: ReportsProps) {
    const maxRegistrations = Math.max(...registrationGrowth.map((p) => p.total), 1);
    const maxDeptTotal = Math.max(...studentsByDepartment.map((d) => d.total), 1);

    const summaryCards = [
        { label: 'Students', value: summary.total_students, Icon: Users, color: 'text-blue-500', bg: 'bg-blue-500/10' },
        { label: 'Organizations', value: summary.total_organizations, Icon: Building2, color: 'text-purple-500', bg: 'bg-purple-500/10' },
        { label: 'Total Events', value: summary.total_events, Icon: Calendar, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
        { label: 'Registrations', value: summary.total_registrations, Icon: FileText, color: 'text-orange-500', bg: 'bg-orange-500/10' },
        { label: 'Avg. Participation', value: `${summary.avg_participation_rate}%`, Icon: Activity, color: 'text-rose-500', bg: 'bg-rose-500/10' },
        { label: 'Active Orgs Rate', value: `${summary.active_orgs_rate}%`, Icon: PieChart, color: 'text-cyan-500', bg: 'bg-cyan-500/10' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Admin Reports & Analytics" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Reports &amp; Analytics</h2>
                        <p className="text-muted-foreground">System-wide data analysis and platform performance metrics.</p>
                    </div>
                    <Button
                        className="rounded-xl gap-2 shadow-lg shadow-primary/20"
                        onClick={() => exportCsv(summary, registrationGrowth, studentsByDepartment, topOrganizations)}
                    >
                        <Download className="h-4 w-4" /> Export as CSV
                    </Button>
                </div>

                {/* Summary stat cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                    {summaryCards.map((card) => (
                        <Card key={card.label} className="border-border shadow-sm">
                            <CardContent className="p-4 flex flex-col gap-2">
                                <div className={`p-2 rounded-xl w-fit ${card.bg}`}>
                                    <card.Icon className={`h-4 w-4 ${card.color}`} />
                                </div>
                                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider leading-tight">{card.label}</p>
                                <p className="text-xl font-black">{card.value}</p>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left 2/3: Registration Growth + Dept */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Registration Growth SVG Chart */}
                        <Card className="border-border shadow-sm overflow-hidden">
                            <CardHeader className="bg-muted/30 border-b py-4 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <TrendingUp className="h-4 w-4 text-primary" /> Registration Growth
                                    </CardTitle>
                                    <CardDescription className="text-xs mt-0.5">New event registrations per month</CardDescription>
                                </div>
                                <Badge variant="outline" className="text-[10px]">Last 6 Months</Badge>
                            </CardHeader>
                            <CardContent className="p-6">
                                {registrationGrowth.some((p) => p.total > 0) ? (
                                    <SvgBarChart data={registrationGrowth} maxValue={maxRegistrations} />
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-40 text-muted-foreground gap-2">
                                        <BarChart3 className="h-10 w-10 opacity-20" />
                                        <p className="text-sm">No registration data for the last 6 months.</p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Students by Department */}
                        <Card className="border-border shadow-sm">
                            <CardHeader className="border-b py-4">
                                <CardTitle className="text-sm flex items-center gap-2">
                                    <Users className="h-4 w-4 text-primary" /> Students by Department
                                </CardTitle>
                                <CardDescription>Department distribution of registered students.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-6 space-y-4">
                                {studentsByDepartment.length > 0 ? (
                                    studentsByDepartment.map((row, i) => {
                                        const pct = Math.max(4, Math.round((row.total / maxDeptTotal) * 100));
                                        const colorClass = DEPT_COLORS[i % DEPT_COLORS.length];
                                        return (
                                            <div key={row.department} className="space-y-1.5">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="font-semibold truncate max-w-[200px]">{row.department}</span>
                                                    <span className="text-muted-foreground font-bold tabular-nums">{row.total}</span>
                                                </div>
                                                <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full ${colorClass} transition-all duration-700`}
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })
                                ) : (
                                    <p className="text-sm text-muted-foreground text-center py-6">No student department data available.</p>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Right 1/3: Top Organizations leaderboard */}
                    <div className="space-y-6">
                        <Card className="border-border shadow-sm">
                            <CardHeader className="border-b py-4">
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Trophy className="h-5 w-5 text-yellow-500" /> Top Organizations
                                </CardTitle>
                                <CardDescription>Approved organizations ranked by event count.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-0">
                                {topOrganizations.length > 0 ? (
                                    <div className="divide-y divide-border/50">
                                        {topOrganizations.map((org, i) => {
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
                                                        <span className="text-sm font-bold truncate flex-1">{org.name}</span>
                                                        <Badge variant="outline" className="text-[10px] shrink-0 tabular-nums">
                                                            {org.events_count} {org.events_count === 1 ? 'event' : 'events'}
                                                        </Badge>
                                                    </div>
                                                    <div className="h-1.5 rounded-full bg-muted overflow-hidden ml-8">
                                                        <div
                                                            className="h-full rounded-full bg-primary/50 transition-all duration-700"
                                                            style={{ width: `${pct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <p className="p-6 text-sm text-muted-foreground text-center">No approved organizations yet.</p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
