import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    Calendar,
    ChevronRight,
    Clock,
    ExternalLink,
    MapPin,
    Scale,
    ShieldAlert,
    Sparkles,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';

import {
    archive,
    destroy,
    index,
    show,
    unarchive,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import { EventBanner } from '@/components/events/event-banner';
import { ManageEventCollaborators } from '@/components/events/manage-event-collaborators';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import {
    formatEventDateWithWeekday,
    formatEventTimeRange,
    formatEventScheduleDetails,
} from '@/lib/event-datetime';
import type {
    BreadcrumbItem,
    EventResource,
    OrganizationSummary,
} from '@/types';

const BRACKET_LABELS: Record<string, string> = {
    none: 'None',
    single_elimination: 'Single Elimination',
    double_elimination: 'Double Elimination',
    round_robin: 'Round Robin',
};

interface ShowEventProps {
    event: { data: EventResource };
    collaboratorOrganizations?: OrganizationSummary[];
}

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
    if (value === null || value === undefined || value === '') {
        return null;
    }

    return (
        <div className="grid gap-1 border-b border-border/60 py-3 last:border-0 sm:grid-cols-[10rem_1fr] sm:gap-4">
            <dt className="text-sm font-medium text-muted-foreground">
                {label}
            </dt>
            <dd className="text-sm whitespace-pre-wrap">{value}</dd>
        </div>
    );
}

export default function ShowEvent({
    event: eventProp,
    collaboratorOrganizations = [],
}: ShowEventProps) {
    const event = eventProp.data;
    const { auth } = usePage().props;
    const [confirmArchive, setConfirmArchive] = useState(false);
    const [confirmUnarchive, setConfirmUnarchive] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const deleteForm = useForm({ password: '' });

    const isArchived = Boolean(event.is_archived || event.archived_at);
    const currentOrgId = auth.workspace?.id ?? auth.user?.id;
    const isOwner =
        !event.organization_id || event.organization_id === currentOrgId;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: index.url() },
        { title: event.title, href: show.url(event.id) },
    ];

    const registered = event.registrations_count ?? 0;
    const capacity = event.max_participants;
    const attendance = event.attendances_count ?? 0;
    const feeLabel =
        event.fee != null && event.fee > 0
            ? `₱${event.fee.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            : 'Free';

    const capacityLabel = capacity
        ? `${registered} / ${capacity} registered`
        : `${registered} registered`;
    const summary = `${capacityLabel} · ${attendance} attended · ${feeLabel}`;

    const handleArchive = () => {
        router.post(
            archive.url(event.id),
            {},
            {
                onFinish: () => setConfirmArchive(false),
            },
        );
    };

    const handleUnarchive = () => {
        router.post(
            unarchive.url(event.id),
            {},
            {
                onFinish: () => setConfirmUnarchive(false),
            },
        );
    };

    const handleDelete = (submitEvent: FormEvent) => {
        submitEvent.preventDefault();

        deleteForm.delete(destroy.url(event.id), {
            onSuccess: () => {
                setConfirmDelete(false);
                deleteForm.reset();
            },
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={event.title} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    {event.event_access?.can_manage_collaborators && (
                        <ManageEventCollaborators
                            event={event}
                            organizations={collaboratorOrganizations}
                        />
                    )}
                    {event.event_access && !event.event_access.is_owner && (
                        <p className="text-sm text-muted-foreground">
                            Your organization can use the assigned event tools.
                            Other tools remain locked.
                        </p>
                    )}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm text-muted-foreground">
                                {summary}
                            </p>
                            {isArchived && (
                                <Badge
                                    variant="outline"
                                    className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                >
                                    <Archive className="mr-1 h-3 w-3" />
                                    Archived
                                </Badge>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {isArchived ? (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setConfirmUnarchive(true)}
                                >
                                    <ArchiveRestore className="mr-2 h-4 w-4 text-emerald-600" />
                                    Restore to Active
                                </Button>
                            ) : (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="border-amber-300 text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:border-amber-800 dark:text-amber-400 dark:hover:bg-amber-950/40"
                                    onClick={() => setConfirmArchive(true)}
                                >
                                    <Archive className="mr-2 h-4 w-4" />
                                    Archive Event
                                </Button>
                            )}
                            {isOwner && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="border-destructive/40 text-destructive hover:bg-destructive/10"
                                    onClick={() => {
                                        deleteForm.reset();
                                        deleteForm.clearErrors();
                                        setConfirmDelete(true);
                                    }}
                                >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete Event
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-border">
                        <EventBanner
                            src={event.banner_image}
                            alt={event.title}
                            department={event.organization?.department}
                            className="relative h-44 w-full md:h-56"
                            iconClassName="h-14 w-14"
                        />
                    </div>

                    <div className="grid gap-6 lg:grid-cols-2">
                        <Card className="border-border">
                            <CardHeader>
                                <CardTitle>Schedule &amp; Venue</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <dl>
                                    {event.schedule_mode === 'specific_days' ? (
                                        <DetailRow
                                            label="Scheduled days"
                                            value={
                                                <div className="space-y-2">
                                                    {formatEventScheduleDetails(
                                                        event,
                                                    ).map((line) => (
                                                        <p key={line}>{line}</p>
                                                    ))}
                                                </div>
                                            }
                                        />
                                    ) : (
                                        <>
                                            <DetailRow
                                                label="Starts"
                                                value={
                                                    <span className="inline-flex items-center gap-2">
                                                        <Calendar className="h-4 w-4 text-primary" />
                                                        {formatEventDateWithWeekday(
                                                            event.start_datetime,
                                                        )}
                                                    </span>
                                                }
                                            />
                                            <DetailRow
                                                label="Ends"
                                                value={
                                                    <span className="inline-flex items-center gap-2">
                                                        <Calendar className="h-4 w-4 text-primary" />
                                                        {formatEventDateWithWeekday(
                                                            event.end_datetime,
                                                        )}
                                                    </span>
                                                }
                                            />
                                            <DetailRow
                                                label="Time"
                                                value={
                                                    <span className="inline-flex items-center gap-2">
                                                        <Clock className="h-4 w-4 text-primary" />
                                                        {formatEventTimeRange(
                                                            event.start_datetime,
                                                            event.end_datetime,
                                                        )}
                                                    </span>
                                                }
                                            />
                                        </>
                                    )}
                                    {event.category !== 'competition' && (
                                        <DetailRow
                                            label="Registration deadline"
                                            value={
                                                event.registration_deadline
                                                    ? formatEventDateWithWeekday(
                                                          event.registration_deadline,
                                                      )
                                                    : 'None'
                                            }
                                        />
                                    )}
                                    <DetailRow
                                        label="Venue"
                                        value={
                                            <span className="inline-flex items-center gap-2">
                                                <MapPin className="h-4 w-4 text-primary" />
                                                {event.venue ?? 'Venue TBA'}
                                            </span>
                                        }
                                    />
                                    <DetailRow
                                        label="Location"
                                        value={
                                            event.location_url ? (
                                                <a
                                                    href={event.location_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
                                                >
                                                    Open map
                                                    <ExternalLink className="h-3.5 w-3.5" />
                                                </a>
                                            ) : null
                                        }
                                    />
                                </dl>
                            </CardContent>
                        </Card>

                        <Card className="border-border">
                            <CardHeader>
                                <CardTitle>
                                    Description &amp; Settings
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                                    {event.description ||
                                        'No description provided.'}
                                </p>
                                <dl>
                                    <DetailRow
                                        label="Departments"
                                        value={
                                            event.is_open_to_all_departments ? (
                                                'Open to all departments'
                                            ) : (
                                                <div>
                                                    <p>
                                                        {(
                                                            event.allowed_department_labels ??
                                                            []
                                                        ).join(', ') ||
                                                            'Restricted'}
                                                    </p>
                                                    {event.allowed_programs &&
                                                        event.allowed_programs
                                                            .length > 0 && (
                                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                                Programs:{' '}
                                                                {event.allowed_programs.join(
                                                                    ', ',
                                                                )}
                                                            </p>
                                                        )}
                                                </div>
                                            )
                                        }
                                    />
                                    <DetailRow
                                        label="Registration status"
                                        value={
                                            event.accepts_registrations !==
                                            false ? (
                                                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                                    Accepting registrations
                                                </span>
                                            ) : (
                                                <span className="font-medium text-amber-600 dark:text-amber-400">
                                                    Closed / Paused by organizer
                                                </span>
                                            )
                                        }
                                    />
                                    <DetailRow
                                        label="Attendance"
                                        value={
                                            event.attendance_required
                                                ? 'Required'
                                                : 'Optional'
                                        }
                                    />
                                    <DetailRow
                                        label="Featured"
                                        value={
                                            event.is_featured
                                                ? 'Yes on dashboard'
                                                : 'No'
                                        }
                                    />
                                </dl>
                            </CardContent>
                        </Card>
                    </div>

                    {(event.sport_events?.length ?? 0) > 0 ||
                    event.sport_event ? (
                        <Card className="border-border">
                            <CardHeader>
                                <CardTitle>Sports</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                {(event.sport_events?.length
                                    ? event.sport_events
                                    : event.sport_event
                                      ? [event.sport_event]
                                      : []
                                ).map((sport) => (
                                    <div
                                        key={sport.id ?? sport.sport_type}
                                        className="space-y-2 border-b border-border/50 pb-4 last:border-0 last:pb-0"
                                    >
                                        <p className="font-medium">
                                            {sport.sport_type}
                                        </p>
                                        <dl>
                                            <DetailRow
                                                label="Format"
                                                value={
                                                    <span className="capitalize">
                                                        {sport.format}
                                                    </span>
                                                }
                                            />
                                            <DetailRow
                                                label="Sports venue"
                                                value={sport.sport_venue}
                                            />
                                            <DetailRow
                                                label="Bracket"
                                                value={
                                                    sport.bracket_format
                                                        ? (BRACKET_LABELS[
                                                              sport
                                                                  .bracket_format
                                                          ] ??
                                                          sport.bracket_format)
                                                        : null
                                                }
                                            />
                                            <DetailRow
                                                label="Schedule"
                                                value={sport.schedule}
                                            />
                                        </dl>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    ) : null}

                    {(event.cultural_events?.length ?? 0) > 0 ||
                    event.cultural_event ? (
                        <Card className="border-border">
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <CardTitle className="flex items-center gap-2">
                                        <Sparkles className="size-5 text-purple-500" />
                                        <span>
                                            {event.competition_kind === 'custom'
                                                ? 'Competition Categories'
                                                : 'Cultural Contests'}
                                        </span>
                                    </CardTitle>
                                    <Badge
                                        variant="outline"
                                        className="text-xs"
                                    >
                                        {(event.cultural_events?.length ?? 0) ||
                                            1}{' '}
                                        Categories
                                    </Badge>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    {(event.cultural_events?.length
                                        ? event.cultural_events
                                        : event.cultural_event
                                          ? [event.cultural_event]
                                          : []
                                    ).map((cultural) => (
                                        <div
                                            key={
                                                cultural.id ??
                                                cultural.cultural_type
                                            }
                                            className="group relative flex flex-col justify-between rounded-xl border border-border/80 bg-muted/20 p-4 transition-all hover:border-purple-500/40 hover:bg-muted/30"
                                        >
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between gap-2">
                                                    <Badge
                                                        variant="outline"
                                                        className="border-purple-500/30 bg-purple-500/10 text-[10px] font-semibold text-purple-600 uppercase dark:text-purple-400"
                                                    >
                                                        {event.competition_kind ===
                                                        'custom'
                                                            ? 'Custom Category'
                                                            : 'Cultural Event'}
                                                    </Badge>
                                                    {cultural.max_slots !=
                                                        null && (
                                                        <Badge
                                                            variant="secondary"
                                                            className="text-[10px] font-semibold"
                                                        >
                                                            {cultural.max_slots}{' '}
                                                            {cultural.max_slots ===
                                                            1
                                                                ? 'slot'
                                                                : 'slots'}
                                                        </Badge>
                                                    )}
                                                </div>
                                                <h4 className="text-base font-bold text-foreground">
                                                    {cultural.cultural_type}
                                                </h4>
                                                <div className="space-y-1 text-xs text-muted-foreground">
                                                    {cultural.venue && (
                                                        <div className="flex items-center gap-1.5">
                                                            <MapPin className="size-3.5 shrink-0 text-primary/70" />
                                                            <span>
                                                                {cultural.venue}
                                                            </span>
                                                        </div>
                                                    )}
                                                    {cultural.schedule && (
                                                        <div className="flex items-center gap-1.5">
                                                            <Clock className="size-3.5 shrink-0 text-primary/70" />
                                                            <span>
                                                                {
                                                                    cultural.schedule
                                                                }
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                                {cultural.rules_guidelines && (
                                                    <p className="line-clamp-3 pt-1 text-xs whitespace-pre-wrap text-muted-foreground">
                                                        {
                                                            cultural.rules_guidelines
                                                        }
                                                    </p>
                                                )}
                                                {cultural.rubrics &&
                                                    cultural.rubrics.length >
                                                        0 && (
                                                        <div className="flex flex-wrap gap-1 pt-1">
                                                            {cultural.rubrics.map(
                                                                (criterion) => (
                                                                    <span
                                                                        key={
                                                                            criterion.name
                                                                        }
                                                                        className="rounded-md border border-border/70 bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                                                                    >
                                                                        {
                                                                            criterion.name
                                                                        }{' '}
                                                                        (
                                                                        {
                                                                            criterion.weight
                                                                        }
                                                                        %)
                                                                    </span>
                                                                ),
                                                            )}
                                                        </div>
                                                    )}
                                            </div>

                                            {cultural.id && (
                                                <div className="mt-3 border-t border-border/60 pt-3">
                                                    <Button
                                                        size="sm"
                                                        variant="secondary"
                                                        className="h-8 w-full gap-1.5 rounded-lg text-xs font-semibold transition-all hover:bg-primary hover:text-primary-foreground"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={`/organization/events/${event.id}/cultural/${cultural.id}`}
                                                            className="flex w-full min-w-0 items-center justify-between px-0.5"
                                                        >
                                                            <span className="flex min-w-0 items-center gap-1.5 truncate">
                                                                <Scale className="size-3.5 shrink-0" />
                                                                <span className="truncate">
                                                                    Scoring
                                                                    &amp;
                                                                    Judging
                                                                    Workspace
                                                                </span>
                                                            </span>
                                                            <ChevronRight className="ml-1.5 size-3.5 shrink-0" />
                                                        </Link>
                                                    </Button>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    ) : null}
                </div>
            </EventWorkspaceLayout>

            {/* Archive Dialog */}
            <Dialog open={confirmArchive} onOpenChange={setConfirmArchive}>
                <DialogContent className="rounded-2xl sm:max-w-md">
                    {(() => {
                        const currentOrgId =
                            (auth as any).workspace?.id ??
                            (auth as any).organization?.id ??
                            auth.user?.id;
                        const creatorOrgName =
                            event.organization?.name ||
                            'the primary organization';
                        const isOwner =
                            !event.organization_id ||
                            event.organization_id === currentOrgId;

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
                                            event. Only the primary organizer
                                            can archive it.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <DialogFooter className="mt-4 sm:justify-center">
                                        <Button
                                            className="w-full rounded-xl px-6 sm:w-auto"
                                            onClick={() =>
                                                setConfirmArchive(false)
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
                                    <DialogTitle>Archive event</DialogTitle>
                                    <DialogDescription>
                                        Are you sure you want to archive &quot;
                                        {event.title}&quot;? It will be moved to
                                        your archived events section. It will
                                        still remain visible to students, and
                                        existing registrations and certificates
                                        remain intact.
                                    </DialogDescription>
                                </DialogHeader>
                                <DialogFooter>
                                    <Button
                                        variant="outline"
                                        onClick={() => setConfirmArchive(false)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        className="bg-amber-600 text-white hover:bg-amber-700"
                                        onClick={handleArchive}
                                    >
                                        Archive Event
                                    </Button>
                                </DialogFooter>
                            </>
                        );
                    })()}
                </DialogContent>
            </Dialog>

            <Dialog
                open={confirmDelete}
                onOpenChange={(open) => {
                    setConfirmDelete(open);
                    if (!open) {
                        deleteForm.reset();
                        deleteForm.clearErrors();
                    }
                }}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    <form onSubmit={handleDelete} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Delete event</DialogTitle>
                            <DialogDescription>
                                Permanently delete &quot;{event.title}&quot;?
                                Registrations, attendance, and certificates for
                                this event are removed and cannot be restored.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-2">
                            <Label htmlFor="show-delete-event-password">
                                Confirm with your password
                            </Label>
                            <Input
                                id="show-delete-event-password"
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
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setConfirmDelete(false)}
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
                </DialogContent>
            </Dialog>

            {/* Unarchive / Restore Dialog */}
            <Dialog open={confirmUnarchive} onOpenChange={setConfirmUnarchive}>
                <DialogContent className="rounded-2xl sm:max-w-md">
                    {(() => {
                        const currentOrgId =
                            (auth as any).workspace?.id ??
                            (auth as any).organization?.id ??
                            auth.user?.id;
                        const creatorOrgName =
                            event.organization?.name ||
                            'the primary organization';
                        const isOwner =
                            !event.organization_id ||
                            event.organization_id === currentOrgId;

                        if (!isOwner) {
                            return (
                                <>
                                    <DialogHeader>
                                        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
                                            <ShieldAlert className="h-6 w-6" />
                                        </div>
                                        <DialogTitle className="text-center text-lg">
                                            Cannot Restore Event
                                        </DialogTitle>
                                        <DialogDescription className="pt-2 text-center text-sm">
                                            This event was created by{' '}
                                            <span className="font-semibold text-foreground">
                                                {creatorOrgName}
                                            </span>
                                            . As a collaborator, your
                                            organization cannot restore this
                                            event. Only the primary organizer
                                            can restore it.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <DialogFooter className="mt-4 sm:justify-center">
                                        <Button
                                            className="w-full rounded-xl px-6 sm:w-auto"
                                            onClick={() =>
                                                setConfirmUnarchive(false)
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
                                    <DialogTitle>
                                        Restore event to active
                                    </DialogTitle>
                                    <DialogDescription>
                                        Are you sure you want to restore &quot;
                                        {event.title}&quot;? It will reappear in
                                        your active events list and organization
                                        dashboard.
                                    </DialogDescription>
                                </DialogHeader>
                                <DialogFooter>
                                    <Button
                                        variant="outline"
                                        onClick={() =>
                                            setConfirmUnarchive(false)
                                        }
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                                        onClick={handleUnarchive}
                                    >
                                        Restore Event
                                    </Button>
                                </DialogFooter>
                            </>
                        );
                    })()}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
