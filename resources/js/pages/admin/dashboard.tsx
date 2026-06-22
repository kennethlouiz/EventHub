import { Head } from '@inertiajs/react';
import {
    Activity,
    Building2,
    CalendarDays,
    Users,
    PlayCircle,
    XCircle,
    CheckCircle,
    UserPlus,
    CalendarPlus,
} from 'lucide-react';
import { DashboardCard } from '@/components/dashboard-card';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Dashboard', href: '/admin/dashboard' },
];

const navyIcon = 'bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300';

interface RecentEvent {
    id: number;
    title: string;
    organization: string;
    created_at: string | null;
}

interface RecentRegistration {
    id: number;
    student: string;
    event: string;
    registered_at: string | null;
}

interface AdminDashboardProps {
    stats: {
        total_users: number;
        total_organizations: number;
        ongoing_events: number;
        completed_events: number;
        cancelled_events: number;
        active_events: number;
    };
    recentEvents: RecentEvent[];
    recentRegistrations: RecentRegistration[];
}

function relativeTime(iso: string | null): string {
    if (!iso) {
        return '';
    }
    const diffMs = Date.now() - new Date(iso).getTime();
    const minutes = Math.round(diffMs / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.round(hours / 24)}d ago`;
}

export default function AdminDashboard({ stats, recentEvents, recentRegistrations }: AdminDashboardProps) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Admin Dashboard" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">System Overview</h2>
                        <p className="text-muted-foreground">Welcome to the central administration panel.</p>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    <DashboardCard title="Total Users" value={String(stats.total_users)} icon={Users} iconClassName={navyIcon} />
                    <DashboardCard title="Total Organizations" value={String(stats.total_organizations)} icon={Building2} iconClassName={navyIcon} />
                    <DashboardCard
                        title="Ongoing Events"
                        value={String(stats.ongoing_events)}
                        icon={PlayCircle}
                        iconClassName="bg-green-500/10 text-green-600 dark:bg-green-400/20 dark:text-green-300"
                    />
                    <DashboardCard
                        title="Concluded Events"
                        value={String(stats.completed_events)}
                        icon={CheckCircle}
                        iconClassName="bg-blue-500/10 text-blue-600 dark:bg-blue-400/20 dark:text-blue-300"
                    />
                    <DashboardCard
                        title="Cancelled Events"
                        value={String(stats.cancelled_events)}
                        icon={XCircle}
                        iconClassName="bg-red-500/10 text-red-600 dark:bg-red-400/20 dark:text-red-300"
                    />
                    <DashboardCard title="Active Events" value={String(stats.active_events)} icon={CalendarDays} iconClassName={navyIcon} />
                </div>

                <div className="grid gap-6">
                    {/* System Activity Feed */}
                    <Card className="border-sidebar-border shadow-sm">
                        <CardHeader className="border-b py-4 flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Activity className="h-5 w-5 text-primary" /> Recent Activity
                                </CardTitle>
                                <CardDescription>Latest events and registrations.</CardDescription>
                            </div>
                            <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10">Live</Badge>
                        </CardHeader>
                        <CardContent className="p-6">
                            <Tabs defaultValue="organization" className="w-full">
                                <TabsList className="grid w-full grid-cols-2 mb-6">
                                    <TabsTrigger value="organization" className="text-xs">New Events</TabsTrigger>
                                    <TabsTrigger value="student" className="text-xs">Registrations</TabsTrigger>
                                </TabsList>

                                <TabsContent value="organization" className="space-y-6 mt-0">
                                    {recentEvents.length > 0 ? (
                                        recentEvents.map((item) => (
                                            <div key={item.id} className="flex gap-4 relative">
                                                <div className="p-2 rounded-xl h-fit bg-blue-500/10">
                                                    <CalendarPlus className="h-4 w-4 text-blue-500" />
                                                </div>
                                                <div className="flex-1 space-y-1">
                                                    <div className="flex items-center justify-between">
                                                        <p className="text-sm font-bold leading-none">New Event Created</p>
                                                        <span className="text-[10px] text-muted-foreground">{relativeTime(item.created_at)}</span>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">
                                                        <span className="font-medium text-foreground">{item.title}</span> by {item.organization}
                                                    </p>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-sm text-muted-foreground text-center py-4">No recent events.</p>
                                    )}
                                </TabsContent>

                                <TabsContent value="student" className="space-y-6 mt-0">
                                    {recentRegistrations.length > 0 ? (
                                        recentRegistrations.map((item) => (
                                            <div key={item.id} className="flex gap-4 relative">
                                                <div className="p-2 rounded-xl h-fit bg-orange-500/10">
                                                    <UserPlus className="h-4 w-4 text-orange-500" />
                                                </div>
                                                <div className="flex-1 space-y-1">
                                                    <div className="flex items-center justify-between">
                                                        <p className="text-sm font-bold leading-none">New Registration</p>
                                                        <span className="text-[10px] text-muted-foreground">{relativeTime(item.registered_at)}</span>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">
                                                        <span className="font-medium text-foreground">{item.event}</span> by {item.student}
                                                    </p>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-sm text-muted-foreground text-center py-4">No recent registrations.</p>
                                    )}
                                </TabsContent>
                            </Tabs>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
