import { Head, Link, router, usePage } from '@inertiajs/react';
import { format } from 'date-fns';
import {
    ArrowLeft,
    Building2,
    Calendar,
    CheckCircle2,
    ClipboardList,
    Clock,
    ExternalLink,
    MapPin,
    Megaphone,
    Music2,
    QrCode,
    Ticket,
    Trophy,
    Users,
    ShieldAlert,
    ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { index as eventsIndex } from '@/actions/App/Http/Controllers/Student/EventController';
import { store as registerEvent } from '@/actions/App/Http/Controllers/Student/RegistrationController';
import { EventBanner } from '@/components/events/event-banner';
import { EventQrTicket } from '@/components/events/event-qr-ticket';
import { MyEventRecords } from '@/components/events/my-event-records';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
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
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/app-layout';
import {
    formatEventDate,
    formatEventDateRange,
    formatEventDateWithWeekday,
    formatEventTimeRange,
} from '@/lib/event-datetime';
import {
    getAllowedDepartmentLabels,
    getRegistrationBlockedReason,
    isDepartmentEligible,
    isEventCompleted,
    isRegistrationClosed,
} from '@/lib/event-registration';
import type {
    AnnouncementResource,
    BreadcrumbItem,
    CertificateResource,
    EventEvaluationSummary,
    EventResource,
    OrganizationSummary,
    ReceiptResource,
    RegistrationQuestionResource,
} from '@/types';

type AnswerMap = Record<string, string>;
type AnswerErrors = Record<string, string>;

interface EventDashboardProps {
    event: { data: EventResource };
    receipt: ReceiptResource | null;
    evaluation: EventEvaluationSummary | null;
    certificate: CertificateResource | null;
}

function organizationName(event: EventResource): string {
    return event.organization?.name || 'CSPC Organization';
}

function organizationNames(event: EventResource): string {
    const organizations = [
        event.organization,
        ...(event.collaborators ?? []),
    ].filter((organization): organization is OrganizationSummary =>
        Boolean(organization),
    );

    return organizations
        .filter(
            (organization, index) =>
                organizations.findIndex(
                    (item) => item.id === organization.id,
                ) === index,
        )
        .map((organization) => organization.name)
        .join(', ');
}

function eventQuestions(event: EventResource): RegistrationQuestionResource[] {
    return event.registration_questions ?? [];
}

function announcementPostedAt(announcement: AnnouncementResource): string {
    if (!announcement.created_at) {
        return '';
    }

    return format(new Date(announcement.created_at), "MMM d 'at' h:mm a");
}

function registrationStatusBadge(event: EventResource) {
    if (!event.is_registered) {
        return null;
    }

    if (event.registration_status === 'waitlisted') {
        return (
            <Badge className="border-none bg-amber-500 text-white">
                Waitlisted
            </Badge>
        );
    }

    return (
        <Badge className="border-none bg-green-500/90 text-white">
            <CheckCircle2 className="mr-1 size-3" /> Registered
        </Badge>
    );
}

export default function EventDashboard({
    event: eventProp,
    receipt,
    evaluation,
    certificate,
}: EventDashboardProps) {
    const event = eventProp.data;
    const [answers, setAnswers] = useState<AnswerMap>({});
    const [answerErrors, setAnswerErrors] = useState<AnswerErrors>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [qrOpen, setQrOpen] = useState(false);
    const [confirmModalOpen, setConfirmModalOpen] = useState(false);

    useEffect(() => {
        const interval = setInterval(() => {
            router.reload({
                only: ['event', 'receipt', 'evaluation', 'certificate'],
            });
        }, 3000);

        return () => clearInterval(interval);
    }, []);

    const { auth } = usePage().props;
    const userRole = (auth?.user as { role?: string })?.role;
    const isAdmin = userRole === 'admin';
    const isOrg = userRole === 'organization';

    const breadcrumbs: BreadcrumbItem[] = isAdmin
        ? [
            { title: 'Admin', href: '/admin/dashboard' },
            { title: 'Events', href: '/admin/events' },
            { title: event.title, href: `/student/events/${event.id}` },
        ]
        : isOrg
        ? [
            { title: 'Organization', href: '/organization/dashboard' },
            { title: 'Events', href: '/organization/events' },
            { title: event.title, href: `/student/events/${event.id}` },
        ]
        : [
            { title: 'Student', href: '/student/dashboard' },
            { title: 'Browse Events', href: eventsIndex.url() },
            { title: event.title, href: `/student/events/${event.id}` },
        ];

    const setAnswer = (questionId: number, value: string) => {
        setAnswers((current) => ({ ...current, [String(questionId)]: value }));
        setAnswerErrors((current) => {
            const next = { ...current };
            delete next[`answers.${questionId}`];

            return next;
        });
    };

    const handleInitiateRegister = () => {
        const errors: AnswerErrors = {};

        for (const question of eventQuestions(event)) {
            const value = (answers[String(question.id)] ?? '').trim();

            if (question.is_required && value === '') {
                errors[`answers.${question.id}`] = 'This question is required.';
            }
        }

        setAnswerErrors(errors);

        if (Object.keys(errors).length > 0) {
            return;
        }

        setConfirmModalOpen(true);
    };

    const handleConfirmSubmit = () => {
        setIsSubmitting(true);

        const payloadAnswers: AnswerMap = {};
        for (const question of eventQuestions(event)) {
            const value = (answers[String(question.id)] ?? '').trim();
            if (value !== '') {
                payloadAnswers[String(question.id)] = value;
            }
        }

        router.post(
            registerEvent.url(event.id),
            { answers: payloadAnswers },
            {
                preserveScroll: true,
                onFinish: () => {
                    setIsSubmitting(false);
                    setConfirmModalOpen(false);
                },
            },
        );
    };

    const canStillRegister =
        !isAdmin &&
        !isOrg &&
        !event.is_registered &&
        !isEventCompleted(event) &&
        !isRegistrationClosed(event) &&
        isDepartmentEligible(event);

    const blockedReason =
        getRegistrationBlockedReason(event) ??
        (isRegistrationClosed(event)
            ? 'Registration for this event has ended.'
            : null);

    const registrationsCount = event.registrations_count ?? 0;
    const slotsLeft =
        event.max_participants != null
            ? Math.max(event.max_participants - registrationsCount, 0)
            : null;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={event.title} />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex flex-col gap-4 border-b border-border pb-6">
                    <div className="flex items-start gap-3">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="mt-0.5 shrink-0"
                            asChild
                        >
                            <Link href={isAdmin ? '/admin/events' : isOrg ? '/organization/events' : eventsIndex.url()}>
                                <ArrowLeft className="h-5 w-5" />
                            </Link>
                        </Button>
                        <div className="min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge className="capitalize">
                                    {event.category_label ?? event.category}
                                </Badge>
                                {registrationStatusBadge(event)}
                                {isEventCompleted(event) && (
                                    <Badge className="border-none bg-slate-600 text-white">
                                        Completed
                                    </Badge>
                                )}
                            </div>
                            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
                                {event.title}
                            </h1>
                            <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Building2 className="size-4 shrink-0" />
                                Hosted by{' '}
                                {organizationNames(event) ||
                                    organizationName(event)}
                            </p>
                        </div>
                    </div>
                    <div className="overflow-hidden rounded-xl border border-border">
                        <EventBanner
                            src={event.banner_image}
                            alt={event.title}
                            department={event.organization?.department}
                            className="relative aspect-video w-full md:max-h-80"
                            iconClassName="h-14 w-14"
                        />
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <Card className="border-border">
                            <CardHeader>
                                <CardTitle>Schedule &amp; Venue</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="flex items-start gap-3 text-sm">
                                        <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                        <div className="flex flex-col">
                                            <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                                Date
                                            </span>
                                            <span className="font-medium">
                                                {formatEventDateRange(
                                                    event.start_datetime,
                                                    event.end_datetime,
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3 text-sm">
                                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                        <div className="flex flex-col">
                                            <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                                Time
                                            </span>
                                            <span className="font-medium">
                                                {formatEventTimeRange(
                                                    event.start_datetime,
                                                    event.end_datetime,
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3 text-sm">
                                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                        <div className="flex flex-col">
                                            <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                                Location
                                            </span>
                                            <span className="font-medium">
                                                {event.venue ?? 'Venue TBA'}
                                                {event.location_url && (
                                                    <a
                                                        href={
                                                            event.location_url
                                                        }
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="ml-2 inline-flex items-center gap-1 text-primary underline decoration-primary/30 underline-offset-4"
                                                    >
                                                        Open map
                                                        <ExternalLink className="size-3" />
                                                    </a>
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3 text-sm">
                                        <Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                        <div className="flex flex-col">
                                            <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                                Attendance
                                            </span>
                                            <span className="font-medium">
                                                {registrationsCount}
                                                {event.max_participants
                                                    ? ` / ${event.max_participants}`
                                                    : ''}{' '}
                                                Registered
                                                {slotsLeft !== null && (
                                                    <span className="text-muted-foreground">
                                                        {' '}
                                                        · {slotsLeft} slots left
                                                    </span>
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3 text-sm">
                                        <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                        <div className="flex flex-col">
                                            <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                                Registration deadline
                                            </span>
                                            <span className="font-medium">
                                                {event.registration_deadline
                                                    ? `${formatEventDateWithWeekday(event.registration_deadline)}`
                                                    : 'No deadline'}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3 text-sm">
                                        <Ticket className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                        <div className="flex flex-col">
                                            <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                                Fee
                                            </span>
                                            {event.is_fee_exempt ? (
                                                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">Free</span>
                                                    <span className="text-xs text-muted-foreground line-through">₱{Number(event.fee).toFixed(2)}</span>
                                                    <Badge variant="outline" className="text-[10px] py-0 px-1 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-medium">
                                                        Fee Exempted
                                                    </Badge>
                                                </div>
                                            ) : (
                                                <span className="font-medium">
                                                    {event.fee != null &&
                                                    event.fee > 0
                                                        ? `₱${event.fee.toFixed(2)}`
                                                        : 'Free'}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                {isEventCompleted(event) && (
                                    <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
                                        <p className="font-medium">
                                            This event has concluded.
                                        </p>
                                        <p className="text-muted-foreground">
                                            Registration and attendance are
                                            closed.
                                        </p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {(event.announcements?.length ?? 0) > 0 && (
                            <Card className="border-border">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <Megaphone className="size-5 text-primary" />
                                        Announcements
                                    </CardTitle>
                                    <CardDescription>
                                        Updates posted by the organizers.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {event.announcements?.map(
                                        (announcement) => (
                                            <div
                                                key={announcement.id}
                                                className="rounded-lg border border-border bg-muted/30 p-4 text-sm"
                                            >
                                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                                    <p className="font-semibold">
                                                        {announcement.title}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        Posted{' '}
                                                        {announcementPostedAt(
                                                            announcement,
                                                        )}
                                                    </p>
                                                </div>
                                                <p className="mt-1 leading-relaxed whitespace-pre-wrap text-muted-foreground">
                                                    {announcement.body}
                                                </p>
                                            </div>
                                        ),
                                    )}
                                </CardContent>
                            </Card>
                        )}

                        {((event.sport_events?.length ?? 0) > 0 ||
                            (event.cultural_events?.length ?? 0) > 0) && (
                            <Card className="border-border">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <Trophy className="size-5 text-primary" />
                                        Competition details
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="grid gap-3 sm:grid-cols-2">
                                    {event.sport_events?.map((sport) => (
                                        <div
                                            key={sport.id ?? sport.sport_type}
                                            className="rounded-lg border border-border bg-muted/30 p-3 text-sm"
                                        >
                                            <p className="font-semibold">
                                                {sport.sport_type}
                                            </p>
                                            <p className="text-muted-foreground">
                                                {sport.format === 'team'
                                                    ? 'Team'
                                                    : 'Individual'}
                                                {sport.schedule
                                                    ? ` · ${formatEventDate(sport.schedule)}`
                                                    : ''}
                                            </p>
                                        </div>
                                    ))}
                                    {event.cultural_events?.map((cultural) => (
                                        <div
                                            key={
                                                cultural.id ??
                                                cultural.cultural_type
                                            }
                                            className="space-y-2 rounded-lg border border-border bg-muted/30 p-3 text-sm"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="flex items-center gap-2 font-semibold">
                                                    <Music2 className="size-4 text-primary" />
                                                    {cultural.cultural_type}
                                                </p>
                                                {cultural.max_slots != null && (
                                                    <Badge
                                                        variant="secondary"
                                                        className="text-[11px]"
                                                    >
                                                        {cultural.max_slots}{' '}
                                                        {cultural.max_slots === 1
                                                            ? 'slot'
                                                            : 'slots'}{' '}
                                                        allotted
                                                    </Badge>
                                                )}
                                            </div>
                                            <p className="text-muted-foreground">
                                                {cultural.venue ?? 'Venue TBA'}
                                                {cultural.schedule
                                                    ? ` · ${formatEventDate(cultural.schedule)}`
                                                    : ''}
                                            </p>
                                            {cultural.rules_guidelines && (
                                                <div className="rounded-md border border-border/60 bg-background/60 p-2 text-xs">
                                                    <p className="font-semibold text-foreground">
                                                        Rules &amp; Guidelines
                                                    </p>
                                                    <p className="mt-0.5 whitespace-pre-wrap text-muted-foreground">
                                                        {cultural.rules_guidelines}
                                                    </p>
                                                </div>
                                            )}
                                            {cultural.rubrics &&
                                                cultural.rubrics.length > 0 && (
                                                    <div className="space-y-1 pt-0.5">
                                                        <p className="text-xs font-semibold text-foreground">
                                                            Rubrics
                                                        </p>
                                                        <div className="flex flex-wrap gap-1">
                                                            {cultural.rubrics.map(
                                                                (criterion) => (
                                                                    <span
                                                                        key={
                                                                            criterion.name
                                                                        }
                                                                        className="rounded border border-border/70 bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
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
                                                    </div>
                                                )}
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        )}

                        <Card className="border-border">
                            <CardHeader>
                                <CardTitle>About this event</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="leading-relaxed whitespace-pre-wrap text-muted-foreground">
                                    {event.description ||
                                        'No description provided.'}
                                </p>
                            </CardContent>
                        </Card>

                        {eventQuestions(event).length > 0 && (
                            <Card className="border-border">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <ClipboardList className="size-5 text-primary" />
                                        Registration questions
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    {eventQuestions(event).map((question) => (
                                        <div
                                            key={question.id}
                                            className="rounded-lg border border-border bg-muted/30 p-3 text-sm"
                                        >
                                            <span className="font-medium">
                                                {question.question_text}
                                            </span>
                                            <span className="ml-2 text-xs text-muted-foreground">
                                                {question.is_required
                                                    ? 'Required'
                                                    : 'Optional'}
                                            </span>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        )}
                    </div>

                    <div className="space-y-6">
                        {isAdmin ? (
                            <Card className="border-border shadow-sm">
                                <CardHeader>
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="text-base flex items-center gap-2">
                                            <ShieldCheck className="h-5 w-5 text-primary" /> Admin Overview
                                        </CardTitle>
                                        <Badge variant="secondary" className="capitalize">
                                            {event.status}
                                        </Badge>
                                    </div>
                                    <CardDescription>
                                        Platform administrator view
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="space-y-2 text-sm">
                                        <div className="flex justify-between py-1.5 border-b border-border/60">
                                            <span className="text-muted-foreground">Total Registrations</span>
                                            <span className="font-bold">{registrationsCount}</span>
                                        </div>
                                        <div className="flex justify-between py-1.5 border-b border-border/60">
                                            <span className="text-muted-foreground">Max Capacity</span>
                                            <span className="font-medium">{event.max_participants ? `${event.max_participants} slots` : 'Unlimited'}</span>
                                        </div>
                                        <div className="flex justify-between py-1.5 border-b border-border/60">
                                            <span className="text-muted-foreground">Attendance</span>
                                            <span className="font-medium">{event.attendance_required ? 'Required' : 'Optional'}</span>
                                        </div>
                                        <div className="flex justify-between items-center py-1.5 border-b border-border/60">
                                            <span className="text-muted-foreground">Registration Fee</span>
                                            <div className="flex items-center gap-1.5 font-medium">
                                                {event.is_fee_exempt ? (
                                                    <>
                                                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">Free</span>
                                                        <span className="text-xs text-muted-foreground line-through">₱{Number(event.fee).toFixed(2)}</span>
                                                        <Badge variant="outline" className="text-[10px] py-0 px-1 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-medium">
                                                            Exempted
                                                        </Badge>
                                                    </>
                                                ) : (
                                                    <span>{Number(event.fee) > 0 ? `₱${event.fee}` : 'Free'}</span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex justify-between py-1.5 border-b border-border/60">
                                            <span className="text-muted-foreground">Featured Event</span>
                                            <span className="font-medium">{event.is_featured ? '⭐ Featured' : 'Standard'}</span>
                                        </div>
                                    </div>

                                    {(event.attendance_sessions?.length ?? 0) > 0 && (
                                        <div className="space-y-2 pt-2">
                                            <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                                Attendance Sessions ({event.attendance_sessions?.length})
                                            </p>
                                            {event.attendance_sessions?.map((session) => (
                                                <div
                                                    key={session.id}
                                                    className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm"
                                                >
                                                    <span className="font-medium">{session.name}</span>
                                                    <Badge variant={session.status === 'open' ? 'default' : 'outline'} className="capitalize text-xs">
                                                        {session.status}
                                                    </Badge>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <Button className="w-full mt-2" variant="outline" asChild>
                                        <Link href="/admin/events">
                                            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Events Management
                                        </Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        ) : !event.is_registered ? (
                            <Card className="border-border">
                                <CardHeader>
                                    <CardTitle>Registration</CardTitle>
                                    {canStillRegister && (
                                        <CardDescription>
                                            Answer the questions below and
                                            confirm to join this event.
                                        </CardDescription>
                                    )}
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {canStillRegister ? (
                                        <>
                                            {eventQuestions(event).length ===
                                                0 && (
                                                <p className="text-sm text-muted-foreground">
                                                    No extra questions needed.
                                                    Confirm your slot below.
                                                </p>
                                            )}
                                            {eventQuestions(event).map(
                                                (question) => (
                                                    <div
                                                        key={question.id}
                                                        className="space-y-2"
                                                    >
                                                        <Label
                                                            htmlFor={`answer-${question.id}`}
                                                        >
                                                            {
                                                                question.question_text
                                                            }
                                                            {question.is_required ? (
                                                                <span className="text-destructive">
                                                                    {' '}
                                                                    *
                                                                </span>
                                                            ) : (
                                                                <span className="text-muted-foreground">
                                                                    {' '}
                                                                    (optional)
                                                                </span>
                                                            )}
                                                        </Label>
                                                        {question.type ===
                                                        'multiple_choice' ? (
                                                            <Select
                                                                value={
                                                                    answers[
                                                                        String(
                                                                            question.id,
                                                                        )
                                                                    ] ?? ''
                                                                }
                                                                onValueChange={(
                                                                    value,
                                                                ) =>
                                                                    setAnswer(
                                                                        question.id,
                                                                        value,
                                                                    )
                                                                }
                                                            >
                                                                <SelectTrigger
                                                                    id={`answer-${question.id}`}
                                                                    className="w-full"
                                                                >
                                                                    <SelectValue placeholder="Select an option" />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    {question.options.map(
                                                                        (
                                                                            option,
                                                                        ) => (
                                                                            <SelectItem
                                                                                key={
                                                                                    option
                                                                                }
                                                                                value={
                                                                                    option
                                                                                }
                                                                            >
                                                                                {
                                                                                    option
                                                                                }
                                                                            </SelectItem>
                                                                        ),
                                                                    )}
                                                                </SelectContent>
                                                            </Select>
                                                        ) : (
                                                            <Textarea
                                                                id={`answer-${question.id}`}
                                                                value={
                                                                    answers[
                                                                        String(
                                                                            question.id,
                                                                        )
                                                                    ] ?? ''
                                                                }
                                                                maxLength={5000}
                                                                onChange={(e) =>
                                                                    setAnswer(
                                                                        question.id,
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                                rows={3}
                                                                placeholder="Your answer"
                                                            />
                                                        )}
                                                        <InputError
                                                            message={
                                                                answerErrors[
                                                                    `answers.${question.id}`
                                                                ]
                                                            }
                                                        />
                                                    </div>
                                                ),
                                            )}
                                            <Button
                                                className="w-full font-bold shadow-sm shadow-primary/20"
                                                onClick={handleInitiateRegister}
                                                disabled={isSubmitting}
                                            >
                                                {isSubmitting
                                                    ? 'Registering...'
                                                    : 'Register for Event'}
                                            </Button>
                                        </>
                                    ) : event.is_registered ? null : (
                                        <div className="space-y-3">
                                            <Button
                                                className="w-full"
                                                disabled
                                                variant="secondary"
                                            >
                                                Registration Unavailable
                                            </Button>
                                            {blockedReason && (
                                                <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-950 dark:text-amber-200">
                                                    <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                                    <div className="space-y-0.5">
                                                        <p className="font-semibold text-foreground">
                                                            Exclusivity
                                                            Restriction
                                                        </p>
                                                        <p className="leading-relaxed">
                                                            {blockedReason}
                                                        </p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ) : (
                            <Card className="border-border">
                                <CardHeader>
                                    <CardTitle>My Participation</CardTitle>
                                    <CardDescription>
                                        {event.my_status === 'upcoming' &&
                                            "You're all set for this event."}
                                        {event.my_status === 'attended' &&
                                            'You attended this event.'}
                                        {event.my_status === 'missed' &&
                                            'You were absent for this event.'}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {event.registration_status ===
                                        'waitlisted' && (
                                        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
                                            You are currently waitlisted. You
                                            will be notified if a slot opens.
                                        </p>
                                    )}

                                    {event.attendance_required &&
                                        event.my_status === 'upcoming' && (
                                            <>
                                                <Button
                                                    variant="secondary"
                                                    className="w-full"
                                                    onClick={() =>
                                                        setQrOpen(true)
                                                    }
                                                >
                                                    <QrCode className="mr-2 size-4" />{' '}
                                                    Attendance QR Code
                                                </Button>
                                                {(event.attendance_sessions
                                                    ?.length ?? 0) > 0 && (
                                                    <div className="space-y-2">
                                                        <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                                            Sessions
                                                        </p>
                                                        {event.attendance_sessions?.map(
                                                            (session) => (
                                                                <div
                                                                    key={
                                                                        session.id
                                                                    }
                                                                    className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm"
                                                                >
                                                                    <span className="font-medium">
                                                                        {
                                                                            session.name
                                                                        }
                                                                    </span>
                                                                    {session.has_checked_in ? (
                                                                        <Badge className="border-none bg-green-500/90 text-white">
                                                                            Checked
                                                                            in
                                                                        </Badge>
                                                                    ) : session.status ===
                                                                      'open' ? (
                                                                        <Badge className="border-none bg-blue-500/90 text-white">
                                                                            Open
                                                                            now
                                                                        </Badge>
                                                                    ) : (
                                                                        <Badge variant="outline">
                                                                            {session.status ===
                                                                            'closed'
                                                                                ? 'Closed'
                                                                                : 'Waiting'}
                                                                        </Badge>
                                                                    )}
                                                                </div>
                                                            ),
                                                        )}
                                                    </div>
                                                )}
                                            </>
                                        )}
                                </CardContent>
                            </Card>
                        )}

                        {!isAdmin && !isOrg && event.is_registered && (
                            <MyEventRecords
                                event={event}
                                receipt={receipt}
                                evaluation={evaluation}
                                certificate={certificate}
                            />
                        )}

                        <Card className="border-border">
                            <CardHeader>
                                <CardTitle>Eligibility</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="text-sm text-muted-foreground">
                                    {getAllowedDepartmentLabels(event).length >
                                    0
                                        ? getAllowedDepartmentLabels(
                                              event,
                                          ).join(', ')
                                        : 'Open to all departments'}
                                </p>
                            </CardContent>
                        </Card>

                        <Card className="border-border">
                            <CardHeader>
                                <CardTitle>Host organizations</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="text-sm text-muted-foreground">
                                    {organizationNames(event) ||
                                        'CSPC Organization'}
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>

            <Dialog open={qrOpen} onOpenChange={setQrOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Attendance QR Code</DialogTitle>
                        <DialogDescription>
                            Your QR appears only while the organization has an
                            attendance session open.
                        </DialogDescription>
                    </DialogHeader>
                    <EventQrTicket
                        eventId={event.id}
                        eventTitle={event.title}
                        eventSchedule={`${formatEventDateRange(event.start_datetime, event.end_datetime)} • ${formatEventTimeRange(event.start_datetime, event.end_datetime)}`}
                        initialSessions={event.attendance_sessions ?? []}
                    />
                </DialogContent>
            </Dialog>

            {/* Registration Confirmation Modal */}
            <Dialog
                open={confirmModalOpen}
                onOpenChange={(open) => {
                    if (!open && !isSubmitting) {
                        setConfirmModalOpen(false);
                    }
                }}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg">
                            <Ticket className="size-5 text-primary" />
                            Confirm Event Registration
                        </DialogTitle>
                        <DialogDescription>
                            Please review your registration details before confirming your slot.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 py-2">
                        {/* Event Summary Card */}
                        <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
                            <div>
                                <Badge variant="outline" className="mb-1 text-[10px] uppercase font-bold text-primary">
                                    {event.category_label ?? event.category}
                                </Badge>
                                <h4 className="font-bold text-base text-foreground leading-snug">
                                    {event.title}
                                </h4>
                                <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5">
                                    <Building2 className="size-3 text-muted-foreground" />
                                    {organizationNames(event) || organizationName(event)}
                                </p>
                            </div>

                            <div className="space-y-2 border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
                                <div className="flex items-center gap-2">
                                    <Calendar className="size-3.5 text-primary shrink-0" />
                                    <span className="font-medium text-foreground">
                                        {formatEventDateRange(
                                            event.start_datetime,
                                            event.end_datetime,
                                        )}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Clock className="size-3.5 text-primary shrink-0" />
                                    <span className="font-medium text-foreground">
                                        {formatEventTimeRange(
                                            event.start_datetime,
                                            event.end_datetime,
                                        )}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <MapPin className="size-3.5 text-primary shrink-0" />
                                    <span className="font-medium text-foreground">
                                        {event.venue ?? 'Campus Venue TBA'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Ticket className="size-3.5 text-primary shrink-0" />
                                    <span className="font-medium text-foreground">
                                        {event.fee && Number(event.fee) > 0 ? (
                                            event.is_fee_exempt ? (
                                                <span className="text-emerald-500 font-semibold">
                                                    Free (Fee Exempted)
                                                </span>
                                            ) : (
                                                `₱${Number(event.effective_fee ?? event.fee).toFixed(2)}`
                                            )
                                        ) : (
                                            <span className="text-emerald-500 font-semibold">
                                                Free Registration
                                            </span>
                                        )}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Answers Review if questions exist */}
                        {eventQuestions(event).length > 0 && (
                            <div className="space-y-2">
                                <h5 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                    Your Questionnaire Responses
                                </h5>
                                <div className="space-y-2.5 rounded-xl border border-border bg-card p-3.5 text-xs">
                                    {eventQuestions(event).map((question) => {
                                        const answerValue = answers[String(question.id)]?.trim();

                                        return (
                                            <div
                                                key={question.id}
                                                className="space-y-1 border-b border-border/50 pb-2 last:border-0 last:pb-0"
                                            >
                                                <p className="font-semibold text-foreground">
                                                    {question.question_text}
                                                </p>
                                                <p className="text-muted-foreground whitespace-pre-wrap">
                                                    {answerValue || (
                                                        <span className="italic text-muted-foreground/60">
                                                            No response provided (optional)
                                                        </span>
                                                    )}
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Confirmation notice */}
                        <div className="rounded-lg bg-primary/5 border border-primary/15 p-3 text-xs text-muted-foreground leading-relaxed">
                            Registering as: <strong className="text-foreground">{auth.user.name}</strong> ({auth.user.department || 'CSPC Student'}).
                            Your digital attendance QR ticket will become accessible upon registration.
                        </div>
                    </div>

                    <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setConfirmModalOpen(false)}
                            disabled={isSubmitting}
                        >
                            Back to Edit
                        </Button>
                        <Button
                            className="font-bold shadow-sm shadow-primary/20"
                            onClick={handleConfirmSubmit}
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? 'Registering...' : 'Yes, Confirm Registration'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
