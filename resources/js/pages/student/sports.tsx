import { Head, Link } from '@inertiajs/react';
import { 
    Trophy, 
    MapPin, 
    ChevronRight, 
    Medal, 
    Activity,
    Search,
    Filter,
    Table as TableIcon,
    LayoutDashboard,
    Calendar,
} from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    CardFooter
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource } from '@/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const breadcrumbs: BreadcrumbItem[] = [
    { title: "Student", href: "/student/dashboard" },
    { title: "Sports & Tournaments", href: "/student/sports" },
];

const FALLBACK_IMAGE =
    'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&q=80&w=800';

interface SportsProps {
    events: { data: EventResource[] };
}

function organizationName(event: EventResource): string {
    return event.organization?.organization_name || event.organization?.name || 'CSPC Organization';
}

function formatDate(iso: string | null): string {
    if (!iso) {
        return 'TBA';
    }

    return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function formatLabel(format: string | undefined): string {
    return format === 'individual' ? 'Individual' : 'Team';
}

interface Match {
    id: string;
    teamA: string;
    teamB: string;
    scoreA: number;
    scoreB: number;
    status: 'live' | 'upcoming' | 'finished';
    time: string;
    venue: string;
    tournament: string;
}

const LIVE_MATCHES: Match[] = [
    {
        id: "m1",
        teamA: "CCS Giallo",
        teamB: "CEA Argento",
        scoreA: 85,
        scoreB: 72,
        status: 'live',
        time: "4th Quarter - 0:00",
        venue: "CSPC Gymnasium",
        tournament: "Intramurals 2025"
    },
    {
        id: "m2",
        teamA: "CHS Viola",
        teamB: "CAS Rosso",
        scoreA: 2,
        scoreB: 1,
        status: 'live',
        time: "Set 3",
        venue: "NNHS Gymnasium",
        tournament: "Intramurals 2025"
    }
];

const LEADERBOARD = [
    { rank: 1, team: "CCS Giallo", w: 5, l: 0, pts: 15 },
    { rank: 2, team: "CHS Viola", w: 4, l: 1, pts: 12 },
    { rank: 3, team: "CAS Rosso", w: 3, l: 2, pts: 9 },
    { rank: 4, team: "CEA Argento", w: 2, l: 3, pts: 6 },
    { rank: 5, team: "CTHBM Verde", w: 0, l: 5, pts: 0 },
];

export default function Sports({ events }: SportsProps) {
    const [view, setView] = useState("overview");

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Sports & Tournaments" />
            
            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <h2 className="text-3xl font-bold tracking-tight">Sports & Tournaments</h2>
                        <p className="text-muted-foreground font-medium">
                            Track live scores, brackets, and standings for campus sports events.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm">
                            <Filter className="mr-2 h-4 w-4" /> Filter Sport
                        </Button>
                        {/* <Button size="sm" className="bg-primary shadow-lg shadow-primary/20">
                            <Trophy className="mr-2 h-4 w-4" /> My Team
                        </Button> */}
                    </div>
                </div>

                <Tabs defaultValue="overview" className="w-full" onValueChange={setView}>
                    <TabsList className="grid w-full grid-cols-3 max-w-md mb-8">
                        <TabsTrigger value="overview" className="flex items-center gap-2">
                            <LayoutDashboard className="h-4 w-4" /> Overview
                        </TabsTrigger>
                        <TabsTrigger value="brackets" className="flex items-center gap-2">
                            <Activity className="h-4 w-4" /> Brackets
                        </TabsTrigger>
                        <TabsTrigger value="standings" className="flex items-center gap-2">
                            <TableIcon className="h-4 w-4" /> Standings
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="overview" className="space-y-8 animate-in fade-in duration-500">
                        {/* Live Score Section */}
                        <section className="space-y-4">
                            <div className="flex items-center gap-2">
                                <div className="size-2 bg-red-500 rounded-full animate-pulse" />
                                <h3 className="font-bold text-lg uppercase tracking-wider">Live Now</h3>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {LIVE_MATCHES.map((match) => (
                                    <Card key={match.id} className="border-sidebar-border overflow-hidden bg-sidebar shadow-md hover:shadow-lg transition-shadow">
                                        <CardHeader className="py-3 px-4 bg-muted/30 border-b">
                                            <div className="flex justify-between items-center text-xs font-bold text-muted-foreground">
                                                <span>{match.tournament}</span>
                                                <Badge variant="destructive" className="animate-pulse px-2 py-0 h-5">LIVE</Badge>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="p-6">
                                            <div className="flex items-center justify-between gap-4">
                                                <div className="flex flex-col items-center flex-1 space-y-2">
                                                    <div className="size-12 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                                                        {match.teamA.charAt(0)}
                                                    </div>
                                                    <span className="font-bold text-sm text-center line-clamp-1">{match.teamA}</span>
                                                </div>
                                                <div className="flex flex-col items-center">
                                                    <div className="text-3xl font-black tracking-tighter flex items-center gap-3">
                                                        <span>{match.scoreA}</span>
                                                        <span className="text-muted-foreground/30 text-xl">-</span>
                                                        <span>{match.scoreB}</span>
                                                    </div>
                                                    <Badge variant="outline" className="mt-2 text-[10px] font-mono border-primary/20 bg-primary/5">
                                                        {match.time}
                                                    </Badge>
                                                </div>
                                                <div className="flex flex-col items-center flex-1 space-y-2">
                                                    <div className="size-12 rounded-full bg-secondary/20 flex items-center justify-center font-bold text-secondary-foreground">
                                                        {match.teamB.charAt(0)}
                                                    </div>
                                                    <span className="font-bold text-sm text-center line-clamp-1">{match.teamB}</span>
                                                </div>
                                            </div>
                                        </CardContent>
                                        <CardFooter className="py-2 px-4 bg-muted/10 border-t flex justify-between text-[11px] text-muted-foreground font-medium">
                                            <span className="flex items-center gap-1"><MapPin className="size-3" /> {match.venue}</span>
                                            <Button variant="link" size="sm" className="h-4 p-0 text-[11px] font-bold">Match Details <ChevronRight className="size-3 ml-1" /></Button>
                                        </CardFooter>
                                    </Card>
                                ))}
                            </div>
                        </section>

                        {/* Recent & Upcoming News */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                            <Card className="lg:col-span-2 border-sidebar-border shadow-sm">
                                <CardHeader>
                                    <CardTitle>Competitions</CardTitle>
                                    <CardDescription>Published sports and tournament events from campus organizations.</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {events.data.length > 0 ? (
                                        events.data.map((event) => (
                                            <div
                                                key={event.id}
                                                className="flex gap-4 p-3 rounded-xl border border-sidebar-border/50 hover:bg-muted/50 transition-colors"
                                            >
                                                <div className="size-20 rounded-lg bg-muted flex-shrink-0 overflow-hidden">
                                                    <img
                                                        src={event.banner_image || FALLBACK_IMAGE}
                                                        alt={event.title}
                                                        className="h-full w-full object-cover"
                                                    />
                                                </div>
                                                <div className="flex-1 space-y-2 min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        {event.sport_event?.sport_type && (
                                                            <Badge variant="outline" className="text-[10px]">
                                                                {event.sport_event.sport_type}
                                                            </Badge>
                                                        )}
                                                        <Badge variant="secondary" className="text-[10px] capitalize">
                                                            {formatLabel(event.sport_event?.format)}
                                                        </Badge>
                                                        <Badge className="text-[10px] capitalize">{event.category_label ?? event.category}</Badge>
                                                    </div>
                                                    <h4 className="font-bold line-clamp-1">{event.title}</h4>
                                                    <p className="text-xs text-muted-foreground line-clamp-1">
                                                        {organizationName(event)}
                                                    </p>
                                                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                                                        <span className="flex items-center gap-1">
                                                            <Calendar className="size-3" />
                                                            {formatDate(event.start_datetime)}
                                                        </span>
                                                        <span className="flex items-center gap-1">
                                                            <MapPin className="size-3" />
                                                            {event.venue ?? 'Venue TBA'}
                                                        </span>
                                                    </div>
                                                </div>
                                                <Button variant="ghost" size="sm" className="shrink-0 self-center" asChild>
                                                    <Link href="/student/events">
                                                        View <ChevronRight className="size-4 ml-1" />
                                                    </Link>
                                                </Button>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="flex flex-col items-center justify-center py-12 text-center">
                                            <Trophy className="h-10 w-10 text-muted-foreground/40 mb-3" />
                                            <p className="font-semibold">No competitions yet</p>
                                            <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                                                Sports and tournament events will appear here once organizations publish them.
                                            </p>
                                            <Button variant="outline" size="sm" className="mt-4" asChild>
                                                <Link href="/student/events">Browse Events</Link>
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <Card className="border-sidebar-border shadow-sm bg-primary/5 border-primary/10">
                                <CardHeader>
                                    <CardTitle className="text-lg flex items-center gap-2">
                                        <Medal className="h-5 w-5 text-primary" /> Medals Tally
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {[
                                        { college: "Engineering", g: 12, s: 8, b: 5 },
                                        { college: "Computer Science", g: 10, s: 4, b: 7 },
                                        { college: "Education", g: 5, s: 12, b: 3 },
                                    ].map((c, i) => (
                                        <div key={i} className="flex items-center justify-between">
                                            <span className="text-sm font-bold">{c.college}</span>
                                            <div className="flex gap-3">
                                                <div className="flex items-center gap-1"><span className="size-2 bg-yellow-500 rounded-full" /> {c.g}</div>
                                                <div className="flex items-center gap-1"><span className="size-2 bg-slate-400 rounded-full" /> {c.s}</div>
                                                <div className="flex items-center gap-1"><span className="size-2 bg-amber-700 rounded-full" /> {c.b}</div>
                                            </div>
                                        </div>
                                    ))}
                                    <Button variant="outline" className="w-full mt-4 text-xs font-bold" size="sm">Full Standing</Button>
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    <TabsContent value="brackets" className="animate-in slide-in-from-left duration-500">
                        <Card className="border-sidebar-border shadow-md overflow-hidden p-8 bg-stone-50 dark:bg-zinc-900/50 min-h-[500px]">
                            <div className="flex flex-col items-center space-y-12">
                                <div className="text-center space-y-2">
                                    <Badge className="bg-primary/10 text-primary border-primary/20">Single Elimination</Badge>
                                    <h3 className="text-2xl font-black tracking-tight">Men's Basketball - Finals Path</h3>
                                </div>

                                {/* Mock Bracket Visual */}
                                <div className="flex items-center gap-8 justify-center w-full overflow-x-auto pb-8">
                                    {/* Semi Finals */}
                                    <div className="flex flex-col gap-16">
                                        <div className="space-y-2">
                                            <div className="w-48 p-3 bg-card border rounded-lg shadow-sm font-bold text-sm flex justify-between">
                                                <span>CCS Giallo</span> <span>85</span>
                                            </div>
                                            <div className="w-48 p-3 bg-card border rounded-lg shadow-sm font-bold text-sm text-muted-foreground flex justify-between">
                                                <span>CEA Argento</span> <span>72</span>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <div className="w-48 p-3 bg-card border rounded-lg shadow-sm font-bold text-sm text-muted-foreground flex justify-between">
                                                <span>CAS Rosso</span> <span>64</span>
                                            </div>
                                            <div className="w-48 p-3 bg-card border rounded-lg shadow-sm font-bold text-sm flex justify-between">
                                                <span>CHS Viola</span> <span>91</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Lines */}
                                    <div className="flex flex-col gap-32 py-10">
                                        <div className="w-8 h-20 border-y-2 border-r-2 border-primary/20 rounded-r-xl" />
                                    </div>

                                    {/* Finals */}
                                    <div className="flex flex-col justify-center">
                                        <Card className="w-64 border-2 border-primary shadow-xl bg-primary/5 overflow-hidden">
                                            <div className="bg-primary text-primary-foreground text-[10px] font-bold text-center py-1 uppercase tracking-tighter">Grand Finals</div>
                                            <CardContent className="p-4 space-y-4">
                                                <div className="flex justify-between items-center font-black italic">
                                                    <span>CCS Giallo</span>
                                                    <span className="text-2xl text-primary"></span>
                                                </div>
                                                <div className="text-center text-xs text-muted-foreground font-bold">VS</div>
                                                <div className="flex justify-between items-center font-black italic">
                                                    <span>CHS Viola</span>
                                                    <span className="text-2xl opacity-20">0</span>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    </div>

                                    <div className="flex items-center justify-center pl-8">
                                        <div className="flex flex-col items-center">
                                            <Trophy className="size-20 text-yellow-500 animate-bounce mb-2" />
                                            <span className="text-xs font-black uppercase tracking-widest text-yellow-600">Champion</span>
                                        </div>
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground italic tracking-wide">Interactive Zoom & Pan Brackets Coming Soon</p>
                            </div>
                        </Card>
                    </TabsContent>

                    <TabsContent value="standings" className="animate-in slide-in-from-right duration-500">
                        <Card className="border-sidebar-border shadow-sm">
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div className="space-y-1">
                                    <CardTitle>Team Standings</CardTitle>
                                    <CardDescription>Round Robin Stage - Group A</CardDescription>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Search className="h-4 w-4 text-muted-foreground absolute ml-3" />
                                    <Input placeholder="Search Team..." className="pl-9 h-9 w-48 text-xs" />
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="rounded-xl border border-sidebar-border overflow-hidden">
                                    <table className="w-full text-sm">
                                        <thead className="bg-muted/50 border-b">
                                            <tr className="text-xs uppercase font-black text-muted-foreground tracking-tighter">
                                                <th className="px-4 py-3 text-left">Rank</th>
                                                <th className="px-4 py-3 text-left">Team Name</th>
                                                <th className="px-4 py-3 text-center">W</th>
                                                <th className="px-4 py-3 text-center">L</th>
                                                <th className="px-4 py-3 text-center">Points</th>
                                                <th className="px-4 py-3 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {LEADERBOARD.map((item) => (
                                                <tr key={item.team} className="group hover:bg-primary/5 transition-colors">
                                                    <td className="px-4 py-4 font-black text-lg text-muted-foreground/30">{item.rank}</td>
                                                    <td className="px-4 py-4 font-bold flex items-center gap-3">
                                                        <div className="size-8 rounded bg-muted flex items-center justify-center font-bold text-xs uppercase">
                                                            {item.team.substring(0,2)}
                                                        </div>
                                                        {item.team}
                                                    </td>
                                                    <td className="px-4 py-4 text-center font-medium text-green-600 dark:text-green-400">{item.w}</td>
                                                    <td className="px-4 py-4 text-center font-medium text-red-600 dark:text-red-400">{item.l}</td>
                                                    <td className="px-4 py-4 text-center">
                                                        <Badge variant="secondary" className="font-bold">{item.pts} Pts</Badge>
                                                    </td>
                                                    <td className="px-4 py-4 text-right">
                                                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                                            <ChevronRight className="h-4 w-4" />
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>
        </AppLayout>
    );
}

