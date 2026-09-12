import { Head, Link, router } from '@inertiajs/react';
import {
    CalendarDays,
    LayoutGrid,
    Search,
    MoreHorizontal,
    XCircle,
    Clock,
    CheckCircle2,
    Star,
    Users,
    Building2,
    Calendar,
    Trash2,
    Eye,
    X,
    MapPin,
    ExternalLink,
} from 'lucide-react';
import { useState } from 'react';

import { update as updateEvent, destroy as destroyEvent } from '@/actions/App/Http/Controllers/Admin/EventController';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource, PaginatedResponse } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Events', href: '/admin/events' },
];

interface EventsProps {
    events: PaginatedResponse<EventResource>;
    stats: { total: number; ongoing: number; completed: number; cancelled: number };
    filters: { search: string };
}

const STATUS_STYLES: Record<string, string> = {
    completed: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
    ongoing: 'bg-green-500/10 text-green-600 border-green-500/20',
    cancelled: 'bg-red-500/10 text-red-600 border-red-500/20',
    published: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
    draft: 'bg-muted text-muted-foreground',
};

function formatDate(iso: string | null): string {
    if (!iso) {
        return 'TBA';
    }
    return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function organizationLabel(event: EventResource): string {
    return event.organization?.acronym || event.organization?.name || 'Unknown';
}

function EventDetailsModal({
    event,
    onClose,
    onToggleFeature,
}: {
    event: EventResource;
    onClose: () => void;
    onToggleFeature: (event: EventResource) => void;
}) {
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden max-h-[90vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="p-6 border-b flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                variant="secondary"
                                className={`capitalize ${STATUS_STYLES[event.status] ?? ''}`}
                            >
                                {event.status === 'completed' ? 'Completed' : event.status}
                            </Badge>
                            <Badge variant="outline" className="capitalize text-xs">
                                {event.category_label || event.category}
                            </Badge>
                            {event.is_featured && (
                                <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20 text-xs flex items-center gap-1">
                                    <Star className="h-3 w-3 fill-yellow-500" /> Featured
                                </Badge>
                            )}
                        </div>
                        <h3 className="font-bold text-xl leading-tight truncate pt-1">
                            {event.title}
                        </h3>
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5" />
                            Hosted by <span className="font-semibold text-foreground">{organizationLabel(event)}</span>
                        </p>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-lg shrink-0"
                        onClick={onClose}
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </div>

                {/* Body Content */}
                <div className="p-6 space-y-6 overflow-y-auto flex-1 text-sm">
                    {/* Banner Preview if available */}
                    {event.banner_image && (
                        <div className="relative w-full h-44 rounded-xl overflow-hidden border border-border bg-muted">
                            <img
                                src={event.banner_image}
                                alt={event.title}
                                className="w-full h-full object-cover"
                            />
                        </div>
                    )}

                    {/* Event Stats Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-muted/40 p-4 rounded-xl border border-border/50">
                        <div>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                Registrations
                            </span>
                            <span className="text-lg font-black">
                                {event.registrations_count ?? 0}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                Capacity
                            </span>
                            <span className="text-lg font-black">
                                {event.max_participants ? event.max_participants : 'Unlimited'}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                Fee
                            </span>
                            <span className="text-lg font-black">
                                {event.fee && event.fee > 0 ? `₱${event.fee}` : 'Free'}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                Attendance
                            </span>
                            <span className="text-sm font-bold">
                                {event.attendance_required ? 'Required' : 'Optional'}
                            </span>
                        </div>
                    </div>

                    {/* Schedule & Location */}
                    <div className="space-y-3">
                        <div className="flex items-start gap-3 p-3 rounded-xl bg-muted/20 border border-border/40">
                            <Calendar className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wider">Date &amp; Time</p>
                                <p className="font-medium text-sm text-foreground">
                                    {formatDate(event.start_datetime)}
                                    {event.end_datetime && ` — ${formatDate(event.end_datetime)}`}
                                </p>
                            </div>
                        </div>

                        {event.venue && (
                            <div className="flex items-start gap-3 p-3 rounded-xl bg-muted/20 border border-border/40">
                                <MapPin className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                                <div>
                                    <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wider">Location / Venue</p>
                                    <p className="font-medium text-sm text-foreground">{event.venue}</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Description */}
                    {event.description && (
                        <div className="space-y-1.5">
                            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                Event Description
                            </span>
                            <p className="text-foreground text-xs leading-relaxed bg-muted/50 rounded-xl p-4 border border-border/40 whitespace-pre-wrap">
                                {event.description}
                            </p>
                        </div>
                    )}
                </div>

                {/* Footer Controls */}
                <div className="p-4 bg-muted/20 border-t border-border flex items-center justify-between gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        className="rounded-xl gap-1.5"
                        onClick={() => onToggleFeature(event)}
                    >
                        <Star className={`h-4 w-4 ${event.is_featured ? 'fill-yellow-500 text-yellow-500' : ''}`} />
                        {event.is_featured ? 'Unfeature' : 'Feature'}
                    </Button>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" className="rounded-xl" onClick={onClose}>
                            Close
                        </Button>
                        <Button asChild size="sm" className="rounded-xl gap-1">
                            <Link href={`/student/events/${event.id}`}>
                                <ExternalLink className="h-4 w-4" /> View Public Page
                            </Link>
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function AllEvents({ events, stats, filters }: EventsProps) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [viewingEvent, setViewingEvent] = useState<EventResource | null>(null);

    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/admin/events', { search }, { preserveState: true, preserveScroll: true });
    };

    const toggleFeature = (event: EventResource) => {
        router.patch(updateEvent.url(event.id), { is_featured: !event.is_featured }, { preserveScroll: true });
    };

    const cancelEvent = (event: EventResource) => {
        router.patch(updateEvent.url(event.id), { status: 'cancelled' }, { preserveScroll: true });
    };

    const remove = (event: EventResource) => {
        router.delete(destroyEvent.url(event.id), { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Events" />

            {viewingEvent && (
                <EventDetailsModal
                    event={viewingEvent}
                    onClose={() => setViewingEvent(null)}
                    onToggleFeature={toggleFeature}
                />
            )}

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Events</h2>
                        <p className="text-muted-foreground text-sm">Monitor and control all events across the EventHub platform.</p>
                    </div>

                    <div className="flex items-center rounded-lg border border-border bg-muted/40 p-1 shadow-2xs self-start sm:self-auto">
                        <Button variant="secondary" size="sm" className="h-8 text-xs gap-1.5 font-semibold shadow-xs">
                            <LayoutGrid className="h-3.5 w-3.5" />
                            <span>List View</span>
                        </Button>
                        <Button asChild variant="ghost" size="sm" className="h-8 text-xs gap-1.5 font-medium">
                            <Link href="/admin/calendar">
                                <CalendarDays className="h-3.5 w-3.5" />
                                <span>Calendar View</span>
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card className="border-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300">
                                <CalendarDays className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Events</p>
                                <p className="text-2xl font-black">{stats.total}</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-green-500/10 text-green-600">
                                <Clock className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Ongoing</p>
                                <p className="text-2xl font-black">{stats.ongoing}</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-purple-500/10 text-purple-600">
                                <CheckCircle2 className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Completed</p>
                                <p className="text-2xl font-black">{stats.completed}</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-red-500/10 text-red-600">
                                <XCircle className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Cancelled</p>
                                <p className="text-2xl font-black">{stats.cancelled}</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Global Event List Table */}
                <Card className="border-border shadow-sm overflow-hidden">
                    <CardHeader className="border-b py-4 space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Calendar className="h-5 w-5 text-primary" /> Platform-wide Events
                                </CardTitle>
                                <CardDescription>Monitor event activity and participation rates.</CardDescription>
                            </div>
                            <form onSubmit={submitSearch} className="flex items-center gap-2">
                                <div className="relative w-full md:w-64">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        className="pl-9 h-10 rounded-xl"
                                        placeholder="Search events..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                    />
                                </div>
                            </form>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/30">
                                    <TableHead className="font-bold">Event Title</TableHead>
                                    <TableHead className="font-bold">Organizer</TableHead>
                                    <TableHead className="font-bold">Date</TableHead>
                                    <TableHead className="font-bold text-center">Registrations</TableHead>
                                    <TableHead className="font-bold">Status</TableHead>
                                    <TableHead className="text-right font-bold">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {events.data.map((event) => (
                                    <TableRow key={event.id} className="hover:bg-muted/50 transition-colors">
                                        <TableCell>
                                            <div
                                                className="flex flex-col cursor-pointer group"
                                                onClick={() => setViewingEvent(event)}
                                            >
                                                <span className="font-bold text-sm flex items-center gap-1.5 group-hover:text-primary transition-colors">
                                                    {event.title}
                                                    {event.is_featured && <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />}
                                                </span>
                                                <span className="text-[10px] text-muted-foreground uppercase tracking-widest capitalize">{event.category}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                                                <span className="text-sm font-medium">{organizationLabel(event)}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm text-muted-foreground">{formatDate(event.start_datetime)}</TableCell>
                                        <TableCell className="text-center">
                                            <div className="flex items-center justify-center gap-1.5">
                                                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                                                <span className="text-sm font-bold">{event.registrations_count ?? 0}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="secondary" className={`capitalize ${STATUS_STYLES[event.status] ?? ''}`}>
                                                {event.status === 'completed' ? 'Completed' : event.status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="w-48 rounded-xl">
                                                    <DropdownMenuLabel>Event Controls</DropdownMenuLabel>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => setViewingEvent(event)}>
                                                        <Eye className="h-4 w-4" /> View Details
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => toggleFeature(event)}>
                                                        <Star className="h-4 w-4" /> {event.is_featured ? 'Unfeature' : 'Feature'} Event
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem className="gap-2 cursor-pointer text-orange-500" onClick={() => cancelEvent(event)}>
                                                        <XCircle className="h-4 w-4" /> Cancel Event
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem className="gap-2 cursor-pointer text-destructive" onClick={() => remove(event)}>
                                                        <Trash2 className="h-4 w-4" /> Delete Event
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {events.data.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={6} className="text-center text-muted-foreground py-10">
                                            No events found.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                        <div className="p-4 border-t">
                            <Pagination meta={events.meta} />
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
