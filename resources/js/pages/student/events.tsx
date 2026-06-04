import { Head, router } from '@inertiajs/react';
import { Search, Calendar, MapPin, Clock, Users, Filter, CheckCircle2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { store as registerEvent, destroy as cancelEvent } from '@/actions/App/Http/Controllers/Student/RegistrationController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource } from '@/types';

interface EventsProps {
    events: { data: EventResource[] };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Browse Events', href: '/student/events' },
];

const FALLBACK_IMAGE =
    'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&q=80&w=800';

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

export default function Events({ events }: EventsProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [selectedEvent, setSelectedEvent] = useState<EventResource | null>(null);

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
                organizationName(event).toLowerCase().includes(query);
            const matchesCategory = selectedCategory === 'all' || event.category === selectedCategory;
            return matchesSearch && matchesCategory;
        });
    }, [events.data, searchQuery, selectedCategory]);

    const handleRegister = (event: EventResource) => {
        router.post(registerEvent.url(event.id), {}, {
            preserveScroll: true,
            onSuccess: () => setSelectedEvent(null),
        });
    };

    const handleCancel = (event: EventResource) => {
        router.delete(cancelEvent.url(event.id), {
            preserveScroll: true,
            onSuccess: () => setSelectedEvent(null),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Browse Events" />

            <div className="flex flex-col gap-8 p-4 md:p-8 max-w-7xl mx-auto">
                <div className="flex flex-col gap-4 border-b border-sidebar-border pb-8">
                    <h1 className="text-3xl font-bold tracking-tight">Browse Campus Events</h1>
                    <p className="text-muted-foreground text-lg">
                        Find and register for exciting activities happening around campus.
                    </p>
                </div>

                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search events or organizations..."
                            className="pl-10"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
                        <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="flex gap-2">
                            {categories.map((category) => (
                                <Badge
                                    key={category}
                                    variant={selectedCategory === category ? 'default' : 'outline'}
                                    className="cursor-pointer whitespace-nowrap px-4 py-1 capitalize"
                                    onClick={() => setSelectedCategory(category)}
                                >
                                    {category}
                                </Badge>
                            ))}
                        </div>
                    </div>
                </div>

                {filteredEvents.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredEvents.map((event) => (
                            <Card key={event.id} className="overflow-hidden flex flex-col hover:shadow-lg transition-shadow border-sidebar-border h-full">
                                <div className="relative aspect-video">
                                    <img
                                        src={event.banner_image || FALLBACK_IMAGE}
                                        alt={event.title}
                                        className="object-cover w-full h-full"
                                    />
                                    <Badge className="absolute top-2 right-2 shadow-sm capitalize">{event.category}</Badge>
                                    {event.is_registered && (
                                        <Badge className="absolute top-2 left-2 bg-green-500/90 text-white border-none shadow-sm">
                                            <CheckCircle2 className="mr-1 size-3" /> Registered
                                        </Badge>
                                    )}
                                </div>
                                <CardHeader className="flex-1">
                                    <CardTitle className="line-clamp-2">{event.title}</CardTitle>
                                    <CardDescription className="font-medium text-primary">
                                        {organizationName(event)}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3 font-medium">
                                    <div className="flex items-center text-sm text-muted-foreground gap-2">
                                        <Calendar className="h-4 w-4" />
                                        <span>{formatDate(event.start_datetime)}</span>
                                    </div>
                                    <div className="flex items-center text-sm text-muted-foreground gap-2">
                                        <Clock className="h-4 w-4" />
                                        <span>{formatTimeRange(event.start_datetime, event.end_datetime)}</span>
                                    </div>
                                    <div className="flex items-center text-sm text-muted-foreground gap-2">
                                        <MapPin className="h-4 w-4" />
                                        <span>{event.venue ?? 'Venue TBA'}</span>
                                    </div>
                                </CardContent>
                                <CardFooter className="pt-0 pb-6 pr-6 pl-6">
                                    <Dialog>
                                        <DialogTrigger asChild>
                                            <Button className="w-full" variant="secondary" onClick={() => setSelectedEvent(event)}>
                                                View Details
                                            </Button>
                                        </DialogTrigger>
                                        <DialogContent className="sm:max-w-[600px] overflow-hidden">
                                            <DialogHeader>
                                                <div className="aspect-video w-full rounded-lg overflow-hidden mb-4">
                                                    <img
                                                        src={selectedEvent?.banner_image || FALLBACK_IMAGE}
                                                        alt={selectedEvent?.title}
                                                        className="w-full h-full object-cover"
                                                    />
                                                </div>
                                                <Badge className="w-fit mb-2 capitalize">{selectedEvent?.category}</Badge>
                                                <DialogTitle className="text-2xl">{selectedEvent?.title}</DialogTitle>
                                                <DialogDescription className="text-base font-medium text-primary">
                                                    Hosted by {selectedEvent ? organizationName(selectedEvent) : ''}
                                                </DialogDescription>
                                            </DialogHeader>

                                            <div className="space-y-4 py-4">
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <Calendar className="h-4 w-4 text-muted-foreground" />
                                                        <span>{formatDate(selectedEvent?.start_datetime ?? null)}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <Clock className="h-4 w-4 text-muted-foreground" />
                                                        <span>{formatTimeRange(selectedEvent?.start_datetime ?? null, selectedEvent?.end_datetime ?? null)}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <MapPin className="h-4 w-4 text-muted-foreground" />
                                                        <span>{selectedEvent?.venue ?? 'Venue TBA'}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <Users className="h-4 w-4 text-muted-foreground" />
                                                        <span>
                                                            {selectedEvent?.registrations_count ?? 0}
                                                            {selectedEvent?.max_participants ? ` / ${selectedEvent.max_participants}` : ''} Registered
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="h-px bg-sidebar-border my-2" />

                                                <div>
                                                    <h4 className="font-semibold mb-2">About this event</h4>
                                                    <p className="text-muted-foreground leading-relaxed">
                                                        {selectedEvent?.description || 'No description provided.'}
                                                    </p>
                                                </div>
                                            </div>

                                            <DialogFooter className="flex-col sm:flex-row gap-2">
                                                <Button variant="outline" className="sm:flex-1" onClick={() => setSelectedEvent(null)}>
                                                    Close
                                                </Button>
                                                {selectedEvent?.is_registered ? (
                                                    <Button
                                                        variant="destructive"
                                                        className="sm:flex-1"
                                                        onClick={() => selectedEvent && handleCancel(selectedEvent)}
                                                    >
                                                        Cancel Registration
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        className="sm:flex-1"
                                                        onClick={() => selectedEvent && handleRegister(selectedEvent)}
                                                    >
                                                        Register for Event
                                                    </Button>
                                                )}
                                            </DialogFooter>
                                        </DialogContent>
                                    </Dialog>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-center gap-4">
                        <div className="bg-sidebar p-4 rounded-full">
                            <Search className="h-10 w-10 text-muted-foreground" />
                        </div>
                        <h3 className="text-xl font-semibold">No events found</h3>
                        <p className="text-muted-foreground max-w-xs">
                            We couldn't find any events matching your search or filters. Try checking other categories.
                        </p>
                        <Button variant="outline" onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}>
                            Clear all filters
                        </Button>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
