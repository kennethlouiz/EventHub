import { Head, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    Calendar,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    MapPin,
    MessageSquare,
    Search,
    Sparkles,
    Star,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { index as evaluationsIndex } from '@/actions/App/Http/Controllers/Organization/EvaluationController';
import { EvaluationConsole } from '@/components/events/evaluation-console';
import type { SelectedEvaluation } from '@/components/events/evaluation-console';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface EvaluationEventOption {
    id: number;
    title: string;
    status: string;
    start_datetime?: string | null;
    end_datetime?: string | null;
    category?: string | null;
    competition_kind?: string | null;
    venue?: string | null;
    has_form?: boolean;
    is_active?: boolean;
    questions_count?: number;
    responses_count?: number;
    average_rating?: number | null;
    has_concluded?: boolean;
}

interface EvaluationsPageProps {
    events: EvaluationEventOption[];
    selectedEventId: number | null;
    selected: SelectedEvaluation | null;
}

function formatEventDate(start?: string | null, end?: string | null): string {
    if (!start) {
        if (!end) return 'Schedule TBA';
        return `Until ${new Date(end).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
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

export default function Evaluations({
    events,
    selected,
}: EvaluationsPageProps) {
    const [statusFilter, setStatusFilter] = useState<
        'all' | 'ongoing' | 'upcoming' | 'concluded'
    >('all');
    const [searchQuery, setSearchQuery] = useState('');

    const selectEvent = (eventId: string | number) => {
        router.get(
            evaluationsIndex.url({ query: { event: eventId } }),
            {},
            { preserveScroll: true },
        );
    };

    const backToEvents = () => {
        router.get(evaluationsIndex.url(), {}, { preserveScroll: true });
    };

    const filteredEvents = useMemo(() => {
        return events.filter((event) => {
            const isConcluded =
                event.has_concluded || event.status === 'completed';

            if (statusFilter === 'ongoing' && event.status !== 'ongoing') {
                return false;
            }
            if (
                statusFilter === 'upcoming' &&
                (event.status !== 'published' || isConcluded)
            ) {
                return false;
            }
            if (statusFilter === 'concluded' && !isConcluded) {
                return false;
            }

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const matchTitle = event.title.toLowerCase().includes(q);
                const matchVenue = (event.venue ?? '')
                    .toLowerCase()
                    .includes(q);
                const matchCategory = (event.category ?? '')
                    .toLowerCase()
                    .includes(q);

                return matchTitle || matchVenue || matchCategory;
            }

            return true;
        });
    }, [events, statusFilter, searchQuery]);

    const ongoingCount = events.filter((e) => e.status === 'ongoing').length;
    const upcomingCount = events.filter(
        (e) => e.status === 'published' && !e.has_concluded,
    ).length;
    const concludedCount = events.filter(
        (e) => e.has_concluded || e.status === 'completed',
    ).length;
    const activeCount = events.filter((e) => e.is_active).length;
    const totalResponsesCount = events.reduce(
        (acc, e) => acc + (e.responses_count ?? 0),
        0,
    );

    const eventConcluded = selected
        ? selected.status === 'completed' || selected.has_concluded
        : false;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Evaluations', href: '/organization/evaluations' },
        ...(selected
            ? [
                  {
                      title: selected.title,
                      href: evaluationsIndex.url({
                          query: { event: selected.id },
                      }),
                  },
              ]
            : []),
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head
                title={
                    selected ? `${selected.title} · Evaluations` : 'Evaluations'
                }
            />

            <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 md:p-8">
                {/* When an event is selected: show active evaluation console */}
                {selected ? (
                    <div className="space-y-6">
                        {/* Top bar with back navigation and event switcher */}
                        <div className="flex flex-col gap-4 rounded-xl border bg-card/60 p-4 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-3">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={backToEvents}
                                    className="h-9 gap-1.5"
                                >
                                    <ArrowLeft className="size-4" />
                                    <span>All Events</span>
                                </Button>
                                <div className="hidden h-4 w-px bg-border sm:block" />
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-lg font-bold tracking-tight sm:text-xl">
                                            {selected.title}
                                        </h2>
                                        {eventConcluded ? (
                                            <Badge
                                                variant="outline"
                                                className="gap-1 border-amber-500/40 bg-amber-500/10 text-xs text-amber-500"
                                            >
                                                <Clock className="size-3" />
                                                Concluded
                                            </Badge>
                                        ) : selected.status === 'ongoing' ? (
                                            <Badge className="gap-1.5 border-emerald-500/30 bg-emerald-500/15 text-xs text-emerald-500">
                                                <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                                                Ongoing
                                            </Badge>
                                        ) : (
                                            <Badge
                                                variant="secondary"
                                                className="text-xs"
                                            >
                                                Upcoming
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        {formatEventDate(
                                            selected.start_datetime,
                                            selected.end_datetime,
                                        )}
                                        {selected.venue
                                            ? ` · ${selected.venue}`
                                            : ''}
                                    </p>
                                </div>
                            </div>

                            <div className="flex w-full items-center gap-2 sm:w-72">
                                <Select
                                    value={String(selected.id)}
                                    onValueChange={selectEvent}
                                    disabled={events.length <= 1}
                                >
                                    <SelectTrigger className="h-9 w-full text-xs sm:text-sm">
                                        <SelectValue placeholder="Switch event" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {events.map((ev) => (
                                            <SelectItem
                                                key={ev.id}
                                                value={String(ev.id)}
                                            >
                                                <span className="truncate">
                                                    {ev.title}
                                                </span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <EvaluationConsole
                            selected={selected}
                            averageRating={
                                events.find((event) => event.id === selected.id)
                                    ?.average_rating ?? null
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
                                    <ClipboardCheck className="size-6" />
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                                    Evaluations
                                </h1>
                            </div>
                            <p className="text-sm text-muted-foreground sm:text-base">
                                Select an event below to review student
                                feedback, analyze rating summaries, download CSV
                                and PDF reports, and manage form response
                                acceptance.
                            </p>
                        </div>

                        {/* Stats Summary Highlights */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <Card className="bg-card/60 p-4 backdrop-blur-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground">
                                            Eligible Events
                                        </p>
                                        <p className="mt-1 text-2xl font-bold">
                                            {events.length}
                                        </p>
                                    </div>
                                    <div className="rounded-full bg-primary/10 p-2.5 text-primary">
                                        <Calendar className="size-5" />
                                    </div>
                                </div>
                            </Card>
                            <Card className="bg-card/60 p-4 backdrop-blur-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground">
                                            Accepting Responses
                                        </p>
                                        <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                                            {activeCount}
                                        </p>
                                    </div>
                                    <div className="rounded-full bg-emerald-500/10 p-2.5 text-emerald-600 dark:text-emerald-400">
                                        <Sparkles className="size-5" />
                                    </div>
                                </div>
                            </Card>
                            <Card className="bg-card/60 p-4 backdrop-blur-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground">
                                            Total Responses
                                        </p>
                                        <p className="mt-1 text-2xl font-bold text-primary">
                                            {totalResponsesCount}
                                        </p>
                                    </div>
                                    <div className="rounded-full bg-primary/10 p-2.5 text-primary">
                                        <MessageSquare className="size-5" />
                                    </div>
                                </div>
                            </Card>
                        </div>

                        {/* Search and Filter Row */}
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            {/* Filter Chips */}
                            <div className="scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                                <Button
                                    variant={
                                        statusFilter === 'all'
                                            ? 'default'
                                            : 'outline'
                                    }
                                    size="sm"
                                    onClick={() => setStatusFilter('all')}
                                    className="h-8 shrink-0 text-xs"
                                >
                                    All ({events.length})
                                </Button>
                                <Button
                                    variant={
                                        statusFilter === 'ongoing'
                                            ? 'default'
                                            : 'outline'
                                    }
                                    size="sm"
                                    onClick={() => setStatusFilter('ongoing')}
                                    className="h-8 shrink-0 gap-1.5 text-xs"
                                >
                                    <span className="size-1.5 rounded-full bg-emerald-500" />
                                    Ongoing ({ongoingCount})
                                </Button>
                                <Button
                                    variant={
                                        statusFilter === 'upcoming'
                                            ? 'default'
                                            : 'outline'
                                    }
                                    size="sm"
                                    onClick={() => setStatusFilter('upcoming')}
                                    className="h-8 shrink-0 text-xs"
                                >
                                    Upcoming ({upcomingCount})
                                </Button>
                                <Button
                                    variant={
                                        statusFilter === 'concluded'
                                            ? 'default'
                                            : 'outline'
                                    }
                                    size="sm"
                                    onClick={() => setStatusFilter('concluded')}
                                    className="h-8 shrink-0 text-xs"
                                >
                                    Concluded ({concludedCount})
                                </Button>
                            </div>

                            {/* Search Bar */}
                            <div className="relative w-full sm:w-72">
                                <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    type="text"
                                    placeholder="Search by title, venue..."
                                    value={searchQuery}
                                    onChange={(e) =>
                                        setSearchQuery(e.target.value)
                                    }
                                    className="h-9 pl-8 text-xs sm:text-sm"
                                />
                            </div>
                        </div>

                        {/* Events Grid */}
                        {filteredEvents.length > 0 ? (
                            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                                {filteredEvents.map((event) => {
                                    const isConcluded =
                                        event.has_concluded ||
                                        event.status === 'completed';

                                    return (
                                        <Card
                                            key={event.id}
                                            className="group flex flex-col justify-between overflow-hidden border bg-card/80 backdrop-blur-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md"
                                        >
                                            <CardHeader className="p-4 pb-3 sm:p-5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <Badge
                                                        variant="outline"
                                                        className="text-xs font-semibold tracking-wider uppercase"
                                                    >
                                                        {event.category ||
                                                            'General'}
                                                    </Badge>
                                                    {isConcluded ? (
                                                        <Badge
                                                            variant="outline"
                                                            className="gap-1 border-amber-500/40 bg-amber-500/10 text-xs text-amber-500"
                                                        >
                                                            <Clock className="size-3" />
                                                            Concluded
                                                        </Badge>
                                                    ) : event.status ===
                                                      'ongoing' ? (
                                                        <Badge className="gap-1.5 border-emerald-500/30 bg-emerald-500/15 text-xs text-emerald-500">
                                                            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                                                            Ongoing
                                                        </Badge>
                                                    ) : (
                                                        <Badge
                                                            variant="secondary"
                                                            className="text-xs"
                                                        >
                                                            Upcoming
                                                        </Badge>
                                                    )}
                                                </div>

                                                <CardTitle className="mt-2 line-clamp-2 text-base font-semibold transition-colors group-hover:text-primary sm:text-lg">
                                                    {event.title}
                                                </CardTitle>

                                                <CardDescription className="space-y-1 pt-1 text-xs">
                                                    <div className="flex items-center gap-1.5 text-muted-foreground">
                                                        <Calendar className="size-3.5 shrink-0 text-muted-foreground/80" />
                                                        <span className="truncate">
                                                            {formatEventDate(
                                                                event.start_datetime,
                                                                event.end_datetime,
                                                            )}
                                                        </span>
                                                    </div>
                                                    {event.venue && (
                                                        <div className="flex items-center gap-1.5 text-muted-foreground">
                                                            <MapPin className="size-3.5 shrink-0 text-muted-foreground/80" />
                                                            <span className="truncate">
                                                                {event.venue}
                                                            </span>
                                                        </div>
                                                    )}
                                                </CardDescription>
                                            </CardHeader>

                                            <CardContent className="space-y-3 p-4 pt-0 sm:p-5">
                                                {/* Form Status Badge */}
                                                <div className="flex flex-wrap items-center gap-2">
                                                    {event.is_active ? (
                                                        <Badge className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-[11px] font-normal text-emerald-600 dark:text-emerald-400">
                                                            <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                                                            Accepting Responses
                                                        </Badge>
                                                    ) : event.has_form ? (
                                                        <Badge
                                                            variant="outline"
                                                            className="gap-1 text-[11px] font-normal text-muted-foreground"
                                                        >
                                                            <Clock className="size-3" />
                                                            Responses Closed
                                                        </Badge>
                                                    ) : (
                                                        <Badge
                                                            variant="outline"
                                                            className="gap-1 border-dashed text-[11px] font-normal text-muted-foreground"
                                                        >
                                                            <AlertCircle className="size-3" />
                                                            No Form Created
                                                        </Badge>
                                                    )}
                                                </div>

                                                {/* Responses Count & Average Rating */}
                                                <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                                                    <span className="flex items-center gap-1.5">
                                                        <Users className="size-3.5 text-primary" />
                                                        <strong>
                                                            {event.responses_count ??
                                                                0}
                                                        </strong>{' '}
                                                        response
                                                        {event.responses_count !==
                                                        1
                                                            ? 's'
                                                            : ''}
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                        <Star className="size-3.5 fill-amber-400 text-amber-400" />
                                                        {event.average_rating
                                                            ? `${event.average_rating} / 5`
                                                            : 'No ratings'}
                                                    </span>
                                                </div>
                                            </CardContent>

                                            <CardFooter className="gap-2 p-4 pt-0 sm:p-5">
                                                <Button
                                                    onClick={() =>
                                                        selectEvent(event.id)
                                                    }
                                                    className="h-9 w-full gap-1.5 text-xs sm:text-sm"
                                                >
                                                    <span>
                                                        View Evaluations
                                                    </span>
                                                    <ArrowRight className="size-4" />
                                                </Button>
                                            </CardFooter>
                                        </Card>
                                    );
                                })}
                            </div>
                        ) : (
                            /* Empty State */
                            <Card className="flex flex-col items-center justify-center border-dashed p-8 text-center sm:p-12">
                                <div className="mb-3 rounded-full bg-muted p-3 text-muted-foreground">
                                    <ClipboardCheck className="size-8" />
                                </div>
                                <h3 className="text-base font-semibold sm:text-lg">
                                    No events found
                                </h3>
                                <p className="mt-1 mb-4 max-w-sm text-xs text-muted-foreground sm:text-sm">
                                    {searchQuery || statusFilter !== 'all'
                                        ? 'No events matched your current search or filter criteria. Try resetting your filters.'
                                        : 'You have no published or completed events eligible for evaluations at this time.'}
                                </p>
                                {(searchQuery || statusFilter !== 'all') && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            setSearchQuery('');
                                            setStatusFilter('all');
                                        }}
                                        className="text-xs"
                                    >
                                        Reset Filters
                                    </Button>
                                )}
                            </Card>
                        )}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
