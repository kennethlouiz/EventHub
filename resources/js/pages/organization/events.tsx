import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    CalendarDays,
    ChevronDown,
    LayoutGrid,
    LoaderCircle,
    Plus,
    Search,
    ShieldAlert,
    Trash2,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { index as calendar } from '@/actions/App/Http/Controllers/Organization/CalendarController';
import {
    archive,
    create,
    destroy,
    index,
    unarchive,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import InputError from '@/components/input-error';
import { OrganizationEventCard } from '@/components/organization/event-card';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource, PaginatedResponse } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Events Management', href: index.url() },
];

type EventCollection = PaginatedResponse<EventResource>;
interface EventsProps {
    recentEvents: EventCollection | null;
    cancelledEvents: EventCollection | null;
    completedEvents: EventCollection | null;
    archivedEvents: EventCollection | null;
    filters: { search: string };
    tab: 'active' | 'archived';
    activeCount: number;
    archivedCount: number;
}

type EventActions = {
    onArchive: (event: EventResource) => void;
    onRestore: (event: EventResource) => void;
    onDelete: (event: EventResource) => void;
};

function EventSection({
    id,
    title,
    description,
    events,
    emptyText,
    collapsed = false,
    expanded,
    onExpandedChange,
    ...actions
}: EventActions & {
    id: string;
    title: string;
    description: string;
    events: EventCollection;
    emptyText: string;
    collapsed?: boolean;
    expanded?: boolean;
    onExpandedChange?: (open: boolean) => void;
}) {
    const content = (
        <div className="space-y-4">
            {events.data.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {events.data.map((event) => (
                        <OrganizationEventCard
                            key={event.id}
                            event={event}
                            {...actions}
                        />
                    ))}
                </div>
            ) : (
                <p className="rounded-xl border border-dashed border-border px-4 py-7 text-center text-sm text-muted-foreground">
                    {emptyText}
                </p>
            )}
            <Pagination meta={events.meta} preserveState />
        </div>
    );
    if (collapsed) {
        return (
            <Collapsible open={expanded} onOpenChange={onExpandedChange}>
                <section
                    id={id}
                    aria-labelledby={id + '-heading'}
                    className="rounded-xl border border-border bg-muted/10"
                >
                    <h2 id={id + '-heading'}>
                        <CollapsibleTrigger className="flex w-full items-center gap-2 p-4 text-left text-base font-semibold hover:bg-muted/30 focus-visible:outline-ring">
                            {title}
                            <Badge
                                variant="secondary"
                                className="rounded-full text-xs"
                            >
                                {events.meta.total}
                            </Badge>
                            <ChevronDown
                                className={
                                    'ml-auto size-4 text-muted-foreground transition-transform motion-reduce:transition-none ' +
                                    (expanded ? 'rotate-180' : '')
                                }
                            />
                        </CollapsibleTrigger>
                    </h2>
                    <CollapsibleContent className="space-y-4 px-4 pb-4">
                        <p className="text-sm text-muted-foreground">
                            {description}
                        </p>
                        {content}
                    </CollapsibleContent>
                </section>
            </Collapsible>
        );
    }
    return (
        <section
            id={id}
            aria-labelledby={id + '-heading'}
            className="space-y-4"
        >
            <div className="space-y-1">
                <h2
                    id={id + '-heading'}
                    className="flex items-center gap-2 text-lg font-semibold"
                >
                    {title}
                    <Badge variant="secondary" className="rounded-full text-xs">
                        {events.meta.total}
                    </Badge>
                </h2>
                <p className="text-sm text-muted-foreground">{description}</p>
            </div>
            {content}
        </section>
    );
}

export default function Events(props: EventsProps) {
    return <EventsContent key={props.tab} {...props} />;
}

function EventsContent({
    recentEvents,
    cancelledEvents,
    completedEvents,
    archivedEvents,
    filters,
    tab,
    activeCount,
    archivedCount,
}: EventsProps) {
    const { auth } = usePage().props;
    const [search, setSearch] = useState(filters.search);
    const [committedSearch, setCommittedSearch] = useState(filters.search);
    const [isSearching, setIsSearching] = useState(false);
    const [cancelledExpanded, setCancelledExpanded] = useState(
        Boolean(filters.search && cancelledEvents?.meta.total),
    );
    const [eventToArchive, setEventToArchive] = useState<EventResource | null>(
        null,
    );
    const [eventToUnarchive, setEventToUnarchive] =
        useState<EventResource | null>(null);
    const [eventToDelete, setEventToDelete] = useState<EventResource | null>(
        null,
    );
    const deleteForm = useForm({ password: '' });
    const searchTimer = useRef<number | null>(null);
    const searchCancel = useRef<{ cancel: () => void } | null>(null);
    const searchVersion = useRef(0);
    const isArchivedTab = tab === 'archived';
    const matchingCount = isArchivedTab
        ? (archivedEvents?.meta.total ?? 0)
        : (recentEvents?.meta.total ?? 0) +
          (cancelledEvents?.meta.total ?? 0) +
          (completedEvents?.meta.total ?? 0);

    if (committedSearch !== filters.search) {
        setCommittedSearch(filters.search);
        setSearch(filters.search);
        setIsSearching(false);
        setCancelledExpanded(
            Boolean(filters.search && cancelledEvents?.meta.total),
        );
    }

    useEffect(
        () => () => {
            if (searchTimer.current !== null)
                window.clearTimeout(searchTimer.current);
            searchCancel.current?.cancel();
        },
        [],
    );

    const cancelPendingSearch = () => {
        searchVersion.current += 1;
        if (searchTimer.current !== null)
            window.clearTimeout(searchTimer.current);
        searchCancel.current?.cancel();
        searchCancel.current = null;
    };

    const handleSearchChange = (value: string) => {
        cancelPendingSearch();
        setSearch(value);
        const query = value.trim();
        if (query === filters.search) {
            setIsSearching(false);
            return;
        }
        setIsSearching(true);
        const version = searchVersion.current;
        searchTimer.current = window.setTimeout(() => {
            router.get(
                index.url(),
                { tab, search: query || undefined },
                {
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                    onCancelToken: (token) => {
                        searchCancel.current = token;
                    },
                    onFinish: () => {
                        if (version === searchVersion.current) {
                            searchCancel.current = null;
                            setIsSearching(false);
                        }
                    },
                },
            );
        }, 300);
    };

    const handleTabChange = (nextTab: 'active' | 'archived') => {
        if (nextTab === tab) return;
        cancelPendingSearch();
        router.get(
            index.url(),
            { tab: nextTab, search: search.trim() || undefined },
            { preserveState: true, preserveScroll: true },
        );
    };

    const confirmArchive = () => {
        if (!eventToArchive) {
            return;
        }
        router.post(
            archive.url(eventToArchive.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setEventToArchive(null),
            },
        );
    };

    const openDelete = (event: EventResource) => {
        deleteForm.reset();
        deleteForm.clearErrors();
        setEventToDelete(event);
    };

    const confirmDelete = (submitEvent: FormEvent) => {
        submitEvent.preventDefault();

        if (!eventToDelete) {
            return;
        }

        deleteForm.delete(destroy.url(eventToDelete.id), {
            preserveScroll: true,
            onSuccess: () => {
                setEventToDelete(null);
                deleteForm.reset();
            },
        });
    };

    const confirmUnarchive = () => {
        if (!eventToUnarchive) {
            return;
        }
        router.post(
            unarchive.url(eventToUnarchive.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setEventToUnarchive(null),
            },
        );
    };

    const actions: EventActions = {
        onArchive: setEventToArchive,
        onRestore: setEventToUnarchive,
        onDelete: openDelete,
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Events Management" />
            <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-8">
                <header className="flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-center">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                            Events Management
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Create, edit, and manage your organization’s
                            activities.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center rounded-lg border border-border bg-muted/40 p-1">
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                className="gap-1.5 text-xs"
                                aria-pressed="true"
                            >
                                <LayoutGrid className="size-3.5" />
                                List View
                            </Button>
                            <Button
                                asChild
                                variant="ghost"
                                size="sm"
                                className="gap-1.5 text-xs"
                            >
                                <Link href={calendar.url()}>
                                    <CalendarDays className="size-3.5" />
                                    Calendar View
                                </Link>
                            </Button>
                        </div>
                        <Button asChild size="sm">
                            <Link href={create.url()}>
                                <Plus className="size-4" />
                                Create New Event
                            </Link>
                        </Button>
                    </div>
                </header>
                <nav
                    aria-label="Event lists"
                    className="flex gap-2 border-b border-border"
                >
                    {(
                        [
                            {
                                key: 'active',
                                label: 'Events',
                                count: activeCount,
                            },
                            {
                                key: 'archived',
                                label: 'Archived Events',
                                count: archivedCount,
                            },
                        ] as const
                    ).map((item) => (
                        <button
                            key={item.key}
                            type="button"
                            onClick={() => handleTabChange(item.key)}
                            aria-current={tab === item.key ? 'page' : undefined}
                            className={
                                'flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold transition-colors focus-visible:outline-ring ' +
                                (tab === item.key
                                    ? 'border-primary text-primary'
                                    : 'border-transparent text-muted-foreground hover:text-foreground')
                            }
                        >
                            {item.key === 'archived' && (
                                <Archive className="size-4" />
                            )}
                            {item.label}
                            <Badge
                                variant={
                                    tab === item.key ? 'default' : 'secondary'
                                }
                                className="rounded-full text-xs"
                            >
                                {item.count}
                            </Badge>
                        </button>
                    ))}
                </nav>
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="relative w-full sm:max-w-sm">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            aria-label={
                                isArchivedTab
                                    ? 'Search archived events'
                                    : 'Search your events'
                            }
                            placeholder={
                                isArchivedTab
                                    ? 'Search archived events...'
                                    : 'Search your events...'
                            }
                            value={search}
                            maxLength={100}
                            onChange={(event) =>
                                handleSearchChange(event.target.value)
                            }
                            className="h-10 pr-9 pl-9"
                        />
                        {search && (
                            <button
                                type="button"
                                aria-label="Clear search"
                                onClick={() => handleSearchChange('')}
                                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-ring"
                            >
                                <X className="size-4" />
                            </button>
                        )}
                    </div>
                    <p
                        className="flex items-center gap-2 text-xs text-muted-foreground"
                        role="status"
                        aria-live="polite"
                    >
                        {isSearching ? (
                            <>
                                <LoaderCircle className="size-3.5 animate-spin" />
                                Searching...
                            </>
                        ) : (
                            <>
                                {matchingCount}{' '}
                                {filters.search ? 'matching ' : ''}
                                {matchingCount === 1 ? 'event' : 'events'}
                            </>
                        )}
                    </p>
                </div>
                {matchingCount === 0 ? (
                    <div className="rounded-xl border border-dashed border-border px-5 py-10 text-center">
                        <h2 className="text-base font-semibold">
                            {filters.search
                                ? 'No events found'
                                : isArchivedTab
                                  ? 'No archived events'
                                  : 'No events yet'}
                        </h2>
                        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                            {filters.search
                                ? 'Try another event title or clear the search.'
                                : isArchivedTab
                                  ? 'Archived events appear here. They remain separate from the Events list.'
                                  : 'Create your first event to start gathering participants.'}
                        </p>
                        {filters.search ? (
                            <Button
                                type="button"
                                variant="outline"
                                className="mt-4"
                                onClick={() => handleSearchChange('')}
                            >
                                Clear search
                            </Button>
                        ) : (
                            !isArchivedTab && (
                                <Button asChild className="mt-4">
                                    <Link href={create.url()}>
                                        <Plus className="size-4" />
                                        Create New Event
                                    </Link>
                                </Button>
                            )
                        )}
                    </div>
                ) : isArchivedTab ? (
                    archivedEvents && (
                        <EventSection
                            id="archived-events"
                            title="Archived Events"
                            description="Previously archived events. Restore an event to return it to the appropriate section."
                            events={archivedEvents}
                            emptyText="No archived events on this page."
                            {...actions}
                        />
                    )
                ) : (
                    <div className="space-y-8">
                        {recentEvents && (
                            <EventSection
                                id="recent-events"
                                title="Recent Events"
                                description="Draft, published, and ongoing events, with the newest created first."
                                events={recentEvents}
                                emptyText="No recent events match this view."
                                {...actions}
                            />
                        )}
                        {cancelledEvents && cancelledEvents.meta.total > 0 && (
                            <EventSection
                                id="cancelled-events"
                                title="Cancelled Events"
                                description="Cancelled events, with the newest created first."
                                events={cancelledEvents}
                                emptyText="No cancelled events on this page."
                                collapsed
                                expanded={cancelledExpanded}
                                onExpandedChange={setCancelledExpanded}
                                {...actions}
                            />
                        )}
                        {completedEvents && (
                            <EventSection
                                id="completed-events"
                                title="Completed Events"
                                description="Completed events, with the most recently ended first."
                                events={completedEvents}
                                emptyText="No completed events match this view."
                                {...actions}
                            />
                        )}
                    </div>
                )}
            </div>

            {/* Archive Confirmation Dialog */}
            <Dialog
                open={eventToArchive !== null}
                onOpenChange={(open) => !open && setEventToArchive(null)}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    {eventToArchive &&
                        (() => {
                            const currentOrgId =
                                auth.workspace?.id ?? auth.user.id;
                            const creatorOrgName =
                                eventToArchive.organization?.name ||
                                'the primary organization';
                            const isOwner =
                                !eventToArchive.organization_id ||
                                eventToArchive.organization_id === currentOrgId;

                            if (!isOwner) {
                                return (
                                    <>
                                        <DialogHeader>
                                            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
                                                <ShieldAlert className="h-6 w-6" />
                                            </div>
                                            <DialogTitle className="text-center text-lg">
                                                Cannot Archive Event
                                            </DialogTitle>
                                            <DialogDescription className="pt-2 text-center text-sm">
                                                This event was created by{' '}
                                                <span className="font-semibold text-foreground">
                                                    {creatorOrgName}
                                                </span>
                                                . As a collaborator, your
                                                organization cannot archive this
                                                event. Only the primary
                                                organizer can archive it.
                                            </DialogDescription>
                                        </DialogHeader>
                                        <DialogFooter className="mt-4 sm:justify-center">
                                            <Button
                                                className="w-full rounded-xl px-6 sm:w-auto"
                                                onClick={() =>
                                                    setEventToArchive(null)
                                                }
                                            >
                                                Got it
                                            </Button>
                                        </DialogFooter>
                                    </>
                                );
                            }

                            return (
                                <>
                                    <DialogHeader>
                                        <DialogTitle>Archive Event</DialogTitle>
                                        <DialogDescription className="space-y-2 pt-2 text-left">
                                            <span>
                                                Are you sure you want to archive
                                                &ldquo;
                                                <strong>
                                                    {eventToArchive.title}
                                                </strong>
                                                &rdquo;?
                                            </span>
                                            <span className="block text-xs text-muted-foreground">
                                                This will move the event to your
                                                organization&apos;s Archived
                                                section. Registered students can
                                                still see the event and access
                                                their certificates and records.
                                                You can restore it anytime.
                                            </span>
                                        </DialogDescription>
                                    </DialogHeader>
                                    <DialogFooter className="gap-2 sm:gap-0">
                                        <Button
                                            variant="outline"
                                            onClick={() =>
                                                setEventToArchive(null)
                                            }
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            className="bg-amber-600 text-white hover:bg-amber-700"
                                            onClick={confirmArchive}
                                        >
                                            <Archive className="mr-2 h-4 w-4" />
                                            Archive Event
                                        </Button>
                                    </DialogFooter>
                                </>
                            );
                        })()}
                </DialogContent>
            </Dialog>

            <Dialog
                open={eventToDelete !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setEventToDelete(null);
                        deleteForm.reset();
                        deleteForm.clearErrors();
                    }
                }}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    {eventToDelete && (
                        <form onSubmit={confirmDelete} className="space-y-4">
                            <DialogHeader>
                                <DialogTitle>Delete event</DialogTitle>
                                <DialogDescription className="space-y-2 pt-2 text-left">
                                    <span>
                                        Permanently delete &ldquo;
                                        <strong>{eventToDelete.title}</strong>
                                        &rdquo;? Registrations, attendance, and
                                        certificates for this event are removed
                                        and cannot be restored.
                                    </span>
                                </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-2">
                                <Label htmlFor="delete-event-password">
                                    Confirm with your password
                                </Label>
                                <Input
                                    id="delete-event-password"
                                    type="password"
                                    autoComplete="current-password"
                                    value={deleteForm.data.password}
                                    onChange={(inputEvent) =>
                                        deleteForm.setData(
                                            'password',
                                            inputEvent.target.value,
                                        )
                                    }
                                    placeholder="Account password"
                                />
                                <InputError
                                    message={deleteForm.errors.password}
                                />
                            </div>
                            <DialogFooter className="gap-2 sm:gap-0">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setEventToDelete(null)}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    variant="destructive"
                                    disabled={
                                        deleteForm.processing ||
                                        deleteForm.data.password.trim() === ''
                                    }
                                >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete event
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* Unarchive / Restore Confirmation Dialog */}
            <Dialog
                open={eventToUnarchive !== null}
                onOpenChange={(open) => !open && setEventToUnarchive(null)}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    {eventToUnarchive && (
                        <>
                            <DialogHeader>
                                <DialogTitle>Restore Event</DialogTitle>
                                <DialogDescription className="pt-2">
                                    Restore &ldquo;
                                    <strong>{eventToUnarchive.title}</strong>
                                    &rdquo; to your events list?
                                </DialogDescription>
                            </DialogHeader>
                            <DialogFooter className="gap-2 sm:gap-0">
                                <Button
                                    variant="outline"
                                    onClick={() => setEventToUnarchive(null)}
                                >
                                    Cancel
                                </Button>
                                <Button onClick={confirmUnarchive}>
                                    <ArchiveRestore className="mr-2 h-4 w-4" />
                                    Restore Event
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
