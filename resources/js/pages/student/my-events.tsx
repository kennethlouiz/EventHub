import { Head, Link, router } from '@inertiajs/react';
import { Calendar, ChevronRight, History, Timer } from 'lucide-react';
import { useMemo, useState, useEffect } from 'react';
import { StudentEventCard } from '@/components/events/student-event-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'My Events', href: '/student/my-events' },
];

interface MyEventsProps {
    events: { data: EventResource[] };
}

export default function MyEvents({ events }: MyEventsProps) {
    const [activeTab, setActiveTab] = useState<'upcoming' | 'history'>(
        'upcoming',
    );

    const filteredEvents = useMemo(() => {
        return activeTab === 'upcoming'
            ? events.data.filter((e) => e.my_status === 'upcoming')
            : events.data.filter((e) => e.my_status !== 'upcoming');
    }, [activeTab, events.data]);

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
            <Head title="My Events" />

            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:p-8">
                <div className="flex flex-col gap-2">
                    <h2 className="text-3xl font-bold tracking-tight">
                        My Events
                    </h2>
                    <p className="text-muted-foreground">
                        Manage your registrations and view your event history.
                    </p>
                </div>

                <div className="flex gap-4 border-b pb-1">
                    <Button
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

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {filteredEvents.length > 0 ? (
                        filteredEvents.map((event) => (
                            <StudentEventCard
                                key={event.id}
                                event={event}
                                variant="my-events"
                            />
                        ))
                    ) : (
                        <Card className="col-span-full border-dashed">
                            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                                <div className="mb-4 rounded-full bg-muted p-4">
                                    <Calendar className="h-8 w-8 text-muted-foreground" />
                                </div>
                                <p className="mb-4 text-muted-foreground">
                                    {activeTab === 'upcoming'
                                        ? 'No upcoming events found.'
                                        : 'Your event history is empty.'}
                                </p>
                                <Button variant="outline" asChild>
                                    <Link
                                        href="/student/events"
                                        className="flex items-center"
                                    >
                                        Browse Events
                                        <ChevronRight className="ml-1 h-4 w-4" />
                                    </Link>
                                </Button>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
