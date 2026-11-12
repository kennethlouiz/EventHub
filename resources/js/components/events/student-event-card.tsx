import { Link } from '@inertiajs/react';
import {
    Calendar,
    CheckCircle2,
    Clock,
    MapPin,
    QrCode,
    ShieldAlert,
    Star,
    XCircle,
} from 'lucide-react';
import { index as certificatesIndex } from '@/actions/App/Http/Controllers/Student/CertificateController';
import { index as evaluationsIndex } from '@/actions/App/Http/Controllers/Student/EvaluationController';
import { show as eventShow } from '@/actions/App/Http/Controllers/Student/EventController';
import { EventBanner } from '@/components/events/event-banner';
import { EventQrTicket } from '@/components/events/event-qr-ticket';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    formatEventDateRange,
    formatEventTimeRange,
} from '@/lib/event-datetime';
import {
    getEventFeeLabel,
    getEventOrganizationNames,
    getExclusivityBadgeText,
    getRegistrationBlockedReason,
    getStudentEventCardActions,
    isEventCompleted,
    isEventExclusive,
} from '@/lib/event-registration';
import type { StudentEventCardVariant } from '@/lib/event-registration';
import type { EventResource } from '@/types';

function ParticipationBadge({
    event,
    variant,
}: {
    event: EventResource;
    variant: StudentEventCardVariant;
}) {
    if (variant === 'my-events') {
        switch (event.my_status) {
            case 'upcoming':
                return (
                    <Badge className="border-none bg-green-600 text-white">
                        Confirmed
                    </Badge>
                );
            case 'attended':
                return (
                    <Badge className="gap-1 border-none bg-blue-600 text-white">
                        <CheckCircle2 className="size-3" />
                        Attended
                    </Badge>
                );
            case 'missed':
                return (
                    <Badge variant="destructive" className="gap-1">
                        <XCircle className="size-3" />
                        Absent
                    </Badge>
                );
        }
    }
    if (variant === 'browse' && event.is_registered) {
        return (
            <Badge className="gap-1 border-none bg-green-600 text-white">
                <CheckCircle2 className="size-3" />
                Registered
            </Badge>
        );
    }
    return null;
}

export function StudentEventCard({
    event,
    variant = 'browse',
    onJoin,
}: {
    event: EventResource;
    variant?: StudentEventCardVariant;
    onJoin?: (event: EventResource) => void;
}) {
    const organizations = getEventOrganizationNames(event);
    const actions = getStudentEventCardActions(event, variant);
    const completed = isEventCompleted(event);
    const exclusiveText = getExclusivityBadgeText(event);
    const feeLabel = getEventFeeLabel(event);

    return (
        <Card className="group flex min-w-0 flex-col gap-0 overflow-hidden border-border/70 py-0 transition-colors hover:border-primary/50">
            <Link
                href={eventShow.url(event.id)}
                aria-label={'View details for ' + event.title}
                className="flex flex-1 flex-col focus-visible:outline-ring"
            >
                <div className="relative h-28 shrink-0 overflow-hidden bg-muted">
                    <EventBanner
                        src={event.banner_image}
                        alt={event.title}
                        department={event.organization?.department}
                        className="h-full w-full"
                        iconClassName="size-8 text-foreground/40 dark:text-white/80"
                        imgClassName="motion-reduce:transform-none motion-reduce:transition-none"
                    />
                    <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-2 [&_[data-slot=badge]]:text-[10px]">
                        <Badge
                            variant="outline"
                            title={event.category_label ?? event.category}
                            className="max-w-[48%] truncate bg-background/90 capitalize backdrop-blur-sm"
                        >
                            {event.category_label ?? event.category}
                        </Badge>
                        <div className="max-w-[48%]">
                            {variant === 'recommendation' ? (
                                <Badge
                                    className={
                                        feeLabel.startsWith('₱')
                                            ? 'border-border bg-background/90 text-foreground'
                                            : 'border-none bg-emerald-600 text-white'
                                    }
                                >
                                    {feeLabel}
                                </Badge>
                            ) : (
                                <ParticipationBadge
                                    event={event}
                                    variant={variant}
                                />
                            )}
                        </div>
                    </div>
                    <div className="absolute inset-x-2 bottom-2 flex items-end justify-between gap-2">
                        {isEventExclusive(event) ? (
                            <Badge
                                title={'Exclusive: ' + exclusiveText}
                                className="min-w-0 shrink border-amber-500/40 bg-background/95 text-[10px] text-amber-700 dark:text-amber-300"
                            >
                                <ShieldAlert className="size-3 shrink-0" />
                                <span className="truncate">
                                    Exclusive: {exclusiveText}
                                </span>
                            </Badge>
                        ) : (
                            <span />
                        )}
                        {completed && (
                            <Badge className="shrink-0 border-none bg-slate-600 text-[10px] text-white">
                                Completed
                            </Badge>
                        )}
                    </div>
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4">
                    <div className="min-w-0 space-y-1">
                        <h3
                            className="line-clamp-2 min-h-10 text-base leading-5 font-semibold"
                            title={event.title}
                        >
                            {event.title}
                        </h3>
                        <p
                            className="truncate text-xs leading-4 text-primary"
                            title={organizations}
                        >
                            {organizations}
                        </p>
                    </div>
                    <div className="space-y-1.5 text-xs text-muted-foreground">
                        <p className="flex items-center gap-2">
                            <Calendar className="size-3.5 shrink-0 text-primary" />
                            <span>
                                {formatEventDateRange(
                                    event.start_datetime,
                                    event.end_datetime,
                                )}
                            </span>
                        </p>
                        <p className="flex items-center gap-2">
                            <Clock className="size-3.5 shrink-0 text-primary" />
                            <span>
                                {formatEventTimeRange(
                                    event.start_datetime,
                                    event.end_datetime,
                                )}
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
                        {event.registrations_count ?? 0}
                        {event.max_participants != null
                            ? ' / ' + event.max_participants
                            : ''}
                    </span>{' '}
                    registered
                </p>
                <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs"
                >
                    <Link href={eventShow.url(event.id)}>View Details</Link>
                </Button>
                {(actions.attendance ||
                    actions.certificate ||
                    actions.evaluation ||
                    actions.join !== null) && (
                    <div className="contents">
                        {actions.attendance && (
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-8 gap-1.5 text-xs"
                                    >
                                        <QrCode className="size-3.5" />
                                        Attendance
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
                                    <DialogHeader>
                                        <DialogTitle>
                                            Attendance QR Code
                                        </DialogTitle>
                                        <DialogDescription>
                                            Your QR appears only while the
                                            organization has an attendance
                                            session open.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <EventQrTicket
                                        eventId={event.id}
                                        eventTitle={event.title}
                                        eventSchedule={
                                            formatEventDateRange(
                                                event.start_datetime,
                                                event.end_datetime,
                                            ) +
                                            ' · ' +
                                            formatEventTimeRange(
                                                event.start_datetime,
                                                event.end_datetime,
                                            )
                                        }
                                        initialSessions={
                                            event.attendance_sessions ?? []
                                        }
                                    />
                                </DialogContent>
                            </Dialog>
                        )}
                        {actions.certificate && (
                            <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs"
                            >
                                <Link
                                    href={certificatesIndex.url({
                                        query: { event: event.id },
                                    })}
                                >
                                    View Certificate
                                </Link>
                            </Button>
                        )}
                        {actions.evaluation && (
                            <Button
                                asChild
                                size="sm"
                                className="h-8 gap-1.5 text-xs"
                            >
                                <Link href={evaluationsIndex.url()}>
                                    <Star className="size-3.5" />
                                    Evaluate
                                </Link>
                            </Button>
                        )}
                        {actions.join !== null && (
                            <Button
                                type="button"
                                size="sm"
                                variant={
                                    actions.join === 'available'
                                        ? 'default'
                                        : 'secondary'
                                }
                                disabled={
                                    actions.join !== 'available' || !onJoin
                                }
                                className="h-8 text-xs"
                                title={
                                    actions.join === 'ineligible'
                                        ? (getRegistrationBlockedReason(
                                              event,
                                          ) ?? undefined)
                                        : undefined
                                }
                                onClick={() => onJoin?.(event)}
                            >
                                {actions.join === 'closed'
                                    ? 'Registration Ended'
                                    : actions.join === 'ineligible'
                                      ? 'Not Available'
                                      : 'Join Event'}
                            </Button>
                        )}
                    </div>
                )}
                {actions.concluded && (
                    <p className="w-full text-xs text-muted-foreground italic">
                        Event concluded.
                    </p>
                )}
            </div>
        </Card>
    );
}
