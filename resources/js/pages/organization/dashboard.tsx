import { Head, usePage, Link } from '@inertiajs/react';
import {
    CalendarPlus,
    ClipboardCheck,
    CheckCircle,
    UserCheck,
    ArrowUpRight,
    Users,
    Calendar,
    ArrowRight,
    Clock,
    Building2,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { DashboardCard } from '@/components/dashboard-card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Dashboard', href: '/organization/dashboard' },
];

interface RecentParticipant {
    id: number;
    name: string;
    avatar: string | null;
    event: string;
    registered_at: string | null;
}

interface OrganizationDashboardProps {
    stats: {
        active_events: number;
        total_events: number;
        participants: number;
        concluded_events: number;
    };
    upcomingEvents: { data: EventResource[] };
    recentParticipants: RecentParticipant[];
}

function relativeTime(iso: string | null): string {
    if (!iso) {
        return '';
    }
    const diffMs = Date.now() - new Date(iso).getTime();
    const minutes = Math.round(diffMs / 60000);
    if (minutes < 1) {
        return 'just now';
    }
    if (minutes < 60) {
        return `${minutes}m ago`;
    }
    const hours = Math.round(minutes / 60);
    if (hours < 24) {
        return `${hours}h ago`;
    }
    return `${Math.round(hours / 24)}d ago`;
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

export default function OrganizationDashboard({
    stats,
    upcomingEvents,
    recentParticipants,
}: OrganizationDashboardProps) {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(auth.user.department);
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const greeting = () => {
        const hour = currentTime.getHours();
        if (hour < 12) return 'Good Morning';
        if (hour < 18) return 'Good Afternoon';
        return 'Good Evening';
    };

    const organizationName = auth.user.name || 'Your Organization';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Organization Dashboard" />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                {/* Hero Greeting */}
                <div className="relative overflow-hidden rounded-[2.5rem] bg-zinc-950 p-8 text-white shadow-2xl">
                    <div className="absolute top-0 right-0 -mt-16 -mr-16 h-64 w-64 rounded-full bg-primary/20 opacity-50 blur-3xl" />
                    <div className="absolute bottom-0 left-0 -mb-16 -ml-16 h-64 w-64 rounded-full bg-blue-500/10 opacity-50 blur-3xl" />

                    <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
                        <div className="min-w-0 flex-1 space-y-4">
                            <div className="flex items-center gap-2">
                                <Badge
                                    variant="secondary"
                                    className="border-blue-500/20 bg-blue-500/20 px-3 py-1 font-bold tracking-widest text-blue-200 uppercase"
                                >
                                    Organization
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
                                <h1 className="text-3xl leading-tight font-black tracking-tight sm:text-4xl md:text-5xl">
                                    {greeting()},{' '}
                                    <span className="bg-gradient-to-r from-sky-400 via-blue-300 to-indigo-300 bg-clip-text text-transparent italic font-black">
                                        {organizationName}!
                                    </span>
                                </h1>
                                <p className="max-w-2xl font-medium text-zinc-400">
                                    <span className="font-bold text-white">
                                        {organizationName}
                                    </span>{' '}
                                    has{' '}
                                    <span className="font-bold text-white">
                                        {stats.active_events} active event
                                        {stats.active_events === 1 ? '' : 's'}
                                    </span>{' '}
                                    and{' '}
                                    <span className="font-bold text-white">
                                        {stats.participants} participant
                                        {stats.participants === 1 ? '' : 's'}
                                    </span>{' '}
                                    registered.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-3 pt-4">
                                <Link href="/organization/events/create">
                                    <Button
                                        size="lg"
                                        className="rounded-full bg-blue-600 px-7 font-bold tracking-wide text-white shadow-lg shadow-blue-600/30 hover:bg-blue-500 transition-all"
                                    >
                                        Create Event
                                    </Button>
                                </Link>
                                <Link href="/organization/events">
                                    <Button
                                        variant="outline"
                                        size="lg"
                                        className="rounded-full border-white/20 bg-white/5 font-bold text-white backdrop-blur-sm hover:bg-white/10 hover:text-white"
                                    >
                                        <Building2 className="mr-2 size-5" />{' '}
                                        Manage Events
                                    </Button>
                                </Link>
                            </div>
                        </div>

                        <div className="flex w-full shrink-0 flex-col items-center gap-5 rounded-2xl border border-white/10 bg-white/5 p-4 shadow-inner backdrop-blur-md sm:w-auto lg:min-w-[12rem]">
                            <div className="w-full text-center">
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
                                <p className="mt-1 flex items-center justify-center gap-1.5 text-[10px] font-bold tracking-widest text-sky-400 uppercase">
                                    <Clock className="size-3 text-sky-400" /> Philippine
                                    Standard Time
                                </p>
                            </div>

                            <div className="flex w-full items-center justify-center gap-6 border-t border-white/10 pt-4 text-center">
                                <div className="space-y-0.5">
                                    <p className="text-2xl font-extrabold text-white sm:text-3xl">
                                        {stats.active_events}
                                    </p>
                                    <p className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase">
                                        Active
                                    </p>
                                </div>
                                <div className="space-y-0.5">
                                    <p className="text-2xl font-extrabold text-white sm:text-3xl">
                                        {stats.participants}
                                    </p>
                                    <p className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase">
                                        Participants
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    <DashboardCard
                        title="Active Events"
                        value={String(stats.active_events)}
                        icon={CalendarPlus}
                        iconClassName={deptColors.className}
                    />
                    <DashboardCard
                        title="Registered Participants"
                        value={String(stats.participants)}
                        icon={UserCheck}
                        iconClassName={deptColors.className}
                    />
                    <DashboardCard
                        title="Concluded Events"
                        value={String(stats.concluded_events)}
                        icon={CheckCircle}
                        iconClassName={deptColors.className}
                    />
                    <DashboardCard
                        title="Total Events"
                        value={String(stats.total_events)}
                        icon={ClipboardCheck}
                        iconClassName={deptColors.className}
                    />
                </div>

                <div className="grid gap-6 md:grid-cols-7">
                    {/* Upcoming Events Section */}
                    <div className="flex flex-col gap-4 rounded-xl border border-border/70 bg-card p-6 md:col-span-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Calendar className="h-5 w-5 text-muted-foreground" />
                                <h3 className="text-lg font-semibold">
                                    Upcoming Events
                                </h3>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link
                                    href="/organization/events"
                                    className="flex items-center gap-1"
                                >
                                    View All <ArrowRight className="h-4 w-4" />
                                </Link>
                            </Button>
                        </div>
                        <div className="flex flex-col gap-4">
                            {upcomingEvents.data.map((event) => (
                                <div
                                    key={event.id}
                                    className="flex items-center justify-between rounded-lg border border-border/50 p-4 transition-colors hover:bg-muted/50"
                                >
                                    <div className="flex flex-col gap-1">
                                        <span className="font-medium">
                                            {event.title}
                                        </span>
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <span>
                                                {eventDate(
                                                    event.start_datetime,
                                                )}
                                            </span>
                                            <span>•</span>
                                            <span>
                                                {event.registrations_count ?? 0}{' '}
                                                Registered
                                            </span>
                                        </div>
                                    </div>
                                    <Badge
                                        variant={
                                            event.status === 'ongoing'
                                                ? 'default'
                                                : 'secondary'
                                        }
                                        className="capitalize"
                                    >
                                        {event.status}
                                    </Badge>
                                </div>
                            ))}
                            {upcomingEvents.data.length === 0 && (
                                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                                    <p>No upcoming events scheduled.</p>
                                    <Button variant="link" size="sm" asChild>
                                        <Link href="/organization/events/create">
                                            Schedule one today
                                        </Link>
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Recent Registrations Section */}
                    <div className="flex flex-col gap-4 rounded-xl border border-border/70 bg-card p-6 md:col-span-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Users className="h-5 w-5 text-muted-foreground" />
                                <h3 className="text-lg font-semibold">
                                    Recent Participants
                                </h3>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href="/organization/participants">
                                    <ArrowUpRight className="h-4 w-4" />
                                </Link>
                            </Button>
                        </div>
                        <div className="mt-2 flex flex-col gap-5">
                            {recentParticipants.map((p) => (
                                <div
                                    key={p.id}
                                    className="flex items-center gap-3"
                                >
                                    <Avatar className="h-9 w-9">
                                        <AvatarImage
                                            src={p.avatar ?? undefined}
                                        />
                                        <AvatarFallback>
                                            {p.name.charAt(0)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="flex flex-1 flex-col overflow-hidden">
                                        <span className="truncate text-sm font-medium">
                                            {p.name}
                                        </span>
                                        <span className="truncate text-xs text-muted-foreground">
                                            registered for {p.event}
                                        </span>
                                    </div>
                                    <span className="text-[10px] whitespace-nowrap text-muted-foreground">
                                        {relativeTime(p.registered_at)}
                                    </span>
                                </div>
                            ))}
                            {recentParticipants.length === 0 && (
                                <p className="py-4 text-center text-sm text-muted-foreground">
                                    No participants yet.
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
