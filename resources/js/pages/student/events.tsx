import { Head, Link, router } from '@inertiajs/react';
import {
    Search,
    CalendarDays,
    LayoutGrid,
    Filter,
    History,
    Timer,
} from 'lucide-react';
import { useMemo, useState, useEffect } from 'react';

import { StudentEventCard } from '@/components/events/student-event-card';
import { FilterChipScroller } from '@/components/layout/filter-chip-scroller';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import {
    getEventOrganizationNames as organizationNames,
    isEventCompleted,
} from '@/lib/event-registration';
import type { BreadcrumbItem, EventResource } from '@/types';

interface EventsProps {
    events: { data: EventResource[] };
    studentDepartment: {
        code: string;
        label: string;
    } | null;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Browse Events', href: '/student/events' },
];

export default function Events({ events, studentDepartment }: EventsProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [activeTab, setActiveTab] = useState<'upcoming' | 'history'>(
        'upcoming',
    );

    const categories = useMemo(() => {
        const unique = new Set<string>();
        events.data.forEach((event) => unique.add(event.category));
        return ['all', ...Array.from(unique)];
    }, [events.data]);

    const filteredEvents = useMemo(() => {
        return events.data.filter((event) => {
            const query = searchQuery.toLowerCase();
            const matchesSearch =
                event.title.toLowerCase().includes(query) ||
                organizationNames(event).toLowerCase().includes(query);
            const matchesCategory =
                selectedCategory === 'all' ||
                event.category === selectedCategory;
            return matchesSearch && matchesCategory;
        });
    }, [events.data, searchQuery, selectedCategory]);

    const visibleEvents = useMemo(
        () =>
            filteredEvents.filter((event) =>
                activeTab === 'upcoming'
                    ? !isEventCompleted(event)
                    : isEventCompleted(event),
            ),
        [activeTab, filteredEvents],
    );

    const eventSections = useMemo(
        () =>
            [
                {
                    group: 'department',
                    title: `${studentDepartment?.code ?? 'Your Department'} Events`,
                    description: studentDepartment
                        ? `Events organized by ${studentDepartment.label} organizations.`
                        : 'Events organized by organizations in your department.',
                },
                {
                    group: 'institutional',
                    title: 'Institutional Events',
                    description:
                        'Campus-wide events organized by institutional organizations.',
                },
                {
                    group: 'other',
                    title: 'Other Department Events',
                    description:
                        'Events organized by other colleges and departments.',
                },
            ]
                .map((section) => ({
                    ...section,
                    events: visibleEvents.filter(
                        (event) => event.browse_group === section.group,
                    ),
                }))
                .filter((section) => section.events.length > 0),
        [studentDepartment, visibleEvents],
    );

    useEffect(() => {
        const interval = setInterval(() => {
            router.reload({
                only: ['events'],
            });
        }, 3000);

        return () => clearInterval(interval);
    }, []);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Browse Events" />

            <div className="mx-auto w-full min-w-0 max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">
                            Browse Campus Events
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground md:text-base">
                            Find and register for exciting activities happening
                            around campus.
                        </p>
                    </div>

                    <div className="flex items-center self-start rounded-lg border border-border bg-muted/40 p-1 shadow-2xs sm:self-auto">
                        <Button
                            variant="secondary"
                            size="sm"
                            className="h-8 gap-1.5 text-xs font-semibold shadow-xs"
                        >
                            <LayoutGrid className="h-3.5 w-3.5" />
                            <span>Cards View</span>
                        </Button>
                        <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="h-8 gap-1.5 text-xs font-medium"
                        >
                            <Link href="/student/calendar">
                                <CalendarDays className="h-3.5 w-3.5" />
                                <span>Calendar View</span>
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search events or organizations..."
                            className="pl-10"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <FilterChipScroller
                        className="md:w-auto md:max-w-none"
                        leading={
                            <Filter className="h-4 w-4 shrink-0 text-muted-foreground" />
                        }
                    >
                        {categories.map((category) => (
                            <Badge
                                key={category}
                                variant={
                                    selectedCategory === category
                                        ? 'default'
                                        : 'outline'
                                }
                                className="inline-flex min-h-11 shrink-0 cursor-pointer snap-start items-center px-4 py-2 whitespace-nowrap capitalize"
                                onClick={() => setSelectedCategory(category)}
                            >
                                {category}
                            </Badge>
                        ))}
                    </FilterChipScroller>
                </div>

                <div className="flex gap-4 border-b pb-1">
                    <Button
                        type="button"
                        variant={activeTab === 'upcoming' ? 'default' : 'ghost'}
                        className="relative"
                        onClick={() => setActiveTab('upcoming')}
                    >
                        <Timer className="mr-2 h-4 w-4" />
                        Upcoming
                        {activeTab === 'upcoming' && (
                            <div className="absolute right-0 -bottom-1 left-0 h-0.5 bg-primary" />
                        )}
                    </Button>
                    <Button
                        type="button"
                        variant={activeTab === 'history' ? 'default' : 'ghost'}
                        className="relative"
                        onClick={() => setActiveTab('history')}
                    >
                        <History className="mr-2 h-4 w-4" />
                        History
                        {activeTab === 'history' && (
                            <div className="absolute right-0 -bottom-1 left-0 h-0.5 bg-primary" />
                        )}
                    </Button>
                </div>

                {visibleEvents.length > 0 ? (
                    <div className="space-y-10">
                        {eventSections.map((section) => (
                            <section key={section.group} className="space-y-4">
                                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
                                    <div>
                                        <h2 className="text-xl font-bold tracking-tight">
                                            {section.title}
                                        </h2>
                                        <p className="mt-1 text-sm text-muted-foreground">
                                            {section.description}
                                        </p>
                                    </div>
                                    <Badge variant="secondary">
                                        {section.events.length}{' '}
                                        {section.events.length === 1
                                            ? 'event'
                                            : 'events'}
                                    </Badge>
                                </div>

                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                                    {section.events.map((event) => (
                                        <StudentEventCard
                                            key={event.id}
                                            event={event}
                                        />
                                    ))}
                                </div>
                            </section>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
                        <div className="rounded-full bg-muted p-4">
                            <Search className="h-10 w-10 text-muted-foreground" />
                        </div>
                        <h3 className="text-xl font-semibold">
                            {activeTab === 'upcoming'
                                ? 'No upcoming events found'
                                : 'No past events found'}
                        </h3>
                        <p className="max-w-xs text-muted-foreground">
                            {activeTab === 'upcoming'
                                ? "We couldn't find any upcoming events matching your search or filters."
                                : "We couldn't find any past events matching your search or filters."}
                        </p>
                        <Button
                            variant="outline"
                            onClick={() => {
                                setSearchQuery('');
                                setSelectedCategory('all');
                            }}
                        >
                            Clear all filters
                        </Button>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
