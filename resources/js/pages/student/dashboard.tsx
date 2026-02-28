import { Head } from '@inertiajs/react';
import { Bell, CalendarHeart, CheckCircle, Sparkles } from 'lucide-react';
import { DashboardCard } from '@/components/dashboard-card';
import { PlaceholderPattern } from '@/components/ui/placeholder-pattern';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Dashboard', href: '/student/dashboard' },
];

export default function StudentDashboard() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Student Dashboard" />

            <div className="flex flex-1 flex-col gap-6 p-6">
                {/* Stats Cards */}
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    <DashboardCard
                        title="Upcoming Events"
                        value="8"
                        icon={Sparkles}
                        iconClassName="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                        description="Events this week"
                    />
                    <DashboardCard
                        title="Registered Events"
                        value="3"
                        icon={CalendarHeart}
                        iconClassName="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                        trend={{ value: 50, label: 'from last month' }}
                        description="from last month"
                    />
                    <DashboardCard
                        title="Attendance Status"
                        value="100%"
                        icon={CheckCircle}
                        iconClassName="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                        description="All events attended"
                    />
                    <DashboardCard
                        title="Notifications"
                        value="2"
                        icon={Bell}
                        iconClassName="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                        description="Unread notifications"
                    />
                </div>

                {/* Placeholder area */}
                <div className="grid gap-6 md:grid-cols-2">
                    <div className="relative min-h-[300px] overflow-hidden rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                        <PlaceholderPattern className="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20" />
                        <div className="absolute inset-0 flex items-center justify-center">
                            <p className="text-muted-foreground text-sm">Upcoming Events List — Coming Soon</p>
                        </div>
                    </div>
                    <div className="relative min-h-[300px] overflow-hidden rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                        <PlaceholderPattern className="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20" />
                        <div className="absolute inset-0 flex items-center justify-center">
                            <p className="text-muted-foreground text-sm">My Certificates — Coming Soon</p>
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
