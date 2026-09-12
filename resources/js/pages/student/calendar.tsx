import { Head, Link } from '@inertiajs/react';
import { CalendarDays, LayoutGrid, Search } from 'lucide-react';
import React from 'react';
import EventCalendar from '@/components/calendar/event-calendar';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource } from '@/types';

interface StudentCalendarProps {
    events: { data: EventResource[] } | EventResource[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Browse Events', href: '/student/events' },
    { title: 'Event Calendar', href: '/student/calendar' },
];

export default function StudentCalendar({ events }: StudentCalendarProps) {
    const eventList = Array.isArray(events) ? events : events.data ?? [];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Event Calendar" />

            <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-8">
                {/* Header with View Mode Switcher */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                            Event Calendar
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">
                            Browse campus schedules, check upcoming activities, and track your registered events.
                        </p>
                    </div>

                    {/* View Switcher Tabs */}
                    <div className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5 sm:p-1 self-start sm:self-auto shadow-2xs">
                        <Button asChild variant="ghost" size="sm" className="h-7 sm:h-8 text-xs gap-1.5 font-medium px-2.5">
                            <Link href="/student/events">
                                <LayoutGrid className="h-3.5 w-3.5" />
                                <span>Cards View</span>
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
                    role="student"
                />
            </div>
        </AppLayout>
    );
}
