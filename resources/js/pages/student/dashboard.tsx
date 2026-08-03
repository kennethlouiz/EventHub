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

import { store as registerEvent } from '@/actions/App/Http/Controllers/Student/RegistrationController';
import { index as studentEvents } from '@/actions/App/Http/Controllers/Student/EventController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import { getRegistrationBlockedReason, isDepartmentEligible, isRegistrationClosed } from '@/lib/event-registration';
import type { BreadcrumbItem, EventResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Student Dashboard', href: '/student/dashboard' }];

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=800&q=80';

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
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function StudentDashboard({ stats, upcomingEvents, recommendedEvents }: StudentDashboardProps) {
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

        if (event.has_registration_questions || (event.registration_questions?.length ?? 0) > 0) {
            router.visit(studentEvents.url());

            return;
        }

        router.post(registerEvent.url(event.id), {}, { preserveScroll: true });
    };

    const honors = [
        { title: `${stats.attended} Events Attended`, icon: CheckCircle2, color: 'text-green-500' },
        { title: `${stats.certificates} Certificates Earned`, icon: Award, color: 'text-yellow-500' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Student Dashboard" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                {/* Hero Greeting */}
                <div className="relative overflow-hidden p-8 rounded-[2.5rem] bg-zinc-950 text-white shadow-2xl">
                    <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-primary/20 rounded-full blur-3xl opacity-50" />
                    <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl opacity-50" />

                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="bg-blue-500/20 text-blue-200 border-blue-500/20 font-bold uppercase tracking-widest px-3 py-1">
                                    Student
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
                                    You have <span className="text-white font-bold">{stats.registered} event{stats.registered === 1 ? '' : 's'}</span> registered. Explore and join more!
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-3 pt-4">
                                <Link href="/student/events">
                                    <Button size="lg" className="rounded-full shadow-lg shadow-primary/30 font-black tracking-wide px-8">
                                        Browse Events
                                    </Button>
                                </Link>
                                <Link href="/student/my-events">
                                    <Button variant="outline" size="lg" className="rounded-full bg-white/5 border-white/10 backdrop-blur-sm hover:bg-white/10 font-bold">
                                        <School className="mr-2 size-5" /> My Events
                                    </Button>
                                </Link>
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-8 bg-black/20 p-6 rounded-3xl backdrop-blur-sm border border-white/5 shadow-inner">
                            {/* Time Display */}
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

                            {/* Stats */}
                            <div className="flex items-center gap-8 text-center">
                                <div className="space-y-1">
                                    <p className="text-4xl font-black text-white">{stats.registered}</p>
                                    <p className="text-xs uppercase tracking-widest text-zinc-500 font-bold">Registered</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-4xl font-black text-white">{stats.attended}</p>
                                    <p className="text-xs uppercase tracking-widest text-zinc-500 font-bold">Attended</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Recommended Events */}
                    <div className="lg:col-span-8 space-y-8">
                        <div className="flex items-center justify-between px-2">
                            <h2 className="text-2xl font-black tracking-tight flex items-center gap-3">
                                <Zap className="text-primary fill-primary size-6" />
                                Recommended For You
                            </h2>
                            <Link href="/student/events">
                                <Button variant="ghost" size="sm" className="font-bold text-muted-foreground hover:text-primary">
                                    View Feed <ArrowUpRight className="ml-2 size-4" />
                                </Button>
                            </Link>
                        </div>

                        {recommendedEvents.data.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {recommendedEvents.data.map((event) => (
                                    <Card key={event.id} className="group overflow-hidden border-sidebar-border bg-card/50 backdrop-blur-sm hover:shadow-2xl hover:-translate-y-1 transition-all duration-300">
                                        <div className="relative h-48 overflow-hidden">
                                            <img
                                                src={event.banner_image || FALLBACK_IMAGE}
                                                alt={event.title}
                                                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                                            />
                                            <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent" />
                                            <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
                                                <div className="space-y-1">
                                                    <Badge className="bg-primary hover:bg-primary border-none text-[10px] font-bold uppercase tracking-widest capitalize">
                                                        {event.category}
                                                    </Badge>
                                                    <h3 className="text-white font-bold text-lg leading-tight">{event.title}</h3>
                                                </div>
                                            </div>
                                        </div>
                                        <CardContent className="p-5 flex items-center justify-between bg-muted/20">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 rounded-xl bg-primary/10">
                                                    <Calendar className="size-4 text-primary" />
                                                </div>
                                                <span className="text-sm font-bold text-muted-foreground">{eventDate(event.start_datetime)}</span>
                                            </div>
                                            {isRegistrationClosed(event) ? (
                                                <Button variant="secondary" size="sm" className="rounded-xl font-bold" disabled>
                                                    Event Registration Ended
                                                </Button>
                                            ) : !isDepartmentEligible(event) ? (
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    className="rounded-xl font-bold"
                                                    disabled
                                                    title={getRegistrationBlockedReason(event) ?? undefined}
                                                >
                                                    Not Available
                                                </Button>
                                            ) : (
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    className="rounded-xl font-bold"
                                                    onClick={() => handleRegister(event)}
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
                                    <Calendar className="h-8 w-8 text-muted-foreground mb-3" />
                                    <p className="text-muted-foreground">No new events to recommend right now.</p>
                                </CardContent>
                            </Card>
                        )}

                        {/* Your Upcoming Events */}
                        <Card className="border-sidebar-border shadow-sm overflow-hidden">
                            <CardHeader className="border-b bg-muted/30">
                                <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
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
                                            className="p-4 flex items-center gap-4 hover:bg-muted/50 transition-colors border-b last:border-0 cursor-pointer group"
                                        >
                                            <div className="p-2 rounded-xl bg-primary/10">
                                                <Calendar className="size-4 text-primary" />
                                            </div>
                                            <div className="flex-1 space-y-1">
                                                <p className="text-sm font-medium leading-none">{event.title}</p>
                                                <p className="text-xs text-muted-foreground italic">{eventDate(event.start_datetime)}</p>
                                            </div>
                                            <ChevronRight className="size-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
                                        </Link>
                                    ))
                                ) : (
                                    <p className="p-6 text-sm text-muted-foreground text-center">You have no upcoming registered events.</p>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Right column */}
                    <div className="lg:col-span-4 space-y-8">
                        <Card className={`border-sidebar-border overflow-hidden ${deptColors.iconBg} shadow-xl text-primary-foreground`}>
                            <CardContent className="p-6 space-y-6">
                                <div className="flex items-start justify-between">
                                    <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-md">
                                        <School className="size-6 text-white" />
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-xs font-bold opacity-80 uppercase tracking-widest leading-none">Department</p>
                                    <h3 className="text-xl font-black leading-tight tracking-tight">{department}</h3>
                                </div>
                            </CardContent>
                        </Card>

                        <div className="grid grid-cols-2 gap-4">
                            {[
                                { label: 'Sports Events', icon: Trophy, color: 'bg-orange-500', href: '/student/sports' },
                                { label: 'Receipts', icon: Receipt, color: 'bg-purple-500', href: '/student/receipts' },
                                { label: 'Evaluations', icon: Star, color: 'bg-blue-500', href: '/student/evaluations' },
                                { label: 'Certificates', icon: Award, color: 'bg-rose-500', href: '/student/certificates' },
                            ].map((action, i) => (
                                <Link key={i} href={action.href}>
                                    <Card className="h-full border-sidebar-border hover:border-primary/50 transition-all cursor-pointer group hover:bg-muted/50 overflow-hidden relative">
                                        <div className={`absolute top-0 left-0 w-1 h-full ${action.color}`} />
                                        <CardContent className="p-4 space-y-3">
                                            <div className={`p-2 w-fit rounded-lg ${action.color.replace('bg-', 'text-')} bg-opacity-10`}>
                                                <action.icon className="size-5" />
                                            </div>
                                            <p className="text-xs font-black uppercase tracking-widest leading-none">{action.label}</p>
                                        </CardContent>
                                    </Card>
                                </Link>
                            ))}
                        </div>

                        <Card className="border-sidebar-border bg-muted/20 backdrop-blur-sm">
                            <CardHeader>
                                <CardTitle className="text-sm font-black uppercase tracking-widest text-muted-foreground">Your Milestones</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {honors.map((ach, i) => (
                                    <div key={i} className="flex items-center gap-4">
                                        <div className={`p-2 rounded-xl bg-white shadow-sm border ${ach.color}`}>
                                            <ach.icon className="size-5" />
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-sm font-bold leading-none">{ach.title}</p>
                                        </div>
                                    </div>
                                ))}
                                <div className="flex items-center gap-4">
                                    <div className="p-2 rounded-xl bg-white shadow-sm border text-blue-500">
                                        <Bell className="size-5" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm font-bold leading-none">{stats.registered} Active Registrations</p>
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
