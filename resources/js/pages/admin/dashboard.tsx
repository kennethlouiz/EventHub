import { Head } from '@inertiajs/react';
import { Activity, Building2, CalendarDays, Users } from 'lucide-react';
import { DashboardCard } from '@/components/dashboard-card';
import { PlaceholderPattern } from '@/components/ui/placeholder-pattern';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Dashboard', href: '/admin/dashboard' },
];

export default function AdminDashboard() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Admin Dashboard" />

            <div className="flex flex-1 flex-col gap-6 p-6">
                {/* Stats Cards */}
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    <DashboardCard
                        title="Total Users"
                        value="1,248"
                        icon={Users}
                        iconClassName="bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400"
                        trend={{ value: 12.5, label: 'from last month' }}
                        description="from last month"
                    />
                    <DashboardCard
                        title="Total Organizations"
                        value="36"
                        icon={Building2}
                        iconClassName="bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400"
                        trend={{ value: 4.2, label: 'from last month' }}
                        description="from last month"
                    />
                    <DashboardCard
                        title="Active Events"
                        value="18"
                        icon={CalendarDays}
                        iconClassName="bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400"
                        trend={{ value: -2.1, label: 'from last week' }}
                        description="from last week"
                    />
                    <DashboardCard
                        title="System Analytics"
                        value="98.5%"
                        icon={Activity}
                        iconClassName="bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400"
                        description="System uptime"
                    />
                </div>

                {/* Placeholder chart area */}
                <div className="relative min-h-[400px] flex-1 overflow-hidden rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                    <PlaceholderPattern className="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20" />
                    <div className="absolute inset-0 flex items-center justify-center">
                        <p className="text-muted-foreground text-sm">Analytics Charts — Coming Soon</p>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
