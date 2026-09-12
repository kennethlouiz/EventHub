import { Head, router, usePage } from '@inertiajs/react';
import { Calendar, Clock, ExternalLink, MapPin, ShieldAlert, Trash2 } from 'lucide-react';
import { useState  } from 'react';
import type {ReactNode} from 'react';

import { destroy, index, show } from '@/actions/App/Http/Controllers/Organization/EventController';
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
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import { formatEventDateWithWeekday, formatEventTimeRange } from '@/lib/event-datetime';
import type { BreadcrumbItem, EventResource } from '@/types';

const BRACKET_LABELS: Record<string, string> = {
    none: 'None',
    single_elimination: 'Single Elimination',
    double_elimination: 'Double Elimination',
    round_robin: 'Round Robin',
};

interface ShowEventProps {
    event: { data: EventResource };
}

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
    if (value === null || value === undefined || value === '') {
        return null;
    }

    return (
        <div className="grid gap-1 border-b border-border/60 py-3 last:border-0 sm:grid-cols-[10rem_1fr] sm:gap-4">
            <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
            <dd className="text-sm whitespace-pre-wrap">{value}</dd>
        </div>
    );
}

export default function ShowEvent({ event: eventProp }: ShowEventProps) {
    const event = eventProp.data;
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(auth.workspace?.department ?? auth.user.department);
    const [confirmDelete, setConfirmDelete] = useState(false);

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

    const capacityLabel = capacity ? `${registered} / ${capacity} registered` : `${registered} registered`;
    const summary = `${capacityLabel} · ${attendance} attended · ${feeLabel}`;

    const handleDelete = () => {
        router.delete(destroy.url(event.id), {
            onFinish: () => setConfirmDelete(false),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={event.title} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-muted-foreground">{summary}</p>
                        <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete Event
                        </Button>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-border">
                        <div className="relative h-44 w-full bg-muted md:h-56">
                            {event.banner_image ? (
                                <img
                                    src={event.banner_image}
                                    alt={event.title}
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <div
                                    className={`flex h-full w-full items-center justify-center ${deptColors?.className ?? 'bg-primary'} opacity-90`}
                                >
                                    <Calendar className="h-14 w-14 text-white/80" />
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="grid gap-6 lg:grid-cols-2">
                        <Card className="border-border">
                            <CardHeader>
                                <CardTitle>Schedule &amp; Venue</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <dl>
                                    <DetailRow
                                        label="Starts"
                                        value={
                                            <span className="inline-flex items-center gap-2">
                                                <Calendar className="h-4 w-4 text-primary" />
                                                {formatEventDateWithWeekday(event.start_datetime)}
                                            </span>
                                        }
                                    />
                                    <DetailRow
                                        label="Ends"
                                        value={
                                            <span className="inline-flex items-center gap-2">
                                                <Calendar className="h-4 w-4 text-primary" />
                                                {formatEventDateWithWeekday(event.end_datetime)}
                                            </span>
                                        }
                                    />
                                    <DetailRow
                                        label="Time"
                                        value={
                                            <span className="inline-flex items-center gap-2">
                                                <Clock className="h-4 w-4 text-primary" />
                                                {formatEventTimeRange(event.start_datetime, event.end_datetime)}
                                            </span>
                                        }
                                    />
                                    {event.category !== 'competition' && (
                                        <DetailRow
                                            label="Registration deadline"
                                            value={
                                                event.registration_deadline
                                                    ? formatEventDateWithWeekday(event.registration_deadline)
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
                                <CardTitle>Description &amp; Settings</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                                    {event.description || 'No description provided.'}
                                </p>
                                <dl>
                                    <DetailRow
                                        label="Departments"
                                        value={
                                            event.is_open_to_all_departments
                                                ? 'Open to all departments'
                                                : (
                                                    <div>
                                                        <p>{(event.allowed_department_labels ?? []).join(', ') || 'Restricted'}</p>
                                                        {event.allowed_programs && event.allowed_programs.length > 0 && (
                                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                                Programs: {event.allowed_programs.join(', ')}
                                                            </p>
                                                        )}
                                                    </div>
                                                )
                                        }
                                    />
                                    <DetailRow
                                        label="Attendance"
                                        value={event.attendance_required ? 'Required' : 'Optional'}
                                    />
                                    <DetailRow
                                        label="Featured"
                                        value={event.is_featured ? 'Yes on dashboard' : 'No'}
                                    />
                                </dl>
                            </CardContent>
                        </Card>
                    </div>

                    {(event.sport_events?.length ?? 0) > 0 || event.sport_event ? (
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
                                    <div key={sport.id ?? sport.sport_type} className="space-y-2 border-b border-border/50 pb-4 last:border-0 last:pb-0">
                                        <p className="font-medium">{sport.sport_type}</p>
                                        <dl>
                                            <DetailRow
                                                label="Format"
                                                value={<span className="capitalize">{sport.format}</span>}
                                            />
                                            <DetailRow label="Sports venue" value={sport.sport_venue} />
                                            <DetailRow
                                                label="Bracket"
                                                value={
                                                    sport.bracket_format
                                                        ? (BRACKET_LABELS[sport.bracket_format] ??
                                                          sport.bracket_format)
                                                        : null
                                                }
                                            />
                                            <DetailRow label="Schedule" value={sport.schedule} />
                                        </dl>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    ) : null}

                    {(event.cultural_events?.length ?? 0) > 0 || event.cultural_event ? (
                        <Card className="border-border">
                            <CardHeader>
                                <CardTitle>Cultural Contests</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                {(event.cultural_events?.length
                                    ? event.cultural_events
                                    : event.cultural_event
                                      ? [event.cultural_event]
                                      : []
                                ).map((cultural) => (
                                    <div
                                        key={cultural.id ?? cultural.cultural_type}
                                        className="space-y-2 border-b border-border/50 pb-4 last:border-0 last:pb-0"
                                    >
                                        <p className="font-medium">{cultural.cultural_type}</p>
                                        <dl>
                                            <DetailRow label="Venue" value={cultural.venue} />
                                            <DetailRow label="Schedule" value={cultural.schedule} />
                                        </dl>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    ) : null}
                </div>
            </EventWorkspaceLayout>

            <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    {(() => {
                        const currentOrgId = (auth as any).workspace?.id ?? (auth as any).organization?.id ?? auth.user?.id;
                        const creatorOrgName = event.organization?.name || 'the primary organization';
                        const isOwner = !event.organization_id || event.organization_id === currentOrgId;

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
                                        <Button className="rounded-xl w-full sm:w-auto px-6" onClick={() => setConfirmDelete(false)}>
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
                                        Are you sure you want to delete &quot;{event.title}&quot;? This action cannot be
                                        undone and will remove all related registrations.
                                    </DialogDescription>
                                </DialogHeader>
                                <DialogFooter>
                                    <Button variant="outline" onClick={() => setConfirmDelete(false)}>
                                        Cancel
                                    </Button>
                                    <Button variant="destructive" onClick={handleDelete}>
                                        Delete Event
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
