import { Head, usePage, Link } from '@inertiajs/react';
import { CalendarPlus, ClipboardCheck, ScanLine, UserCheck, ArrowUpRight, Users, Calendar, ArrowRight, Clock, Building2 } from 'lucide-react';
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
        attendance_rate: number;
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
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function OrganizationDashboard({ stats, upcomingEvents, recentParticipants }: OrganizationDashboardProps) {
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

    const organizationName = auth.user.organization_name || 'Your Organization';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Organization Dashboard" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                {/* Hero Greeting */}
                <div className="relative overflow-hidden p-8 rounded-[2.5rem] bg-zinc-950 text-white shadow-2xl">
                    <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-primary/20 rounded-full blur-3xl opacity-50" />
                    <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl opacity-50" />

                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="bg-blue-500/20 text-blue-200 border-blue-500/20 font-bold uppercase tracking-widest px-3 py-1">
                                    Organization
                                </Badge>
                                <span className="text-zinc-500 text-sm font-medium">
                                    {currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                                </span>
                            </div>
                            <div className="space-y-1">
                                <h1 className="text-4xl md:text-5xl font-black tracking-tight">
                                    {greeting()}, <br className="md:hidden" />
                                    <span className="text-primary italic">{auth.user.name.split(' ')[0]}!</span>
                                </h1>
                                <p className="text-zinc-400 font-medium max-w-md">
                                    <span className="text-white font-bold">{organizationName}</span> has{' '}
                                    <span className="text-white font-bold">{stats.active_events} active event{stats.active_events === 1 ? '' : 's'}</span> and{' '}
                                    <span className="text-white font-bold">{stats.participants} participant{stats.participants === 1 ? '' : 's'}</span> registered.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-3 pt-4">
                                <Link href="/organization/events/create">
                                    <Button size="lg" className="rounded-full shadow-lg shadow-primary/30 font-black tracking-wide px-8">
                                        Create Event
                                    </Button>
                                </Link>
                                <Link href="/organization/events">
                                    <Button variant="outline" size="lg" className="rounded-full bg-white/5 border-white/10 backdrop-blur-sm hover:bg-white/10 font-bold">
                                        <Building2 className="mr-2 size-5" /> Manage Events
                                    </Button>
                                </Link>
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-8 bg-black/20 p-6 rounded-3xl backdrop-blur-sm border border-white/5 shadow-inner">
                            <div className="text-center sm:text-left xl:text-center border-b sm:border-b-0 sm:border-r lg:border-b lg:border-r-0 xl:border-b-0 xl:border-r border-white/10 pb-6 sm:pb-0 sm:pr-8 lg:pb-6 lg:pr-0 xl:pb-0 xl:pr-8">
                                <p className="text-5xl md:text-6xl font-black text-white tabular-nums tracking-tighter">
                                    {currentTime.toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        second: '2-digit',
                                    }).replace(/(AM|PM)/i, '').trim()}
                                    <span className="text-2xl text-zinc-500 ml-1">
                                        {currentTime.toLocaleTimeString([], { hour12: true }).slice(-2)}
                                    </span>
                                </p>
                                <p className="text-xs uppercase tracking-widest text-primary font-black mt-1 flex items-center justify-center sm:justify-start xl:justify-center gap-1">
                                    <Clock className="size-3" /> Philippine Standard Time
                                </p>
                            </div>

                            <div className="flex items-center gap-8 text-center">
                                <div className="space-y-1">
                                    <p className="text-4xl font-black text-white">{stats.active_events}</p>
                                    <p className="text-xs uppercase tracking-widest text-zinc-500 font-bold">Active</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-4xl font-black text-white">{stats.participants}</p>
                                    <p className="text-xs uppercase tracking-widest text-zinc-500 font-bold">Participants</p>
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
                        title="Attendance Rate"
                        value={`${stats.attendance_rate}%`}
                        icon={ScanLine}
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
                    <div className="md:col-span-4 flex flex-col gap-4 rounded-xl border border-sidebar-border/70 bg-card p-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Calendar className="h-5 w-5 text-muted-foreground" />
                                <h3 className="font-semibold text-lg">Upcoming Events</h3>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href="/organization/events" className="flex items-center gap-1">
                                    View All <ArrowRight className="h-4 w-4" />
                                </Link>
                            </Button>
                        </div>
                        <div className="flex flex-col gap-4">
                            {upcomingEvents.data.map((event) => (
                                <div key={event.id} className="flex items-center justify-between p-4 rounded-lg border border-sidebar-border/50 hover:bg-muted/50 transition-colors">
                                    <div className="flex flex-col gap-1">
                                        <span className="font-medium">{event.title}</span>
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <span>{eventDate(event.start_datetime)}</span>
                                            <span>•</span>
                                            <span>{event.registrations_count ?? 0} Registered</span>
                                        </div>
                                    </div>
                                    <Badge variant={event.status === 'ongoing' ? 'default' : 'secondary'} className="capitalize">
                                        {event.status}
                                    </Badge>
                                </div>
                            ))}
                            {upcomingEvents.data.length === 0 && (
                                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                                    <p>No upcoming events scheduled.</p>
                                    <Button variant="link" size="sm" asChild>
                                        <Link href="/organization/events/create">Schedule one today</Link>
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Recent Registrations Section */}
                    <div className="md:col-span-3 flex flex-col gap-4 rounded-xl border border-sidebar-border/70 bg-card p-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Users className="h-5 w-5 text-muted-foreground" />
                                <h3 className="font-semibold text-lg">Recent Participants</h3>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href="/organization/participants">
                                    <ArrowUpRight className="h-4 w-4" />
                                </Link>
                            </Button>
                        </div>
                        <div className="flex flex-col gap-5 mt-2">
                            {recentParticipants.map((p) => (
                                <div key={p.id} className="flex items-center gap-3">
                                    <Avatar className="h-9 w-9">
                                        <AvatarImage src={p.avatar ?? undefined} />
                                        <AvatarFallback>{p.name.charAt(0)}</AvatarFallback>
                                    </Avatar>
                                    <div className="flex flex-col flex-1 overflow-hidden">
                                        <span className="text-sm font-medium truncate">{p.name}</span>
                                        <span className="text-xs text-muted-foreground truncate">registered for {p.event}</span>
                                    </div>
                                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">{relativeTime(p.registered_at)}</span>
                                </div>
                            ))}
                            {recentParticipants.length === 0 && (
                                <p className="text-sm text-muted-foreground py-4 text-center">No participants yet.</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
