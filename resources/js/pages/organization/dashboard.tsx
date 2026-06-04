import { Head, usePage, Link } from '@inertiajs/react';
import { CalendarPlus, ClipboardCheck, ScanLine, UserCheck, ArrowUpRight, Users, Calendar, ArrowRight } from 'lucide-react';
import { DashboardCard } from '@/components/dashboard-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Organization Dashboard" />

            <div className="flex flex-1 flex-col gap-6 p-6">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight">Welcome back, {auth.user.name.split(' ')[0]}!</h2>
                    <p className="text-muted-foreground">Here's what's happening with your organization today.</p>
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
