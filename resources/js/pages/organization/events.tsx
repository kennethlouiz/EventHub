import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    Calendar,
    CalendarDays,
    Clock,
    LayoutGrid,
    MapPin,
    Pencil,
    Plus,
    Search,
    ShieldAlert,
    Trash2,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';

import {
    archive,
    create,
    destroy,
    edit,
    show,
    unarchive,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import { showForEvent as eventParticipants } from '@/actions/App/Http/Controllers/Organization/ParticipantController';
import { EventBanner } from '@/components/events/event-banner';
import InputError from '@/components/input-error';
import LastActorNote from '@/components/last-actor-note';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import {
    formatEventDateRange,
    formatEventTimeRange,
} from '@/lib/event-datetime';
import type { BreadcrumbItem, EventResource, PaginatedResponse } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Events Management', href: '/organization/events' },
];

interface EventsProps {
    events: PaginatedResponse<EventResource>;
    tab?: 'active' | 'archived';
    activeCount?: number;
    archivedCount?: number;
}

const STATUS_STYLES: Record<string, string> = {
    draft: 'bg-muted text-muted-foreground',
    published: 'bg-blue-500/90 text-white border-none',
    ongoing: 'bg-green-500/90 text-white border-none',
    completed: 'bg-slate-500/90 text-white border-none',
    cancelled: 'bg-destructive text-destructive-foreground border-none',
};

export default function Events({
    events,
    tab = 'active',
    activeCount = 0,
    archivedCount = 0,
}: EventsProps) {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(
        auth.workspace?.department ?? auth.user.department,
    );
    const [search, setSearch] = useState('');
    const [eventToArchive, setEventToArchive] = useState<EventResource | null>(
        null,
    );
    const [eventToUnarchive, setEventToUnarchive] =
        useState<EventResource | null>(null);
    const [eventToDelete, setEventToDelete] = useState<EventResource | null>(
        null,
    );
    const deleteForm = useForm({ password: '' });

    const isArchivedTab = tab === 'archived';

    const visibleEvents = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) {
            return events.data;
        }
        return events.data.filter((event) =>
            event.title.toLowerCase().includes(query),
        );
    }, [events.data, search]);

    const handleTabChange = (nextTab: 'active' | 'archived') => {
        router.get(
            '/organization/events',
            { tab: nextTab },
            { preserveState: true, replace: true },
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

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Events Management" />
            <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-center">
                    <div>
                        <h2 className="text-3xl font-bold tracking-tight">
                            Events Management
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground md:text-base">
                            Create, edit, and manage your organization&apos;s
                            activities.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center rounded-lg border border-border bg-muted/40 p-1 shadow-2xs">
                            <Button
                                variant="secondary"
                                size="sm"
                                className="h-9 gap-1.5 text-xs font-semibold shadow-xs"
                            >
                                <LayoutGrid className="h-3.5 w-3.5" />
                                <span>List View</span>
                            </Button>
                            <Button
                                asChild
                                variant="ghost"
                                size="sm"
                                className="h-9 gap-1.5 text-xs font-medium"
                            >
                                <Link href="/organization/calendar">
                                    <CalendarDays className="h-3.5 w-3.5" />
                                    <span>Calendar View</span>
                                </Link>
                            </Button>
                        </div>

                        <Button
                            size="default"
                            className="h-9 gap-2 px-4"
                            asChild
                        >
                            <Link href={create.url()}>
                                <Plus className="h-4 w-4" />
                                Create New Event
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* Section Tabs: Active Events vs Archived Events */}
                <div className="flex gap-2 border-b border-border">
                    <button
                        type="button"
                        onClick={() => handleTabChange('active')}
                        className={`flex cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-all ${
                            !isArchivedTab
                                ? 'border-primary text-primary'
                                : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        <span>Active Events</span>
                        <Badge
                            variant={!isArchivedTab ? 'default' : 'secondary'}
                            className="rounded-full px-2 py-0 text-xs"
                        >
                            {activeCount}
                        </Badge>
                    </button>
                    <button
                        type="button"
                        onClick={() => handleTabChange('archived')}
                        className={`flex cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-all ${
                            isArchivedTab
                                ? 'border-primary text-primary'
                                : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        <Archive className="h-4 w-4" />
                        <span>Archived Events</span>
                        <Badge
                            variant={isArchivedTab ? 'default' : 'secondary'}
                            className="rounded-full px-2 py-0 text-xs"
                        >
                            {archivedCount}
                        </Badge>
                    </button>
                </div>

                <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder={
                                isArchivedTab
                                    ? 'Search archived events...'
                                    : 'Search your events...'
                            }
                            className="h-11 pl-10"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <p className="text-sm text-muted-foreground">
                        {events.meta.total}{' '}
                        {isArchivedTab
                            ? 'archived event(s)'
                            : 'active event(s)'}
                    </p>
                </div>

                {visibleEvents.length === 0 ? (
                    isArchivedTab ? (
                        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border/70 py-20 text-center">
                            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
                                <Archive className="h-7 w-7" />
                            </div>
                            <span className="mt-4 text-lg font-semibold">
                                No archived events
                            </span>
                            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                                Events that your organization archives will be
                                safely stored here. They remain accessible and
                                visible to registered students in their records.
                            </p>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border/70 py-20 text-center">
                            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <Plus className="h-8 w-8" />
                            </div>
                            <span className="mt-4 text-lg font-semibold">
                                No events yet
                            </span>
                            <p className="mt-2 max-w-[260px] text-sm text-muted-foreground">
                                Create your first event to start gathering
                                participants.
                            </p>
                            <Button className="mt-4" asChild>
                                <Link href={create.url()}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    Create New Event
                                </Link>
                            </Button>
                        </div>
                    )
                ) : (
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {visibleEvents.map((event) => {
                            const registered = event.registrations_count ?? 0;
                            const capacity = event.max_participants ?? 0;
                            const progress =
                                capacity > 0
                                    ? Math.min(
                                          100,
                                          (registered / capacity) * 100,
                                      )
                                    : 0;
                            const isEventArchived =
                                Boolean(event.is_archived) || isArchivedTab;
                            const currentOrgId =
                                auth.workspace?.id ?? auth.user?.id;
                            const isOwner =
                                !event.organization_id ||
                                event.organization_id === currentOrgId;

                            return (
                                <Card
                                    key={event.id}
                                    className={`group flex flex-col overflow-hidden border-border/70 transition-all duration-300 hover:border-primary/50 ${
                                        isEventArchived ? 'opacity-90' : ''
                                    }`}
                                >
                                    <Link
                                        href={show.url(event.id)}
                                        className="flex flex-1 flex-col"
                                    >
                                        <div className="relative h-48 w-full overflow-hidden bg-muted">
                                            <EventBanner
                                                src={event.banner_image}
                                                alt={event.title}
                                                department={
                                                    event.organization
                                                        ?.department
                                                }
                                                className="h-full w-full"
                                            />
                                            <div className="absolute top-4 right-4 flex items-center gap-1.5">
                                                {isEventArchived && (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-amber-500/40 bg-amber-500/20 font-semibold text-amber-500 backdrop-blur-sm"
                                                    >
                                                        <Archive className="mr-1 h-3 w-3" />
                                                        Archived
                                                    </Badge>
                                                )}
                                                <Badge
                                                    className={
                                                        STATUS_STYLES[
                                                            event.status
                                                        ] ?? ''
                                                    }
                                                >
                                                    <span className="capitalize">
                                                        {event.status ===
                                                        'completed'
                                                            ? 'Completed'
                                                            : event.status}
                                                    </span>
                                                </Badge>
                                            </div>
                                            <div className="absolute top-4 left-4">
                                                <Badge
                                                    variant="outline"
                                                    className="bg-background/80 capitalize backdrop-blur-sm"
                                                >
                                                    {event.category}
                                                </Badge>
                                            </div>
                                        </div>

                                        <CardHeader className="p-5 pb-2">
                                            <CardTitle className="line-clamp-1 text-xl">
                                                {event.title}
                                            </CardTitle>
                                            <LastActorNote
                                                actor={event.last_actor}
                                            />
                                        </CardHeader>

                                        <CardContent className="flex flex-1 flex-col gap-4 p-5 pt-2">
                                            <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                                                <div className="flex items-center gap-2">
                                                    <Calendar className="h-4 w-4 text-primary" />
                                                    <span>
                                                        {formatEventDateRange(
                                                            event.start_datetime,
                                                            event.end_datetime,
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Clock className="h-4 w-4 text-primary" />
                                                    <span>
                                                        {formatEventTimeRange(
                                                            event.start_datetime,
                                                            event.end_datetime,
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <MapPin className="h-4 w-4 text-primary" />
                                                    <span>
                                                        {event.venue ??
                                                            'Venue TBA'}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="mt-auto flex flex-col gap-2 pt-4">
                                                <div className="flex items-center justify-between text-xs font-medium tracking-wider text-muted-foreground uppercase">
                                                    <span>Registered</span>
                                                    <span>
                                                        {registered}
                                                        {capacity > 0
                                                            ? ` / ${capacity}`
                                                            : ''}
                                                    </span>
                                                </div>
                                                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                                    <div
                                                        className={`h-full ${deptColors?.className || 'bg-primary'}`}
                                                        style={{
                                                            width: `${progress}%`,
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Link>

                                    <CardFooter className="gap-2 border-t border-border/50 bg-muted/20 p-4">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="flex-1"
                                            asChild
                                        >
                                            <Link
                                                href={eventParticipants.url(
                                                    event.id,
                                                )}
                                            >
                                                <Users className="mr-2 h-4 w-4" />
                                                Participants
                                            </Link>
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-9 w-9"
                                            asChild
                                        >
                                            <Link href={edit.url(event.id)}>
                                                <Pencil className="h-4 w-4" />
                                            </Link>
                                        </Button>
                                        {isEventArchived ? (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="h-9 gap-1.5 px-3 text-xs text-muted-foreground hover:bg-primary/10 hover:text-primary"
                                                title="Restore from archive"
                                                onClick={() =>
                                                    setEventToUnarchive(event)
                                                }
                                            >
                                                <ArchiveRestore className="h-4 w-4" />
                                                <span className="hidden sm:inline">
                                                    Restore
                                                </span>
                                            </Button>
                                        ) : (
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-9 w-9 text-muted-foreground hover:bg-amber-500/10 hover:text-amber-600"
                                                title="Archive event"
                                                onClick={() =>
                                                    setEventToArchive(event)
                                                }
                                            >
                                                <Archive className="h-4 w-4" />
                                            </Button>
                                        )}
                                        {isOwner && (
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-9 w-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                                title="Delete event"
                                                onClick={() => openDelete(event)}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        )}
                                    </CardFooter>
                                </Card>
                            );
                        })}
                    </div>
                )}

                <Pagination meta={events.meta} />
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
                                (auth as any).workspace?.id ??
                                (auth as any).organization?.id ??
                                auth.user?.id;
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
                                <InputError message={deleteForm.errors.password} />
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
                                    &rdquo; to your active events list?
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
