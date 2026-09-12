import { Head, Link, router, usePage } from '@inertiajs/react';
import { Plus, Search, Users, Pencil, Trash2, Calendar, CalendarDays, LayoutGrid, MapPin, Clock, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';

import { create, destroy, edit, show } from '@/actions/App/Http/Controllers/Organization/EventController';
import { showForEvent as eventParticipants } from '@/actions/App/Http/Controllers/Organization/ParticipantController';
import LastActorNote from '@/components/last-actor-note';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import { formatEventDateRange, formatEventTimeRange } from '@/lib/event-datetime';
import type { BreadcrumbItem, EventResource, PaginatedResponse } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Events Management', href: '/organization/events' },
];

interface EventsProps {
    events: PaginatedResponse<EventResource>;
}

const STATUS_STYLES: Record<string, string> = {
    draft: 'bg-muted text-muted-foreground',
    published: 'bg-blue-500/90 text-white border-none',
    ongoing: 'bg-green-500/90 text-white border-none',
    completed: 'bg-slate-500/90 text-white border-none',
    cancelled: 'bg-destructive text-destructive-foreground border-none',
};

export default function Events({ events }: EventsProps) {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(auth.workspace?.department ?? auth.user.department);
    const [search, setSearch] = useState('');
    const [eventToDelete, setEventToDelete] = useState<EventResource | null>(null);

    const visibleEvents = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) {
            return events.data;
        }
        return events.data.filter((event) => event.title.toLowerCase().includes(query));
    }, [events.data, search]);

    const confirmDelete = () => {
        if (!eventToDelete) {
            return;
        }
        router.delete(destroy.url(eventToDelete.id), {
            preserveScroll: true,
            onFinish: () => setEventToDelete(null),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Events Management" />
            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
                    <div>
                        <h2 className="text-3xl font-bold tracking-tight">Events Management</h2>
                        <p className="text-muted-foreground text-sm md:text-base mt-1">Create, edit, and manage your organization's activities.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center rounded-lg border border-border bg-muted/40 p-1 shadow-2xs">
                            <Button variant="secondary" size="sm" className="h-9 text-xs gap-1.5 font-semibold shadow-xs">
                                <LayoutGrid className="h-3.5 w-3.5" />
                                <span>List View</span>
                            </Button>
                            <Button asChild variant="ghost" size="sm" className="h-9 text-xs gap-1.5 font-medium">
                                <Link href="/organization/calendar">
                                    <CalendarDays className="h-3.5 w-3.5" />
                                    <span>Calendar View</span>
                                </Link>
                            </Button>
                        </div>

                        <Button size="default" className="h-9 px-4 gap-2" asChild>
                            <Link href={create.url()}>
                                <Plus className="h-4 w-4" />
                                Create New Event
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search your events..."
                            className="pl-10 h-11"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <p className="text-sm text-muted-foreground">{events.meta.total} total events</p>
                </div>

                {visibleEvents.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border/70 py-20 text-center">
                        <div className="h-14 w-14 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                            <Plus className="h-8 w-8" />
                        </div>
                        <span className="mt-4 font-semibold text-lg">No events yet</span>
                        <p className="text-muted-foreground text-sm max-w-[260px] mt-2">
                            Create your first event to start gathering participants.
                        </p>
                        <Button className="mt-4" asChild>
                            <Link href={create.url()}>
                                <Plus className="mr-2 h-4 w-4" />
                                Create New Event
                            </Link>
                        </Button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {visibleEvents.map((event) => {
                            const registered = event.registrations_count ?? 0;
                            const capacity = event.max_participants ?? 0;
                            const progress = capacity > 0 ? Math.min(100, (registered / capacity) * 100) : 0;

                            return (
                                <Card key={event.id} className="overflow-hidden flex flex-col group border-border/70 hover:border-primary/50 transition-all duration-300">
                                    <Link href={show.url(event.id)} className="flex flex-1 flex-col">
                                        <div className="relative h-48 w-full overflow-hidden bg-muted">
                                            {event.banner_image ? (
                                                <img
                                                    src={event.banner_image}
                                                    className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
                                                    alt={event.title}
                                                />
                                            ) : (
                                                <div className={`flex h-full w-full items-center justify-center ${deptColors?.className ?? 'bg-primary'} opacity-90`}>
                                                    <Calendar className="h-12 w-12 text-white/80" />
                                                </div>
                                            )}
                                            <div className="absolute top-4 right-4">
                                                <Badge className={STATUS_STYLES[event.status] ?? ''}>
                                                    <span className="capitalize">
                                                        {event.status === 'completed' ? 'Completed' : event.status}
                                                    </span>
                                                </Badge>
                                            </div>
                                            <div className="absolute top-4 left-4">
                                                <Badge variant="outline" className="bg-background/80 backdrop-blur-sm capitalize">
                                                    {event.category}
                                                </Badge>
                                            </div>
                                        </div>

                                        <CardHeader className="p-5 pb-2">
                                            <CardTitle className="text-xl line-clamp-1">{event.title}</CardTitle>
                                            <LastActorNote actor={event.last_actor} />
                                        </CardHeader>

                                        <CardContent className="p-5 pt-2 flex-1 flex flex-col gap-4">
                                            <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                                                <div className="flex items-center gap-2">
                                                    <Calendar className="h-4 w-4 text-primary" />
                                                    <span>{formatEventDateRange(event.start_datetime, event.end_datetime)}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Clock className="h-4 w-4 text-primary" />
                                                    <span>{formatEventTimeRange(event.start_datetime, event.end_datetime)}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <MapPin className="h-4 w-4 text-primary" />
                                                    <span>{event.venue ?? 'Venue TBA'}</span>
                                                </div>
                                            </div>

                                            <div className="mt-auto pt-4 flex flex-col gap-2">
                                                <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                                    <span>Registered</span>
                                                    <span>
                                                        {registered}
                                                        {capacity > 0 ? ` / ${capacity}` : ''}
                                                    </span>
                                                </div>
                                                <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                                                    <div
                                                        className={`h-full ${deptColors?.className || 'bg-primary'}`}
                                                        style={{ width: `${progress}%` }}
                                                    />
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Link>

                                    <CardFooter className="p-4 border-t border-border/50 bg-muted/20 gap-2">
                                        <Button variant="outline" size="sm" className="flex-1" asChild>
                                            <Link href={eventParticipants.url(event.id)}>
                                                <Users className="mr-2 h-4 w-4" />
                                                Participants
                                            </Link>
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-9 w-9" asChild>
                                            <Link href={edit.url(event.id)}>
                                                <Pencil className="h-4 w-4" />
                                            </Link>
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-9 w-9 text-destructive hover:bg-destructive/10"
                                            onClick={() => setEventToDelete(event)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </CardFooter>
                                </Card>
                            );
                        })}
                    </div>
                )}

                <Pagination meta={events.meta} />
            </div>

            <Dialog open={eventToDelete !== null} onOpenChange={(open) => !open && setEventToDelete(null)}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    {eventToDelete && (
                        (() => {
                            const currentOrgId = (auth as any).workspace?.id ?? (auth as any).organization?.id ?? auth.user?.id;
                            const creatorOrgName = eventToDelete.organization?.name || 'the primary organization';
                            const isOwner = !eventToDelete.organization_id || eventToDelete.organization_id === currentOrgId;

                            if (!isOwner) {
                                return (
                                    <>
                                        <DialogHeader>
                                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-500 mb-2">
                                                <ShieldAlert className="h-6 w-6" />
                                            </div>
                                            <DialogTitle className="text-center text-lg">Cannot Delete Event</DialogTitle>
                                            <DialogDescription className="text-center text-sm pt-2">
                                                This event was created by <span className="font-semibold text-foreground">{creatorOrgName}</span>. As a collaborator, your organization cannot delete this event. Only the primary organizer can delete it.
                                            </DialogDescription>
                                        </DialogHeader>
                                        <DialogFooter className="sm:justify-center mt-4">
                                            <Button className="rounded-xl w-full sm:w-auto px-6" onClick={() => setEventToDelete(null)}>
                                                Got it
                                            </Button>
                                        </DialogFooter>
                                    </>
                                );
                            }

                            return (
                                <>
                                    <DialogHeader>
                                        <DialogTitle>Delete event</DialogTitle>
                                        <DialogDescription>
                                            Are you sure you want to delete "{eventToDelete.title}"? This action cannot be undone and will
                                            remove all related registrations.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <DialogFooter>
                                        <Button variant="outline" onClick={() => setEventToDelete(null)}>
                                            Cancel
                                        </Button>
                                        <Button variant="destructive" onClick={confirmDelete}>
                                            Delete Event
                                        </Button>
                                    </DialogFooter>
                                </>
                            );
                        })()
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
