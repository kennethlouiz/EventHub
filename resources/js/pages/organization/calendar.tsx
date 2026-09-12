import { Head, Link } from '@inertiajs/react';
import { CalendarDays, LayoutGrid, Plus } from 'lucide-react';
import React from 'react';
import EventCalendar from '@/components/calendar/event-calendar';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource } from '@/types';

interface OrganizationCalendarProps {
    events: { data: EventResource[] } | EventResource[];
    organizationId: number;
    organizationName: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Events Management', href: '/organization/events' },
    { title: 'Event Calendar', href: '/organization/calendar' },
];

export default function OrganizationCalendar({
    events,
    organizationId,
    organizationName,
}: OrganizationCalendarProps) {
    const eventList = Array.isArray(events) ? events : events.data ?? [];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Organization Event Calendar" />

            <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-8">
                {/* Header with Actions and View Switcher */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                            Event Calendar
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">
                            Visual timeline of scheduled events for <strong className="text-foreground">{organizationName}</strong> and campus schedules.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                        {/* View Switcher Tabs */}
                        <div className="grid grid-cols-2 sm:flex items-center rounded-lg border border-border bg-muted/40 p-1 shadow-2xs">
                            <Button asChild variant="ghost" size="sm" className="h-8 text-xs gap-1.5 font-medium">
                                <Link href="/organization/events">
                                    <LayoutGrid className="h-3.5 w-3.5" />
                                    <span>List View</span>
                                </Link>
                            </Button>
                            <Button variant="secondary" size="sm" className="h-8 text-xs gap-1.5 font-semibold shadow-xs">
                                <CalendarDays className="h-3.5 w-3.5" />
                                <span>Calendar View</span>
                            </Button>
                        </div>

                        {/* Create Event Button */}
                        <Button asChild size="sm" className="h-8 gap-1.5 text-xs shadow-xs justify-center">
                            <Link href="/organization/events/create">
                                <Plus className="h-3.5 w-3.5" />
                                <span>Create Event</span>
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* Calendar Component */}
                <EventCalendar
                    events={eventList}
                    role="organization"
                    currentOrganizationId={organizationId}
                    currentOrganizationName={organizationName}
                />
            </div>
        </AppLayout>
    );
}
