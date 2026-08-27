import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Calendar,
    Clock,
    Zap,
    Star,
    ChevronRight,
    Trophy,
    ArrowUpRight,
    School,
    Award,
    Bell,
    CheckCircle2,
    Receipt,
} from 'lucide-react';
import { useState, useEffect } from 'react';

import { index as studentEvents } from '@/actions/App/Http/Controllers/Student/EventController';
import { store as registerEvent } from '@/actions/App/Http/Controllers/Student/RegistrationController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import {
    getRegistrationBlockedReason,
    isDepartmentEligible,
    isRegistrationClosed,
} from '@/lib/event-registration';
import type { BreadcrumbItem, EventResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student Dashboard', href: '/student/dashboard' },
];

const FALLBACK_IMAGE =
    'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=800&q=80';

interface StudentDashboardProps {
    stats: {
        registered: number;
        attended: number;
        certificates: number;
    };
    upcomingEvents: { data: EventResource[] };
    recommendedEvents: { data: EventResource[] };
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

export default function StudentDashboard({
    stats,
    upcomingEvents,
    recommendedEvents,
}: StudentDashboardProps) {
    const { auth } = usePage().props;
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const interval = setInterval(() => {
            router.reload({
                only: ['upcomingEvents', 'recommendedEvents', 'stats'],
                preserveUrl: true,
            });
        }, 3000);

        return () => clearInterval(interval);
    }, []);

    const greeting = () => {
        const hour = currentTime.getHours();
        if (hour < 12) return 'Good Morning';
        if (hour < 18) return 'Good Afternoon';
        return 'Good Evening';
    };

    const department = auth.user.department || 'College of Computer Studies';
    const deptColors = getDepartmentColors(department);

    const handleRegister = (event: EventResource) => {
        if (isRegistrationClosed(event)) {
            return;
        }

        if (
            event.has_registration_questions ||
            (event.registration_questions?.length ?? 0) > 0
        ) {
            router.visit(studentEvents.url());

            return;
        }

        router.post(registerEvent.url(event.id), {}, { preserveScroll: true });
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
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <Badge
                                    variant="secondary"
                                    className="border-blue-500/20 bg-blue-500/20 px-3 py-1 font-bold tracking-widest text-blue-200 uppercase"
                                >
                                    Student
                                </Badge>
                                <span className="text-sm font-medium text-zinc-500">
                                    {currentTime.toLocaleDateString('en-US', {
                                        weekday: 'long',
                                        month: 'long',
                                        day: 'numeric',
                                    })}
                                </span>
                            </div>
                            <div className="space-y-1">
                                <h1 className="text-4xl font-black tracking-tight md:text-5xl">
                                    {greeting()}, <br className="md:hidden" />
                                    <span className="text-primary italic">
                                        {auth.user.name.split(' ')[0]}!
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
                            <div className="flex flex-wrap gap-3 pt-4">
                                <Link href="/student/events">
                                    <Button
                                        size="lg"
                                        className="rounded-full px-8 font-black tracking-wide shadow-lg shadow-primary/30"
                                    >
                                        Browse Events
                                    </Button>
                                </Link>
                                <Link href="/student/my-events">
                                    <Button
                                        variant="outline"
                                        size="lg"
                                        className="rounded-full border-white/20 bg-white/5 font-bold text-white backdrop-blur-sm hover:bg-white/10 hover:text-white"
                                    >
                                        <School className="mr-2 size-5" /> My
                                        Events
                                    </Button>
                                </Link>
                            </div>
                        </div>

                        <div className="flex flex-col items-center gap-8 rounded-3xl border border-white/5 bg-black/20 p-6 shadow-inner backdrop-blur-sm sm:flex-row lg:flex-col xl:flex-row">
                            {/* Time Display */}
                            <div className="border-b border-white/10 pb-6 text-center sm:border-r sm:border-b-0 sm:pr-8 sm:pb-0 sm:text-left lg:border-r-0 lg:border-b lg:pr-0 lg:pb-6 xl:border-r xl:border-b-0 xl:pr-8 xl:pb-0 xl:text-center">
                                <p className="text-5xl font-black tracking-tighter text-white tabular-nums md:text-6xl">
                                    {currentTime
                                        .toLocaleTimeString([], {
                                            hour: '2-digit',
                                            minute: '2-digit',
                                            second: '2-digit',
                                        })
                                        .replace(/(AM|PM)/i, '')
                                        .trim()}
                                    <span className="ml-1 text-2xl text-zinc-500">
                                        {currentTime
                                            .toLocaleTimeString([], {
                                                hour12: true,
                                            })
                                            .slice(-2)}
                                    </span>
                                </p>
                                <p className="mt-1 flex items-center justify-center gap-1 text-xs font-black tracking-widest text-primary uppercase sm:justify-start xl:justify-center">
                                    <Clock className="size-3" /> Philippine
                                    Standard Time
                                </p>
                            </div>

                            {/* Stats */}
                            <div className="flex items-center gap-8 text-center">
                                <div className="space-y-1">
                                    <p className="text-4xl font-black text-white">
                                        {stats.registered}
                                    </p>
                                    <p className="text-xs font-bold tracking-widest text-zinc-500 uppercase">
                                        Registered
                                    </p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-4xl font-black text-white">
                                        {stats.attended}
                                    </p>
                                    <p className="text-xs font-bold tracking-widest text-zinc-500 uppercase">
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
                        <div className="flex items-center justify-between px-2">
                            <h2 className="flex items-center gap-3 text-2xl font-black tracking-tight">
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
                            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                                {recommendedEvents.data.map((event) => (
                                    <Card
                                        key={event.id}
                                        className="group overflow-hidden border-border bg-card/50 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl"
                                    >
                                        <div className="relative h-48 overflow-hidden">
                                            <img
                                                src={
                                                    event.banner_image ||
                                                    FALLBACK_IMAGE
                                                }
                                                alt={event.title}
                                                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                                            />
                                            <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent" />
                                            <div className="absolute right-4 bottom-4 left-4 flex items-end justify-between">
                                                <div className="space-y-1">
                                                    <Badge className="border-none bg-primary text-[10px] font-bold tracking-widest capitalize uppercase hover:bg-primary">
                                                        {event.category}
                                                    </Badge>
                                                    <h3 className="text-lg leading-tight font-bold text-white">
                                                        {event.title}
                                                    </h3>
                                                </div>
                                            </div>
                                        </div>
                                        <CardContent className="flex items-center justify-between bg-muted/20 p-5">
                                            <div className="flex items-center gap-3">
                                                <div className="rounded-xl bg-primary/10 p-2">
                                                    <Calendar className="size-4 text-primary" />
                                                </div>
                                                <span className="text-sm font-bold text-muted-foreground">
                                                    {eventDate(
                                                        event.start_datetime,
                                                    )}
                                                </span>
                                            </div>
                                            {isRegistrationClosed(event) ? (
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    className="rounded-xl font-bold"
                                                    disabled
                                                >
                                                    Event Registration Ended
                                                </Button>
                                            ) : !isDepartmentEligible(event) ? (
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    className="rounded-xl font-bold"
                                                    disabled
                                                    title={
                                                        getRegistrationBlockedReason(
                                                            event,
                                                        ) ?? undefined
                                                    }
                                                >
                                                    Not Available
                                                </Button>
                                            ) : (
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    className="rounded-xl font-bold"
                                                    onClick={() =>
                                                        handleRegister(event)
                                                    }
                                                >
                                                    Join Event
                                                </Button>
                                            )}
                                        </CardContent>
                                    </Card>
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

                        <div className="grid grid-cols-2 gap-4">
                            {[
                                {
                                    label: 'Sports Events',
                                    icon: Trophy,
                                    color: 'bg-orange-500',
                                    iconClass:
                                        'bg-orange-500/10 text-orange-600 dark:text-orange-400',
                                    href: '/student/sports',
                                },
                                {
                                    label: 'Receipts',
                                    icon: Receipt,
                                    color: 'bg-purple-500',
                                    iconClass:
                                        'bg-purple-500/10 text-purple-600 dark:text-purple-400',
                                    href: '/student/receipts',
                                },
                                {
                                    label: 'Evaluations',
                                    icon: Star,
                                    color: 'bg-blue-500',
                                    iconClass:
                                        'bg-blue-500/10 text-blue-600 dark:text-blue-400',
                                    href: '/student/evaluations',
                                },
                                {
                                    label: 'Certificates',
                                    icon: Award,
                                    color: 'bg-rose-500',
                                    iconClass:
                                        'bg-rose-500/10 text-rose-600 dark:text-rose-400',
                                    href: '/student/certificates',
                                },
                            ].map((action, i) => (
                                <Link key={i} href={action.href}>
                                    <Card className="group relative h-full cursor-pointer overflow-hidden border-border transition-all hover:border-primary/50 hover:bg-muted/50">
                                        <div
                                            className={`absolute top-0 left-0 h-full w-1 ${action.color}`}
                                        />
                                        <CardContent className="space-y-3 p-4">
                                            <div
                                                className={`w-fit rounded-lg p-2 ${action.iconClass}`}
                                            >
                                                <action.icon className="size-5" />
                                            </div>
                                            <p className="text-xs leading-none font-black tracking-widest uppercase">
                                                {action.label}
                                            </p>
                                        </CardContent>
                                    </Card>
                                </Link>
                            ))}
                        </div>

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
                                            className={`rounded-xl border bg-white p-2 shadow-sm ${ach.color}`}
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
                                    <div className="rounded-xl border bg-white p-2 text-blue-500 shadow-sm">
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
        </AppLayout>
    );
}
