import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Calendar,
    Clock,
    Zap,
    ChevronRight,
    ArrowUpRight,
    Award,
    Bell,
    CheckCircle2,
    Megaphone,
    MapPin,
    Building2,
    Ticket,
    School,
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';

import { store as registerEvent } from '@/actions/App/Http/Controllers/Student/RegistrationController';
import { StudentEventCard } from '@/components/events/student-event-card';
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
import { getDepartmentColors } from '@/config/department-colors';
import { useDepartmentCatalog } from '@/hooks/use-academic-catalog';
import AppLayout from '@/layouts/app-layout';
import {
    formatEventSchedule,
    formatEventScheduleTime,
} from '@/lib/event-datetime';
import {
    isDepartmentEligible,
    isRegistrationClosed,
} from '@/lib/event-registration';
import type { BreadcrumbItem, EventResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student Dashboard', href: '/student/dashboard' },
];

export interface DashboardAnnouncement {
    id: number;
    title: string;
    body: string;
    event_id: number;
    event_title: string;
    organization_name: string;
    organization_acronym?: string | null;
    is_registered: boolean;
    created_at: string;
}

interface StudentDashboardProps {
    stats: {
        registered: number;
        attended: number;
        certificates: number;
    };
    upcomingEvents: { data: EventResource[] };
    recommendedEvents: { data: EventResource[] };
    announcements?: DashboardAnnouncement[];
}

function eventDate(iso: string | null): string {
    if (!iso) {
        return 'TBA';
    }
    return new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
}

function formatAnnouncementDate(iso: string): string {
    const date = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
}

export default function StudentDashboard({
    stats,
    upcomingEvents,
    recommendedEvents,
    announcements = [],
}: StudentDashboardProps) {
    const { getDepartmentLabel } = useDepartmentCatalog();
    const { auth } = usePage().props;
    const [currentTime, setCurrentTime] = useState(new Date());
    const [announcementFilter, setAnnouncementFilter] = useState<'registered' | 'all'>('registered');
    const [confirmEvent, setConfirmEvent] = useState<EventResource | null>(null);
    const [isJoining, setIsJoining] = useState(false);

    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const interval = setInterval(() => {
            router.reload({
                only: ['upcomingEvents', 'recommendedEvents', 'stats', 'announcements'],
                preserveUrl: true,
            });
        }, 3000);

        return () => clearInterval(interval);
    }, []);

    const filteredAnnouncements = useMemo(() => {
        if (announcementFilter === 'registered') {
            return announcements.filter((a) => a.is_registered);
        }
        return announcements;
    }, [announcements, announcementFilter]);

    const registeredAnnouncementsCount = useMemo(() => {
        return announcements.filter((a) => a.is_registered).length;
    }, [announcements]);

    const greeting = () => {
        const hour = currentTime.getHours();
        if (hour < 12) return 'Good Morning';
        if (hour < 18) return 'Good Afternoon';
        return 'Good Evening';
    };

    const department = auth.user.department ?? null;
    const deptColors = getDepartmentColors(department);

    const handleJoinClick = (event: EventResource) => {
        if (isRegistrationClosed(event) || !isDepartmentEligible(event)) {
            return;
        }

        setConfirmEvent(event);
    };

    const handleConfirmJoin = () => {
        if (!confirmEvent) {
            return;
        }

        if (
            confirmEvent.has_registration_questions ||
            (confirmEvent.registration_questions?.length ?? 0) > 0
        ) {
            router.visit(`/student/events/${confirmEvent.id}`);
            setConfirmEvent(null);
            return;
        }

        setIsJoining(true);
        router.post(
            registerEvent.url(confirmEvent.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setIsJoining(false);
                    setConfirmEvent(null);
                },
            },
        );
    };

    const honors = [
        {
            title: `${stats.attended} Events Attended`,
            icon: CheckCircle2,
            color: 'text-green-500',
        },
        {
            title: `${stats.certificates} Certificates Earned`,
            icon: Award,
            color: 'text-yellow-500',
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Student Dashboard" />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                {/* Hero Greeting */}
                <div className="relative overflow-hidden rounded-[2.5rem] bg-zinc-950 p-8 text-white shadow-2xl">
                    <div className="absolute top-0 right-0 -mt-16 -mr-16 h-64 w-64 rounded-full bg-primary/20 opacity-50 blur-3xl" />
                    <div className="absolute bottom-0 left-0 -mb-16 -ml-16 h-64 w-64 rounded-full bg-blue-500/10 opacity-50 blur-3xl" />

                    <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
                        <div className="min-w-0 space-y-4">
                            <div className="flex items-center gap-2">
                                <Badge
                                    variant="secondary"
                                    className="border-blue-500/20 bg-blue-500/20 px-3 py-1 font-bold tracking-widest text-blue-200 uppercase"
                                >
                                    Student
                                </Badge>
                                <span className="text-sm font-medium text-zinc-400">
                                    {currentTime.toLocaleDateString('en-US', {
                                        weekday: 'long',
                                        month: 'long',
                                        day: 'numeric',
                                    })}
                                </span>
                            </div>
                            <div className="space-y-1">
                                <h1 className="flex flex-col gap-2 text-3xl font-black tracking-tight sm:text-4xl md:text-5xl">
                                    <span className="leading-normal text-white">
                                        {greeting()},
                                    </span>
                                    <span className="inline-block max-w-full bg-gradient-to-r from-sky-400 via-blue-300 to-indigo-300 bg-clip-text text-3xl leading-normal text-transparent italic font-black [overflow-wrap:anywhere] sm:text-4xl md:text-5xl">
                                        {auth.user.name}!
                                    </span>
                                </h1>
                                <p className="max-w-md font-medium text-zinc-400">
                                    You have{' '}
                                    <span className="font-bold text-white">
                                        {stats.registered} event
                                        {stats.registered === 1 ? '' : 's'}
                                    </span>{' '}
                                    registered. Explore and join more!
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col items-center gap-5 rounded-2xl border border-white/10 bg-white/5 p-4 shadow-inner backdrop-blur-md sm:flex-row lg:flex-col xl:flex-row">
                            {/* Time Display */}
                            <div className="border-b border-white/10 pb-4 text-center sm:border-r sm:border-b-0 sm:pr-6 sm:pb-0 sm:text-left lg:border-r-0 lg:border-b lg:pr-0 lg:pb-4 xl:border-r xl:border-b-0 xl:pr-6 xl:pb-0 xl:text-center">
                                <p className="text-2xl font-extrabold tracking-tight text-white tabular-nums sm:text-3xl">
                                    {currentTime
                                        .toLocaleTimeString([], {
                                            hour: '2-digit',
                                            minute: '2-digit',
                                            second: '2-digit',
                                        })
                                        .replace(/(AM|PM)/i, '')
                                        .trim()}
                                    <span className="ml-1 text-xs font-semibold text-zinc-400 sm:text-sm">
                                        {currentTime
                                            .toLocaleTimeString([], {
                                                hour12: true,
                                            })
                                            .slice(-2)}
                                    </span>
                                </p>
                                <p className="mt-1 flex items-center justify-center gap-1.5 text-[10px] font-bold tracking-widest text-sky-400 uppercase sm:justify-start xl:justify-center">
                                    <Clock className="size-3 text-sky-400" /> Philippine
                                    Standard Time
                                </p>
                            </div>

                            {/* Stats */}
                            <div className="flex items-center gap-6 text-center">
                                <div className="space-y-0.5">
                                    <p className="text-2xl font-extrabold text-white sm:text-3xl">
                                        {stats.registered}
                                    </p>
                                    <p className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase">
                                        Registered
                                    </p>
                                </div>
                                <div className="space-y-0.5">
                                    <p className="text-2xl font-extrabold text-white sm:text-3xl">
                                        {stats.attended}
                                    </p>
                                    <p className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase">
                                        Attended
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Grid */}
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                    {/* Recommended Events */}
                    <div className="space-y-8 lg:col-span-8">
                        <div className="flex min-w-0 items-center justify-between gap-2 px-2">
                            <h2 className="flex min-w-0 items-center gap-2 text-xl font-black tracking-tight sm:gap-3 sm:text-2xl">
                                <Zap className="size-6 fill-primary text-primary" />
                                Recommended For You
                            </h2>
                            <Link href="/student/events">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="font-bold text-muted-foreground hover:text-primary"
                                >
                                    View Feed{' '}
                                    <ArrowUpRight className="ml-2 size-4" />
                                </Button>
                            </Link>
                        </div>

                        {recommendedEvents.data.length > 0 ? (
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                {recommendedEvents.data.map((event) => (
                                    <StudentEventCard
                                        key={event.id}
                                        event={event}
                                        variant="recommendation"
                                        onJoin={handleJoinClick}
                                    />
                                ))}
                            </div>
                        ) : (
                            <Card className="border-dashed">
                                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                                    <Calendar className="mb-3 h-8 w-8 text-muted-foreground" />
                                    <p className="text-muted-foreground">
                                        No new events to recommend right now.
                                    </p>
                                </CardContent>
                            </Card>
                        )}

                        {/* Your Upcoming Events */}
                        <Card className="overflow-hidden border-border shadow-sm">
                            <CardHeader className="border-b bg-muted/30">
                                <CardTitle className="flex items-center gap-2 text-sm font-black tracking-widest uppercase">
                                    <Calendar className="size-4 text-emerald-500" />
                                    Your Upcoming Events
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                {upcomingEvents.data.length > 0 ? (
                                    upcomingEvents.data.map((event) => (
                                        <Link
                                            key={event.id}
                                            href="/student/my-events"
                                            className="group flex cursor-pointer items-center gap-4 border-b p-4 transition-colors last:border-0 hover:bg-muted/50"
                                        >
                                            <div className="rounded-xl bg-primary/10 p-2">
                                                <Calendar className="size-4 text-primary" />
                                            </div>
                                            <div className="flex-1 space-y-1">
                                                <p className="text-sm leading-none font-medium">
                                                    {event.title}
                                                </p>
                                                <p className="text-xs text-muted-foreground italic">
                                                    {eventDate(
                                                        event.start_datetime,
                                                    )}
                                                </p>
                                            </div>
                                            <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                                        </Link>
                                    ))
                                ) : (
                                    <p className="p-6 text-center text-sm text-muted-foreground">
                                        You have no upcoming registered events.
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Right column */}
                    <div className="space-y-8 lg:col-span-4">
                        <Card
                            className={`overflow-hidden border-border ${deptColors.className} shadow-xl`}
                        >
                            <CardContent className="space-y-6 p-6">
                                <div className="flex items-start justify-between">
                                    <div className="rounded-2xl bg-background/60 p-3 shadow-sm backdrop-blur-md">
                                        <School className="size-6 text-primary" />
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-xs leading-none font-bold tracking-widest uppercase opacity-80">
                                        Department
                                    </p>
                                    <h3 className="text-xl leading-tight font-black tracking-tight">
                                        {department}
                                    </h3>
                                </div>
                            </CardContent>
                        </Card>



                        {/* Side Column: Latest Announcements & Notices */}
                        <Card className="overflow-hidden border-border bg-card/50 backdrop-blur-sm shadow-sm">
                            <CardHeader className="border-b bg-muted/30 pb-3 space-y-3">
                                <div className="flex items-center justify-between">
                                    <CardTitle className="flex items-center gap-2 text-sm font-black tracking-widest uppercase">
                                        <Megaphone className="size-4 text-primary" />
                                        Announcements
                                    </CardTitle>
                                    <Badge variant="outline" className="text-[10px] font-semibold">
                                        {announcementFilter === 'registered' ? registeredAnnouncementsCount : announcements.length}
                                    </Badge>
                                </div>

                                {/* Tiered / Tabbed Feed Switcher */}
                                <div className="flex items-center rounded-lg bg-muted/60 p-1 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => setAnnouncementFilter('registered')}
                                        className={`flex-1 flex items-center justify-center gap-1.5 rounded-md py-1.5 px-2 font-bold transition-all ${announcementFilter === 'registered'
                                            ? 'bg-background text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                    >
                                        <span>My Events</span>
                                        <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${announcementFilter === 'registered'
                                            ? 'bg-primary/10 text-primary font-black'
                                            : 'bg-muted text-muted-foreground'
                                            }`}>
                                            {registeredAnnouncementsCount}
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAnnouncementFilter('all')}
                                        className={`flex-1 flex items-center justify-center gap-1.5 rounded-md py-1.5 px-2 font-bold transition-all ${announcementFilter === 'all'
                                            ? 'bg-background text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                    >
                                        <span>All Campus</span>
                                        <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${announcementFilter === 'all'
                                            ? 'bg-primary/10 text-primary font-black'
                                            : 'bg-muted text-muted-foreground'
                                            }`}>
                                            {announcements.length}
                                        </span>
                                    </button>
                                </div>
                            </CardHeader>
                            <CardContent className="p-0">
                                {filteredAnnouncements.length > 0 ? (
                                    <div className="divide-y divide-border/50">
                                        {filteredAnnouncements.slice(0, 5).map((announcement) => (
                                            <Link
                                                key={announcement.id}
                                                href={`/student/events/${announcement.event_id}`}
                                                className="group block p-4 transition-colors hover:bg-muted/50"
                                            >
                                                <div className="space-y-1.5">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex items-center gap-1.5 min-w-0">
                                                            <span className="truncate text-[11px] font-bold text-primary">
                                                                {announcement.organization_name}
                                                            </span>
                                                            {announcement.is_registered && (
                                                                <span className="shrink-0 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                                                                    Registered
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="text-[10px] text-muted-foreground shrink-0">
                                                            {formatAnnouncementDate(announcement.created_at)}
                                                        </span>
                                                    </div>
                                                    <p className="line-clamp-1 text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                                                        {announcement.title}
                                                    </p>
                                                    <p className="line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                                                        {announcement.body}
                                                    </p>
                                                    <div className="flex items-center gap-1 pt-1 text-[11px] font-medium text-muted-foreground italic">
                                                        <span>Event:</span>
                                                        <span className="truncate not-italic font-semibold text-foreground/80">
                                                            {announcement.event_title}
                                                        </span>
                                                    </div>
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="p-6 text-center text-xs text-muted-foreground space-y-2">
                                        {announcementFilter === 'registered' ? (
                                            <>
                                                <p>No announcements for your registered events yet.</p>
                                                {announcements.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setAnnouncementFilter('all')}
                                                        className="text-primary font-bold hover:underline"
                                                    >
                                                        View all campus announcements ({announcements.length})
                                                    </button>
                                                )}
                                            </>
                                        ) : (
                                            <p>No recent announcements across campus.</p>
                                        )}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card className="border-border bg-muted/20 backdrop-blur-sm">
                            <CardHeader>
                                <CardTitle className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                                    Your Milestones
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {honors.map((ach, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center gap-4"
                                    >
                                        <div
                                            className={`rounded-xl border bg-card p-2 shadow-sm ${ach.color}`}
                                        >
                                            <ach.icon className="size-5" />
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-sm leading-none font-bold">
                                                {ach.title}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                                <div className="flex items-center gap-4">
                                    <div className="rounded-xl border bg-card p-2 text-blue-500 shadow-sm">
                                        <Bell className="size-5" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm leading-none font-bold">
                                            {stats.registered} Active
                                            Registrations
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>

            {/* Join Event Confirmation Modal */}
            <Dialog
                open={confirmEvent !== null}
                onOpenChange={(open) => {
                    if (!open && !isJoining) {
                        setConfirmEvent(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg">
                            <Zap className="size-5 text-primary" />
                            {confirmEvent?.has_registration_questions ||
                                (confirmEvent?.registration_questions?.length ?? 0) > 0
                                ? 'Registration Questions Required'
                                : 'Confirm Event Registration'}
                        </DialogTitle>
                        <DialogDescription>
                            {confirmEvent?.has_registration_questions ||
                                (confirmEvent?.registration_questions?.length ?? 0) > 0
                                ? 'This event requires additional questionnaire responses before you can join.'
                                : 'Please verify the event schedule and details before completing your registration.'}
                        </DialogDescription>
                    </DialogHeader>

                    {confirmEvent && (
                        <div className="space-y-4 py-2">
                            {/* Event Card preview */}
                            <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
                                <div>
                                    <Badge variant="outline" className="mb-1 text-[10px] uppercase font-bold text-primary">
                                        {confirmEvent.category_label ?? confirmEvent.category}
                                    </Badge>
                                    <h4 className="font-bold text-base text-foreground leading-snug">
                                        {confirmEvent.title}
                                    </h4>
                                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5">
                                        <Building2 className="size-3 text-muted-foreground" />
                                        {confirmEvent.organization?.name || 'Campus Organization'}
                                    </p>
                                </div>

                                <div className="space-y-2 border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="size-3.5 text-primary shrink-0" />
                                        <span className="font-medium text-foreground">
                                            {formatEventSchedule(confirmEvent)}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Clock className="size-3.5 text-primary shrink-0" />
                                        <span className="font-medium text-foreground">
                                            {formatEventScheduleTime(confirmEvent)}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <MapPin className="size-3.5 text-primary shrink-0" />
                                        <span className="font-medium text-foreground">
                                            {confirmEvent.venue ?? 'Campus Venue TBA'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Ticket className="size-3.5 text-primary shrink-0" />
                                        <span className="font-medium text-foreground">
                                            {confirmEvent.fee && Number(confirmEvent.fee) > 0 ? (
                                                confirmEvent.is_fee_exempt ? (
                                                    <span className="text-emerald-500 font-semibold">
                                                        Free (Exempted)
                                                    </span>
                                                ) : (
                                                    `₱${Number(confirmEvent.effective_fee ?? confirmEvent.fee).toFixed(2)}`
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

                            {/* Student info prompt */}
                            <div className="rounded-lg bg-primary/5 border border-primary/15 p-3 text-xs text-muted-foreground">
                                Registering as: <strong className="text-foreground">{auth.user.name}</strong> ({auth.user.department ? getDepartmentLabel(auth.user.department) : 'CSPC Student'})
                            </div>
                        </div>
                    )}

                    <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setConfirmEvent(null)}
                            disabled={isJoining}
                        >
                            Cancel
                        </Button>
                        {confirmEvent?.has_registration_questions ||
                            (confirmEvent?.registration_questions?.length ?? 0) > 0 ? (
                            <Button
                                className="font-bold shadow-sm shadow-primary/20"
                                onClick={handleConfirmJoin}
                            >
                                Proceed to Questions{' '}
                                <ArrowUpRight className="ml-1.5 size-4" />
                            </Button>
                        ) : (
                            <Button
                                className="font-bold shadow-sm shadow-primary/20"
                                onClick={handleConfirmJoin}
                                disabled={isJoining}
                            >
                                {isJoining ? 'Joining...' : 'Confirm & Join Event'}
                            </Button>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
