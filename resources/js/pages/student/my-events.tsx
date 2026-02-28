import { Head } from '@inertiajs/react';
import { PlaceholderPattern } from '@/components/ui/placeholder-pattern';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'My Events', href: '/student/my-events' },
];

export default function MyEvents() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="My Events" />
            <div className="flex flex-1 flex-col gap-4 p-6">
                <h2 className="text-2xl font-bold tracking-tight">My Events</h2>
                <p className="text-muted-foreground">View all events you've registered for and your participation history.</p>
                <div className="relative min-h-[400px] flex-1 overflow-hidden rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                    <PlaceholderPattern className="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20" />
                    <div className="absolute inset-0 flex items-center justify-center">
                        <p className="text-muted-foreground text-sm">My Events — Coming Soon</p>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
