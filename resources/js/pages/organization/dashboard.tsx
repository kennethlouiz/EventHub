import { Head, usePage, Link } from '@inertiajs/react';
import { CalendarPlus, ClipboardCheck, ScanLine, UserCheck, ArrowUpRight, Users, Calendar, ArrowRight } from 'lucide-react';
import { DashboardCard } from '@/components/dashboard-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Dashboard', href: '/organization/dashboard' },
];

const upcomingEvents = [
    { id: 1, title: 'Sportsfest 2026', date: 'May 15', status: 'Planning', registered: 124 },
    { id: 2, title: 'Tech Innovation Summit', date: 'April 28', status: 'Ongoing', registered: 85 },
];

const recentParticipants = [
    { id: 1, name: 'Peter', event: 'Sportsfest', time: '2 mins ago', avatar: '' },
    { id: 2, name: 'John', event: 'Tech Innovation Summitt', time: '15 mins ago', avatar: '' },
    { id: 3, name: 'Robert', event: 'TTech Innovation Summit', time: '1 hour ago', avatar: '' },
];

export default function OrganizationDashboard() {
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
                        value="3"
                        icon={CalendarPlus}
                        iconClassName={deptColors.className}
                        // trend={{ value: 50, label: 'from last month' }}
                        // description="from last month"
                    />
                    <DashboardCard
                        title="Registered Participants"
                        value="659"
                        icon={UserCheck}
                        iconClassName={deptColors.className}
                        // trend={{ value: 12.5, label: 'from last event' }}
                        // description="from last event"
                    />
                    <DashboardCard
                        title="Attendance Rate"
                        value="92%"
                        icon={ScanLine}
                        iconClassName={deptColors.className}
                        // trend={{ value: 3.2, label: 'from last event' }}
                        // description="from last event"
                    />
                    <DashboardCard
                        title="Evaluation Summary"
                        value="4.8/5"
                        icon={ClipboardCheck}
                        iconClassName={deptColors.className}
                        // description="Average rating"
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
                            {upcomingEvents.map((event) => (
                                <div key={event.id} className="flex items-center justify-between p-4 rounded-lg border border-sidebar-border/50 hover:bg-muted/50 transition-colors">
                                    <div className="flex flex-col gap-1">
                                        <span className="font-medium">{event.title}</span>
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <span>{event.date}</span>
                                            <span>•</span>
                                            <span>{event.registered} Registered</span>
                                        </div>
                                    </div>
                                    <Badge variant={event.status === 'Ongoing' ? 'default' : 'secondary'}>
                                        {event.status}
                                    </Badge>
                                </div>
                            ))}
                            {upcomingEvents.length === 0 && (
                                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                                    <p>No upcoming events scheduled.</p>
                                    <Button variant="link" size="sm">Schedule one today</Button>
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
                                        <AvatarImage src={p.avatar} />
                                        <AvatarFallback>{p.name.charAt(0)}</AvatarFallback>
                                    </Avatar>
                                    <div className="flex flex-col flex-1 overflow-hidden">
                                        <span className="text-sm font-medium truncate">{p.name}</span>
                                        <span className="text-xs text-muted-foreground truncate">registered for {p.event}</span>
                                    </div>
                                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">{p.time}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
