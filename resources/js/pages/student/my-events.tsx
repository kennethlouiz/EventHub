import { Head, Link, router } from '@inertiajs/react';
import { Calendar, Clock, MapPin, ChevronRight, CheckCircle2, History, QrCode, XCircle, Star, Timer } from 'lucide-react';
import { useMemo, useState, useEffect } from 'react';
import { destroy as cancelEvent } from '@/actions/App/Http/Controllers/Student/RegistrationController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'My Events', href: '/student/my-events' },
];

const FALLBACK_IMAGE =
    'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&q=80&w=800';

interface MyEventsProps {
    events: { data: EventResource[] };
}

function organizationName(event: EventResource): string {
    return event.organization?.organization_name || event.organization?.name || 'CSPC Organization';
}

function formatDate(iso: string | null): string {
    if (!iso) {
        return 'TBA';
    }
    return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function formatTimeRange(start: string | null, end: string | null): string {
    if (!start) {
        return 'TBA';
    }
    const options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
    const startLabel = new Date(start).toLocaleTimeString('en-US', options);
    return end ? `${startLabel} - ${new Date(end).toLocaleTimeString('en-US', options)}` : startLabel;
}

function statusBadge(status: EventResource['my_status']) {
    switch (status) {
        case 'upcoming':
            return <Badge className="bg-green-500 hover:bg-green-600">Confirmed</Badge>;
        case 'attended':
            return (
                <Badge className="bg-blue-500 hover:bg-blue-600">
                    <CheckCircle2 className="mr-1 size-3" /> Attended
                </Badge>
            );
        case 'missed':
            return (
                <Badge variant="destructive">
                    <XCircle className="mr-1 size-3" /> Absent
                </Badge>
            );
        default:
            return null;
    }
}

export default function MyEvents({ events }: MyEventsProps) {
    const [activeTab, setActiveTab] = useState<'upcoming' | 'history'>('upcoming');

    const cancelRegistration = (event: EventResource) => {
        router.delete(cancelEvent.url(event.id), { preserveScroll: true });
    };

    const EventCard = ({ event }: { event: EventResource }) => (
        <Card className="overflow-hidden transition-all hover:shadow-md border-sidebar-border h-full flex flex-col">
            <div className="relative h-40 w-full">
                <img src={event.banner_image || FALLBACK_IMAGE} alt={event.title} className="h-full w-full object-cover" />
                <div className="absolute top-2 right-2">{statusBadge(event.my_status)}</div>
            </div>

            <CardHeader className="pb-2">
                <CardTitle className="line-clamp-1">{event.title}</CardTitle>
                <CardDescription className="font-medium text-primary">{organizationName(event)}</CardDescription>
            </CardHeader>

            <CardContent className="flex-1 space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    {formatDate(event.start_datetime)}
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    {formatTimeRange(event.start_datetime, event.end_datetime)}
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground line-clamp-1">
                    <MapPin className="h-4 w-4" />
                    {event.venue ?? 'Venue TBA'}
                </div>
            </CardContent>

            <CardFooter className="flex flex-wrap gap-2 border-t pt-4 bg-muted/30">
                {event.my_status === 'upcoming' && (
                    <>
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button variant="outline" size="sm" className="flex-1">
                                    <QrCode className="mr-2 size-4" /> Ticket
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-md">
                                <DialogHeader>
                                    <DialogTitle>Entry QR Code</DialogTitle>
                                    <DialogDescription>
                                        Present this QR code at the event entrance for verification.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="flex flex-col items-center justify-center space-y-4 py-8">
                                    <div className="bg-white p-4 rounded-xl border-4 border-dashed border-black">
                                        <QrCode className="size-48 text-black opacity-80" />
                                        <div className="mt-2 text-center font-mono text-sm font-bold text-black">
                                            REG-{event.id}
                                        </div>
                                    </div>
                                    <div className="text-center">
                                        <p className="font-bold text-lg">{event.title}</p>
                                        <p className="text-muted-foreground">
                                            {formatDate(event.start_datetime)} • {formatTimeRange(event.start_datetime, event.end_datetime)}
                                        </p>
                                    </div>
                                </div>
                            </DialogContent>
                        </Dialog>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => cancelRegistration(event)}
                        >
                            Cancel
                        </Button>
                    </>
                )}

                {event.my_status === 'attended' && (
                    <>
                        {event.is_evaluated ? (
                            <Button variant="outline" size="sm" className="flex-1" asChild>
                                <Link href="/student/certificates">View Certificate</Link>
                            </Button>
                        ) : (
                            <Button variant="default" size="sm" className="flex-1" asChild>
                                <Link href="/student/evaluations">
                                    <Star className="mr-2 size-4" /> Evaluate
                                </Link>
                            </Button>
                        )}
                    </>
                )}

                {event.my_status === 'missed' && (
                    <p className="text-muted-foreground w-full text-center text-xs italic">No actions available.</p>
                )}
            </CardFooter>
        </Card>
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
                preserveScroll: true,
                preserveState: true,
            });
        }, 3000);

        return () => clearInterval(interval);
    }, []);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="My Events" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col gap-2">
                    <h2 className="text-3xl font-bold tracking-tight">My Events</h2>
                    <p className="text-muted-foreground">Manage your registrations and view your event history.</p>
                </div>

                <div className="flex gap-4 border-b pb-1">
                    <Button
                        variant={activeTab === 'upcoming' ? 'default' : 'ghost'}
                        className="relative"
                        onClick={() => setActiveTab('upcoming')}
                    >
                        <Timer className="mr-2 h-4 w-4" />
                        Upcoming
                        {activeTab === 'upcoming' && <div className="absolute -bottom-1 left-0 right-0 h-0.5 bg-primary" />}
                    </Button>
                    <Button
                        variant={activeTab === 'history' ? 'default' : 'ghost'}
                        className="relative"
                        onClick={() => setActiveTab('history')}
                    >
                        <History className="mr-2 h-4 w-4" />
                        History
                        {activeTab === 'history' && <div className="absolute -bottom-1 left-0 right-0 h-0.5 bg-primary" />}
                    </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredEvents.length > 0 ? (
                        filteredEvents.map((event) => <EventCard key={event.id} event={event} />)
                    ) : (
                        <Card className="border-dashed col-span-full">
                            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                                <div className="mb-4 rounded-full bg-muted p-4">
                                    <Calendar className="h-8 w-8 text-muted-foreground" />
                                </div>
                                <p className="text-muted-foreground mb-4">
                                    {activeTab === 'upcoming' ? 'No upcoming events found.' : 'Your event history is empty.'}
                                </p>
                                <Button variant="outline" asChild>
                                    <Link href="/student/events" className="flex items-center">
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
