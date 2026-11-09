import { Head, router, usePoll } from '@inertiajs/react';
import {
    AlertCircle,
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    Calendar,
    CheckCircle2,
    Clock,
    MapPin,
    QrCode,
    Search,
    Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { index as attendanceIndex } from '@/actions/App/Http/Controllers/Organization/AttendanceController';
import QrAttendancePanel from '@/components/attendance/qr-attendance-panel';
import type { SessionAttendance } from '@/components/attendance/qr-attendance-panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { isEventCompleted } from '@/lib/event-registration';
import type { AttendanceSessionResource, BreadcrumbItem, EventResource } from '@/types';

interface AttendanceEventOption {
    id: number;
    title: string;
    status: string;
    start_datetime?: string | null;
    end_datetime?: string | null;
    category?: string | null;
    competition_kind?: string | null;
    venue?: string | null;
    sessions_count?: number;
    registered_count?: number;
    attendances_count?: number;
    has_open_session?: boolean;
    open_session_name?: string | null;
    has_concluded?: boolean;
}

interface AttendancePageProps {
    events: AttendanceEventOption[];
    selectedEventId: number | null;
    selectedEvent: EventResource | null;
    sessions: AttendanceSessionResource[];
    openSession: AttendanceSessionResource | null;
    selectedSessionId: number | null;
    registeredCount: number;
    sessionAttendances: SessionAttendance[];
}

function formatEventDate(start?: string | null, end?: string | null): string {
    if (!start) {
        return 'Schedule TBA';
    }

    const startDate = new Date(start);
    const dateStr = startDate.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
    const timeStr = startDate.toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
    });

    if (!end) {
        return `${dateStr} · ${timeStr}`;
    }

    const endDate = new Date(end);
    const isSameDay = startDate.toDateString() === endDate.toDateString();
    const endTimeStr = endDate.toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
    });

    if (isSameDay) {
        return `${dateStr} · ${timeStr} – ${endTimeStr}`;
    }

    const endDateStr = endDate.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });

    return `${dateStr} – ${endDateStr}`;
}

export default function Attendance({
    events,
    selectedEventId,
    selectedEvent,
    sessions,
    openSession,
    selectedSessionId,
    registeredCount,
    sessionAttendances,
}: AttendancePageProps) {
    const [statusFilter, setStatusFilter] = useState<'all' | 'ongoing' | 'upcoming' | 'concluded'>('all');
    const [searchQuery, setSearchQuery] = useState('');

    const { start: startHubPolling, stop: stopHubPolling } = usePoll(
        5000,
        { only: ['events'] },
        { autoStart: !selectedEvent, keepAlive: true },
    );

    useEffect(() => {
        if (!selectedEvent) {
            startHubPolling();
        } else {
            stopHubPolling();
        }
    }, [selectedEvent, startHubPolling, stopHubPolling]);

    const eventConcluded = selectedEvent
        ? isEventCompleted(selectedEvent) || (events.find((e) => e.id === selectedEvent.id)?.has_concluded ?? false)
        : false;

    const selectEvent = (eventId: string) => {
        router.get(
            attendanceIndex.url({ query: { event: eventId } }),
            {},
            { preserveScroll: true },
        );
    };

    const backToEvents = () => {
        router.get(
            attendanceIndex.url(),
            {},
            { preserveScroll: true },
        );
    };

    const filteredEvents = useMemo(() => {
        return events.filter((event) => {
            const isConcluded = event.has_concluded || event.status === 'completed';

            if (statusFilter === 'ongoing' && event.status !== 'ongoing') {
                return false;
            }
            if (statusFilter === 'upcoming' && (event.status !== 'published' || isConcluded)) {
                return false;
            }
            if (statusFilter === 'concluded' && !isConcluded) {
                return false;
            }

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const matchTitle = event.title.toLowerCase().includes(q);
                const matchVenue = (event.venue ?? '').toLowerCase().includes(q);
                const matchCategory = (event.category ?? '').toLowerCase().includes(q);

                return matchTitle || matchVenue || matchCategory;
            }

            return true;
        });
    }, [events, statusFilter, searchQuery]);

    const ongoingCount = events.filter((e) => e.status === 'ongoing').length;
    const upcomingCount = events.filter((e) => e.status === 'published' && !e.has_concluded).length;
    const concludedCount = events.filter((e) => e.has_concluded || e.status === 'completed').length;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'QR Attendance', href: '/organization/attendance' },
        ...(selectedEvent ? [{ title: selectedEvent.title, href: attendanceIndex.url({ query: { event: selectedEvent.id } }) }] : []),
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={selectedEvent ? `${selectedEvent.title} · QR Attendance` : 'QR Attendance'} />

            <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 md:p-8">
                {/* When an event is selected: show active scanner and session appearance */}
                {selectedEvent ? (
                    <div className="space-y-6">
                        {/* Top bar with back navigation and event switcher */}
                        <div className="flex flex-col gap-4 rounded-xl border bg-card/60 p-4 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-3">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={backToEvents}
                                    className="gap-1.5 h-9"
                                >
                                    <ArrowLeft className="size-4" />
                                    <span>All Events</span>
                                </Button>
                                <div className="h-4 w-px bg-border hidden sm:block" />
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                                            {selectedEvent.title}
                                        </h2>
                                        {eventConcluded ? (
                                            <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-500 gap-1 text-xs">
                                                <Clock className="size-3" />
                                                Concluded
                                            </Badge>
                                        ) : selectedEvent.status === 'ongoing' ? (
                                            <Badge className="border-emerald-500/30 bg-emerald-500/15 text-emerald-500 gap-1.5 text-xs">
                                                <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                                                Ongoing
                                            </Badge>
                                        ) : (
                                            <Badge variant="secondary" className="text-xs">
                                                Upcoming
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        {formatEventDate(selectedEvent.start_datetime, selectedEvent.end_datetime)}
                                        {selectedEvent.venue ? ` · ${selectedEvent.venue}` : ''}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 w-full sm:w-72">
                                <Select
                                    value={String(selectedEvent.id)}
                                    onValueChange={selectEvent}
                                    disabled={events.length <= 1}
                                >
                                    <SelectTrigger className="w-full h-9 text-xs sm:text-sm">
                                        <SelectValue placeholder="Switch event" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {events.map((ev) => (
                                            <SelectItem key={ev.id} value={String(ev.id)}>
                                                <span className="truncate">{ev.title}</span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <QrAttendancePanel
                            selectedEvent={selectedEvent}
                            selectedEventId={selectedEventId}
                            sessions={sessions}
                            openSession={openSession}
                            selectedSessionId={selectedSessionId}
                            registeredCount={registeredCount}
                            sessionAttendances={sessionAttendances}
                            sessionPageUrl={(sessionId) =>
                                attendanceIndex.url({
                                    query: {
                                        event: selectedEventId!,
                                        session: sessionId,
                                    },
                                })
                            }
                        />
                    </div>
                ) : (
                    /* Initial View: Event Cards Selection Hub */
                    <div className="space-y-6">
                        {/* Page Header */}
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                                    <QrCode className="size-6" />
                                </div>
                                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                                    QR Attendance
                                </h1>
                            </div>
                            <p className="text-sm sm:text-base text-muted-foreground">
                                Select an event below to manage attendance sessions, scan attendee QR codes, and monitor check-ins.
                            </p>
                        </div>

                        {/* Search and Filter Row */}
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            {/* Filter Chips */}
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                                <Button
                                    variant={statusFilter === 'all' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setStatusFilter('all')}
                                    className="h-8 text-xs shrink-0"
                                >
                                    All ({events.length})
                                </Button>
                                <Button
                                    variant={statusFilter === 'ongoing' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setStatusFilter('ongoing')}
                                    className="h-8 text-xs shrink-0"
                                >
                                    Ongoing ({ongoingCount})
                                </Button>
                                <Button
                                    variant={statusFilter === 'upcoming' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setStatusFilter('upcoming')}
                                    className="h-8 text-xs shrink-0"
                                >
                                    Upcoming ({upcomingCount})
                                </Button>
                                <Button
                                    variant={statusFilter === 'concluded' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setStatusFilter('concluded')}
                                    className="h-8 text-xs shrink-0"
                                >
                                    Concluded ({concludedCount})
                                </Button>
                            </div>

                            {/* Search Input */}
                            <div className="relative w-full sm:w-72">
                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                                <Input
                                    type="search"
                                    placeholder="Search events..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-8 text-xs sm:text-sm h-9"
                                />
                            </div>
                        </div>

                        {/* Event Cards Grid */}
                        {events.length === 0 ? (
                            <Card className="border-dashed">
                                <CardHeader className="text-center py-12">
                                    <div className="mx-auto rounded-full bg-muted p-4 text-muted-foreground mb-3">
                                        <QrCode className="size-8" />
                                    </div>
                                    <CardTitle>No attendance events</CardTitle>
                                    <CardDescription className="max-w-md mx-auto">
                                        Enable &ldquo;Attendance is required&rdquo; when creating or editing an event to manage QR attendance sessions and scanning here.
                                    </CardDescription>
                                </CardHeader>
                            </Card>
                        ) : filteredEvents.length === 0 ? (
                            <Card className="border-dashed">
                                <CardHeader className="text-center py-10">
                                    <CardTitle className="text-base">No matching events</CardTitle>
                                    <CardDescription>
                                        No events found matching your search or active filter tab.
                                    </CardDescription>
                                    <div className="pt-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                                setStatusFilter('all');
                                                setSearchQuery('');
                                            }}
                                        >
                                            Reset Filters
                                        </Button>
                                    </div>
                                </CardHeader>
                            </Card>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                {filteredEvents.map((event) => {
                                    const isConcluded = event.has_concluded || event.status === 'completed';

                                    return (
                                        <Card
                                            key={event.id}
                                            onClick={() => selectEvent(String(event.id))}
                                            className="group relative flex flex-col justify-between overflow-hidden rounded-xl border bg-card transition-all duration-200 hover:shadow-lg hover:border-primary/50 cursor-pointer"
                                        >
                                            <CardHeader className="space-y-3 pb-3">
                                                <div className="flex items-center justify-between gap-2">
                                                    {event.category && (
                                                        <Badge variant="secondary" className="capitalize text-xs font-normal">
                                                            {event.category}
                                                        </Badge>
                                                    )}
                                                    {isConcluded ? (
                                                        <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-500 gap-1 text-xs">
                                                            <Clock className="size-3" />
                                                            Concluded
                                                        </Badge>
                                                    ) : event.status === 'ongoing' ? (
                                                        <Badge className="border-emerald-500/30 bg-emerald-500/15 text-emerald-500 gap-1.5 text-xs">
                                                            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                                                            Ongoing
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="outline" className="text-xs">
                                                            Upcoming
                                                        </Badge>
                                                    )}
                                                </div>

                                                <CardTitle className="text-lg font-bold leading-snug group-hover:text-primary transition-colors line-clamp-2">
                                                    {event.title}
                                                </CardTitle>

                                                <div className="space-y-1.5 text-xs text-muted-foreground">
                                                    <div className="flex items-center gap-1.5">
                                                        <Calendar className="size-3.5 shrink-0 text-muted-foreground" />
                                                        <span className="truncate">
                                                            {formatEventDate(event.start_datetime, event.end_datetime)}
                                                        </span>
                                                    </div>
                                                    {event.venue && (
                                                        <div className="flex items-center gap-1.5">
                                                            <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                                                            <span className="truncate">{event.venue}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </CardHeader>

                                            <CardContent className="space-y-3 py-2">
                                                {/* Stats pills */}
                                                <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/40 p-2.5 text-center">
                                                    <div>
                                                        <p className="text-base font-bold">
                                                            {event.registered_count ?? 0}
                                                        </p>
                                                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                                                            Registered
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-base font-bold">
                                                            {event.sessions_count ?? 0}
                                                        </p>
                                                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                                                            Sessions
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-base font-bold">
                                                            {event.attendances_count ?? 0}
                                                        </p>
                                                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                                                            Check-ins
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Live session callout */}
                                                {event.has_open_session && !isConcluded && (
                                                    <div className="flex items-center gap-2 rounded-md bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                                        <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                                                        <span>Open now: {event.open_session_name ?? 'Session'}</span>
                                                    </div>
                                                )}

                                                {/* Concluded message alert */}
                                                {isConcluded && (
                                                    <div className="flex items-start gap-2 rounded-md bg-amber-500/10 px-2.5 py-2 text-xs text-amber-700 dark:text-amber-300">
                                                        <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
                                                        <span>Event has ended · QR attendance is unavailable</span>
                                                    </div>
                                                )}
                                            </CardContent>

                                            <CardFooter className="pt-2">
                                                {isConcluded ? (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="w-full justify-between group-hover:bg-accent"
                                                    >
                                                        <span>View Attendance Records</span>
                                                        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        size="sm"
                                                        className="w-full justify-between group-hover:shadow-sm"
                                                    >
                                                        <span>Manage Attendance & Scan</span>
                                                        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                                                    </Button>
                                                )}
                                            </CardFooter>
                                        </Card>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
