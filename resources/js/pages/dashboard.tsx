import { Head, usePage } from '@inertiajs/react';
import { PlaceholderPattern } from '@/components/ui/placeholder-pattern';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: '/dashboard',
    },
];

/**
 * Fallback dashboard page.
 * In normal flow, GET /dashboard redirects to the role-specific dashboard.
 * This page is a safety net in case the redirect doesn't fire.
 */
export default function Dashboard() {
    const { auth } = usePage().props;
    const role = auth.user.role ?? 'student';
    const roleDashboardHref =
        role === 'admin'
            ? '/admin/dashboard'
            : role === 'organization'
              ? '/organization/dashboard'
              : '/student/dashboard';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dashboard" />
            <div className="flex h-full flex-1 flex-col items-center justify-center gap-4 p-6">
                <p className="text-muted-foreground text-sm">
                    Redirecting to your dashboard...
                </p>
                <a
                    href={roleDashboardHref}
                    className="text-primary text-sm underline"
                >
                    Click here if you are not redirected
                </a>
            </div>
        </AppLayout>
    );
}
