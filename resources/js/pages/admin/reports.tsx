import { Head } from '@inertiajs/react';
import {
    BarChart3,
    TrendingUp,
    Users,
    Calendar,
    Download,
    FileText,
    ArrowUpRight,
    PieChart,
    Activity,
    Building2,
} from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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

const reportTypes = [
    {
        id: 'platform-usage',
        title: 'Platform Usage Report',
        description: 'System-wide user activity and engagement metrics.',
        icon: Activity,
        color: 'text-blue-500',
        bg: 'bg-blue-500/10',
    },
    {
        id: 'org-performance',
        title: 'Organization Performance',
        description: 'Comparative analysis of organization event metrics.',
        icon: BarChart3,
        color: 'text-purple-500',
        bg: 'bg-purple-500/10',
    },
    {
        id: 'student-growth',
        title: 'Student Growth Analytics',
        description: 'Registration trends and department-wise distribution.',
        icon: TrendingUp,
        color: 'text-green-500',
        bg: 'bg-green-500/10',
    },
    {
        id: 'event-summaries',
        title: 'Global Event Summaries',
        description: 'Consolidated data on all platform-wide events.',
        icon: FileText,
        color: 'text-orange-500',
        bg: 'bg-orange-500/10',
    },
];

function barHeight(total: number, maxTotal: number): number {
    if (maxTotal === 0) {
        return 0;
    }

    return Math.max(8, Math.round((total / maxTotal) * 100));
}

export default function AdminReports({
    summary,
    registrationGrowth,
    studentsByDepartment,
    topOrganizations,
}: ReportsProps) {
    const maxRegistrations = Math.max(...registrationGrowth.map((point) => point.total), 1);
    const maxDepartmentTotal = Math.max(...studentsByDepartment.map((row) => row.total), 1);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Admin Reports & Analytics" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Reports & Analytics</h2>
                        <p className="text-muted-foreground">System-wide data analysis and platform performance metrics.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button className="rounded-xl gap-2 shadow-lg shadow-primary/20" disabled>
                            <Download className="h-4 w-4" /> Export Platform Data
                        </Button>
                    </div>
                </div>

                {/* Summary stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-5">
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Students</p>
                            <p className="text-2xl font-black mt-1">{summary.total_students}</p>
                        </CardContent>
                    </Card>
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-5">
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Organizations</p>
                            <p className="text-2xl font-black mt-1">{summary.total_organizations}</p>
                        </CardContent>
                    </Card>
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-5">
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Events</p>
                            <p className="text-2xl font-black mt-1">{summary.total_events}</p>
                        </CardContent>
                    </Card>
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-5">
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Registrations</p>
                            <p className="text-2xl font-black mt-1">{summary.total_registrations}</p>
                        </CardContent>
                    </Card>
                </div>

                {/* Report Generation Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {reportTypes.map((report) => (
                        <Card key={report.id} className="border-sidebar-border shadow-sm hover:shadow-md transition-all group overflow-hidden">
                            <CardContent className="p-6 space-y-4">
                                <div className={`p-3 rounded-2xl w-fit ${report.bg} group-hover:scale-110 transition-transform`}>
                                    <report.icon className={`h-6 w-6 ${report.color}`} />
                                </div>
                                <div className="space-y-1">
                                    <h3 className="font-bold text-lg">{report.title}</h3>
                                    <p className="text-xs text-muted-foreground leading-relaxed">{report.description}</p>
                                </div>
                                <div className="pt-2 flex items-center justify-between">
                                    <Badge variant="secondary" className="text-[10px] h-5">System-wide</Badge>
                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-full" disabled>
                                        <ArrowUpRight className="h-4 w-4" />
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Registration growth chart */}
                    <div className="lg:col-span-2 space-y-6">
                        <Card className="border-sidebar-border shadow-sm overflow-hidden">
                            <CardHeader className="bg-muted/30 border-b py-4 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <TrendingUp className="h-4 w-4 text-primary" /> Registration Growth
                                    </CardTitle>
                                </div>
                                <Badge variant="outline" className="text-[10px]">Last 6 Months</Badge>
                            </CardHeader>
                            <CardContent className="p-8 flex flex-col items-center justify-center min-h-[300px] text-center space-y-6">
                                {registrationGrowth.some((point) => point.total > 0) ? (
                                    <>
                                        <div className="flex items-end gap-4 h-48 w-full max-w-md">
                                            {registrationGrowth.map((point) => (
                                                <div key={point.month} className="flex-1 flex flex-col items-center gap-2">
                                                    <div
                                                        className="w-full rounded-t-lg bg-primary/60 hover:bg-primary transition-colors relative group"
                                                        style={{ height: `${barHeight(point.total, maxRegistrations)}%` }}
                                                    >
                                                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-popover text-popover-foreground text-[10px] px-2 py-1 rounded shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">
                                                            {point.total}
                                                        </div>
                                                    </div>
                                                    <span className="text-[10px] text-muted-foreground font-medium">{point.label}</span>
                                                </div>
                                            ))}
                                        </div>
                                        <p className="text-xs text-muted-foreground italic">
                                            New event registrations recorded each month across the platform.
                                        </p>
                                    </>
                                ) : (
                                    <p className="text-sm text-muted-foreground">No registration data for the last 6 months.</p>
                                )}
                            </CardContent>
                        </Card>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <Card className="border-sidebar-border shadow-sm">
                                <CardContent className="p-6 flex items-center gap-4">
                                    <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-600">
                                        <Users className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Avg. Participation</p>
                                        <p className="text-2xl font-black">{summary.avg_participation_rate}%</p>
                                    </div>
                                </CardContent>
                            </Card>
                            <Card className="border-sidebar-border shadow-sm">
                                <CardContent className="p-6 flex items-center gap-4">
                                    <div className="p-3 rounded-2xl bg-orange-500/10 text-orange-600">
                                        <PieChart className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Active Orgs Rate</p>
                                        <p className="text-2xl font-black">{summary.active_orgs_rate}%</p>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>

                    {/* Right column */}
                    <div className="space-y-6">
                        <Card className="border-sidebar-border shadow-sm">
                            <CardHeader className="border-b py-4">
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Building2 className="h-5 w-5 text-primary" /> Top Organizations
                                </CardTitle>
                                <CardDescription>Approved organizations by event count.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-0">
                                {topOrganizations.length > 0 ? (
                                    <div className="divide-y divide-sidebar-border/50">
                                        {topOrganizations.map((org) => (
                                            <div key={org.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
                                                <span className="text-sm font-bold truncate">{org.name}</span>
                                                <Badge variant="outline" className="text-[10px] shrink-0">
                                                    {org.events_count} {org.events_count === 1 ? 'event' : 'events'}
                                                </Badge>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="p-6 text-sm text-muted-foreground text-center">No approved organizations yet.</p>
                                )}
                            </CardContent>
                        </Card>

                        <Card className="border-sidebar-border shadow-sm">
                            <CardHeader className="border-b py-4">
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Calendar className="h-5 w-5 text-primary" /> Students by Department
                                </CardTitle>
                                <CardDescription>Department distribution of registered students.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-6 space-y-4">
                                {studentsByDepartment.length > 0 ? (
                                    studentsByDepartment.map((row) => (
                                        <div key={row.department} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-medium">{row.department}</span>
                                                <span className="text-muted-foreground">{row.total}</span>
                                            </div>
                                            <div className="h-2 rounded-full bg-muted overflow-hidden">
                                                <div
                                                    className="h-full rounded-full bg-primary/70"
                                                    style={{ width: `${barHeight(row.total, maxDepartmentTotal)}%` }}
                                                />
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-sm text-muted-foreground text-center">No student department data available.</p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
