import { Head, Link } from '@inertiajs/react';
import { CalendarDays, LayoutGrid } from 'lucide-react';
import React from 'react';
import EventCalendar from '@/components/calendar/event-calendar';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource } from '@/types';

interface AdminCalendarProps {
    events: { data: EventResource[] } | EventResource[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Events', href: '/admin/events' },
    { title: 'Event Calendar', href: '/admin/calendar' },
];

export default function AdminCalendar({ events }: AdminCalendarProps) {
    const eventList = Array.isArray(events) ? events : events.data ?? [];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Master Event Calendar" />

            <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-8">
                {/* Header with View Switcher */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                            Master Event Calendar
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">
                            Campus-wide institutional timeline across all CSPC organizations and departments.
                        </p>
                    </div>

                    {/* View Switcher Tabs */}
                    <div className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5 sm:p-1 self-start sm:self-auto shadow-2xs">
                        <Button asChild variant="ghost" size="sm" className="h-7 sm:h-8 text-xs gap-1.5 font-medium px-2.5">
                            <Link href="/admin/events">
                                <LayoutGrid className="h-3.5 w-3.5" />
                                <span>List View</span>
                            </Link>
                        </Button>
                        <Button variant="secondary" size="sm" className="h-7 sm:h-8 text-xs gap-1.5 font-semibold shadow-xs px-2.5">
                            <CalendarDays className="h-3.5 w-3.5" />
                            <span>Calendar View</span>
                        </Button>
                    </div>
                </div>

                {/* Calendar Component */}
                <EventCalendar
                    events={eventList}
                    role="admin"
                />
            </div>
        </AppLayout>
    );
}
