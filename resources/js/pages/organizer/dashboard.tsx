import { Head } from '@inertiajs/react';
import { CalendarPlus, ClipboardCheck, ScanLine, UserCheck } from 'lucide-react';
import { DashboardCard } from '@/components/dashboard-card';
import { PlaceholderPattern } from '@/components/ui/placeholder-pattern';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organizer', href: '/organizer/dashboard' },
    { title: 'Dashboard', href: '/organizer/dashboard' },
];

export default function OrganizerDashboard() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Organizer Dashboard" />

            <div className="flex flex-1 flex-col gap-6 p-6">
                {/* Stats Cards */}
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    <DashboardCard
                        title="Active Events"
                        value="5"
                        icon={CalendarPlus}
                        iconClassName="bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400"
                        trend={{ value: 2, label: 'from last month' }}
                        description="from last month"
                    />
                    <DashboardCard
                        title="Registered Participants"
                        value="342"
                        icon={UserCheck}
                        iconClassName="bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400"
                        trend={{ value: 18.3, label: 'from last event' }}
                        description="from last event"
                    />
                    <DashboardCard
                        title="Attendance Rate"
                        value="87%"
                        icon={ScanLine}
                        iconClassName="bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400"
                        trend={{ value: 5.1, label: 'from last event' }}
                        description="from last event"
                    />
                    <DashboardCard
                        title="Evaluation Summary"
                        value="4.2/5"
                        icon={ClipboardCheck}
                        iconClassName="bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400"
                        description="Average rating"
                    />
                </div>

                {/* Placeholder area */}
                <div className="grid gap-6 md:grid-cols-2">
                    <div className="relative min-h-[300px] overflow-hidden rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                        <PlaceholderPattern className="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20" />
                        <div className="absolute inset-0 flex items-center justify-center">
                            <p className="text-muted-foreground text-sm">Upcoming Events — Coming Soon</p>
                        </div>
                    </div>
                    <div className="relative min-h-[300px] overflow-hidden rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                        <PlaceholderPattern className="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20" />
                        <div className="absolute inset-0 flex items-center justify-center">
                            <p className="text-muted-foreground text-sm">Recent Participants — Coming Soon</p>
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
