import { usePage } from '@inertiajs/react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    const { auth } = usePage().props;
    const workspace = auth.workspace;

    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent variant="sidebar" className="overflow-x-hidden">
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                {workspace && (
                    <div className="flex flex-wrap items-center gap-x-1 border-b border-border bg-primary/5 px-4 py-2.5 text-sm text-foreground md:px-8">
                        <span className="text-muted-foreground">
                            Working in
                        </span>
                        <span className="min-w-0 font-medium break-words">
                            {workspace.name}
                        </span>
                        <span className="text-muted-foreground">as</span>
                        <span className="font-semibold">
                            {workspace.position}
                        </span>
                    </div>
                )}
                {children}
            </AppContent>
        </AppShell>
    );
}
