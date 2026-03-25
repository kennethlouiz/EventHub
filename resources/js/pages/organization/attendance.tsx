import { Head } from '@inertiajs/react';
import { PlaceholderPattern } from '@/components/ui/placeholder-pattern';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'QR Attendance', href: '/organization/attendance' },
];

export default function Attendance() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="QR Attendance" />
            <div className="flex flex-1 flex-col gap-4 p-6">
                <h2 className="text-2xl font-bold tracking-tight">QR Attendance</h2>
                <p className="text-muted-foreground">Scan QR codes and track attendance for your events.</p>
                <div className="relative min-h-[400px] flex-1 overflow-hidden rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                    <PlaceholderPattern className="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20" />
                    <div className="absolute inset-0 flex items-center justify-center">
                        <p className="text-muted-foreground text-sm">QR Attendance Scanner — Coming Soon</p>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
