import { Head, usePage } from '@inertiajs/react';
import { Bell, CalendarHeart, CheckCircle, Sparkles } from 'lucide-react';
import { DashboardCard } from '@/components/dashboard-card';
import { PlaceholderPattern } from '@/components/ui/placeholder-pattern';
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Dashboard', href: '/student/dashboard' },
];

export default function StudentDashboard() {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(auth.user.department);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Student Dashboard" />

            <div className="flex flex-1 flex-col gap-6 p-6">
                {/* Stats Cards */}
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    <DashboardCard
                        title="Upcoming Events"
                        value="0"
                        icon={Sparkles}
                        iconClassName={deptColors.className}
                        description="Events this week"
                    />
                    <DashboardCard
                        title="Registered Events"
                        value="0"
                        icon={CalendarHeart}
                        iconClassName={deptColors.className}
                        trend={{ value: 50, label: 'from last month' }}
                        description="from last month"
                    />
                    <DashboardCard
                        title="Attendance Status"
                        value="0%"
                        icon={CheckCircle}
                        iconClassName={deptColors.className}
                        description="All events attended"
                    />
                    <DashboardCard
                        title="Notifications"
                        value="0"
                        icon={Bell}
                        iconClassName={deptColors.className}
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
