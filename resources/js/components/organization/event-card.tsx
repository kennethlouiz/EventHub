import { Link, usePage } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    Calendar,
    Clock,
    LayoutGrid,
    MapPin,
    MoreHorizontal,
    Pencil,
    Trash2,
    Trophy,
} from 'lucide-react';
import {
    edit,
    show,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import { index as sportsIndex } from '@/actions/App/Http/Controllers/Organization/SportController';
import { EventBanner } from '@/components/events/event-banner';
import LastActorNote from '@/components/last-actor-note';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    eventScheduleStatusLabel,
    formatEventSchedule,
    formatEventScheduleTime,
} from '@/lib/event-datetime';
import type { EventResource } from '@/types';

const STATUS_STYLES: Record<string, string> = {
    draft: 'bg-muted text-muted-foreground',
    published: 'border-none bg-blue-500/90 text-white',
    ongoing: 'border-none bg-green-500/90 text-white',
    completed: 'border-none bg-slate-500/90 text-white',
    cancelled: 'bg-destructive text-destructive-foreground',
};

export function OrganizationEventCard({
    event,
    onArchive,
    onRestore,
    onDelete,
}: {
    event: EventResource;
    onArchive: (event: EventResource) => void;
    onRestore: (event: EventResource) => void;
    onDelete: (event: EventResource) => void;
}) {
    const { auth } = usePage().props;
    const isArchived = Boolean(event.is_archived || event.archived_at);
    const organizationId = auth.workspace?.id ?? auth.user.id;
    const isOwner =
        !event.organization_id || event.organization_id === organizationId;
    const registered = event.registrations_count ?? 0;
    const canOpenCompetition =
        event.category === 'competition' &&
        event.event_access?.effective_duties.includes('sports');

    return (
        <Card className="group flex min-w-0 flex-col gap-0 overflow-hidden border-border/70 py-0 transition-colors hover:border-primary/50">
            <Link
                href={show.url(event.id)}
                aria-label={'Overview for ' + event.title}
                className="flex flex-1 flex-col focus-visible:outline-ring"
            >
                <div className="relative h-28 shrink-0 overflow-hidden bg-muted">
                    <EventBanner
                        src={event.banner_image}
                        alt={event.title}
                        department={event.organization?.department}
                        className="h-full w-full"
                        iconClassName="size-8"
                        imgClassName="motion-reduce:transform-none motion-reduce:transition-none"
                    />
                    <Badge
                        variant="outline"
                        className="absolute top-2 left-2 max-w-[48%] truncate bg-background/90 text-[10px] capitalize backdrop-blur-sm"
                    >
                        {event.category}
                    </Badge>
                    <Badge
                        className={
                            'absolute top-2 right-2 text-[10px] capitalize ' +
                            (STATUS_STYLES[event.status] ?? '')
                        }
                    >
                        {eventScheduleStatusLabel(event, event.status)}
                    </Badge>
                    {isArchived && (
                        <Badge
                            variant="outline"
                            className="absolute bottom-2 left-2 gap-1 border-amber-500/30 bg-background/90 text-[10px] text-amber-700 dark:text-amber-300"
                        >
                            <Archive className="size-3" />
                            Archived
                        </Badge>
                    )}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4">
                    <div className="min-w-0 space-y-1">
                        <h3
                            className="line-clamp-2 min-h-10 text-base leading-5 font-semibold"
                            title={event.title}
                        >
                            {event.title}
                        </h3>
                        <div
                            className="min-h-4 min-w-0"
                            title={
                                event.last_actor?.name
                                    ? 'Edited by ' + event.last_actor.name
                                    : undefined
                            }
                        >
                            <LastActorNote
                                actor={event.last_actor}
                                className="truncate text-[11px] leading-4 text-muted-foreground"
                            />
                        </div>
                    </div>
                    <div className="space-y-1.5 text-xs text-muted-foreground">
                        <p className="flex items-center gap-2">
                            <Calendar className="size-3.5 shrink-0 text-primary" />
                            <span>
                                {formatEventSchedule(event)}
                            </span>
                        </p>
                        <p className="flex items-center gap-2">
                            <Clock className="size-3.5 shrink-0 text-primary" />
                            <span>
                                {formatEventScheduleTime(event)}
                            </span>
                        </p>
                        <p className="flex min-w-0 items-center gap-2">
                            <MapPin className="size-3.5 shrink-0 text-primary" />
                            <span
                                className="truncate"
                                title={event.venue || 'Venue TBA'}
                            >
                                {event.venue || 'Venue TBA'}
                            </span>
                        </p>
                    </div>
                </div>
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-muted/15 px-3 py-2.5">
                <p className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                        {registered}
                        {event.max_participants
                            ? ' / ' + event.max_participants
                            : ''}
                    </span>{' '}
                    registered
                </p>
                <div className="flex items-center gap-1">
                    {canOpenCompetition && (
                        <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 px-2.5 text-xs"
                        >
                            <Link href={sportsIndex({ query: { event: event.id } })}>
                                <Trophy className="size-3.5" />
                                Competition
                            </Link>
                        </Button>
                    )}
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 px-2.5 text-xs"
                    >
                        <Link href={show.url(event.id)}>
                            <LayoutGrid className="size-3.5" />
                            Overview
                        </Link>
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8"
                                aria-label={'Actions for ' + event.title}
                            >
                                <MoreHorizontal className="size-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                                <Link href={edit.url(event.id)}>
                                    <Pencil className="size-4" />
                                    Edit event
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onSelect={() =>
                                    isArchived
                                        ? onRestore(event)
                                        : onArchive(event)
                                }
                            >
                                {isArchived ? (
                                    <ArchiveRestore className="size-4" />
                                ) : (
                                    <Archive className="size-4" />
                                )}
                                {isArchived ? 'Restore event' : 'Archive event'}
                            </DropdownMenuItem>
                            {isOwner && (
                                <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        className="text-destructive focus:text-destructive"
                                        onSelect={() => onDelete(event)}
                                    >
                                        <Trash2 className="size-4" />
                                        Delete event
                                    </DropdownMenuItem>
                                </>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
        </Card>
    );
}
