import { Head, Link } from '@inertiajs/react';
import {
    Activity,
    Calendar,
    ChevronRight,
    Clock,
    Filter,
    LayoutDashboard,
    MapPin,
    Music2,
    Table as TableIcon,
    Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatEventDateRange, formatEventTimeRange } from '@/lib/event-datetime';
import type {
    BreadcrumbItem,
    CulturalEventResource,
    EventResource,
    SportEventResource,
    SportMatchResource,
    SportTeamResource,
} from '@/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Sports and Cultural', href: '/student/sports' },
];

const FALLBACK_IMAGE =
    'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&q=80&w=800';

interface StudentMatchCard extends SportMatchResource {
    sport_type?: string | null;
    event_title?: string | null;
    organization_name?: string | null;
    display_venue?: string | null;
    home_team?: SportTeamResource | null;
    away_team?: SportTeamResource | null;
}

interface StandingRow {
    rank: number;
    team_id: number;
    team: string;
    department: string | null;
    wins: number;
    losses: number;
    draws: number;
    points: number;
}

interface TournamentCard {
    id: number;
    event_id: number;
    sport_type: string;
    format: string;
    bracket_format: string | null;
    sport_venue: string | null;
    event: {
        id: number | null;
        title: string | null;
        status: string | null;
        organization_name: string | null;
    };
    teams: SportTeamResource[];
    matches: SportMatchResource[];
    standings: StandingRow[];
}

interface SportsProps {
    events: { data: EventResource[] };
    liveMatches: StudentMatchCard[];
    upcomingMatches: StudentMatchCard[];
    recentMatches: StudentMatchCard[];
    tournaments: TournamentCard[];
}

function organizationName(event: EventResource): string {
    return event.organization?.name || 'CSPC Organization';
}

function formatDateTime(iso: string | null | undefined): string {
    if (!iso) {
        return 'TBA';
    }

    return new Date(iso).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function teamName(team: SportTeamResource | null | undefined, fallback = 'TBD'): string {
    return team?.name || fallback;
}

function teamInitial(name: string): string {
    return name.charAt(0).toUpperCase() || '?';
}

function matchStatusBadge(status: string) {
    if (status === 'in_progress') {
        return (
            <Badge variant="destructive" className="h-5 animate-pulse px-2 py-0">
                LIVE
            </Badge>
        );
    }

    if (status === 'completed') {
        return <Badge variant="secondary">Final</Badge>;
    }

    return <Badge variant="outline">Scheduled</Badge>;
}

function MatchCard({ match }: { match: StudentMatchCard }) {
    const home = teamName(match.home_team);
    const away = teamName(match.away_team);

    return (
        <Card className="overflow-hidden border-sidebar-border bg-sidebar shadow-md transition-shadow hover:shadow-lg">
            <CardHeader className="border-b bg-muted/30 px-4 py-3">
                <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
                    <span className="truncate">
                        {[match.event_title, match.sport_type].filter(Boolean).join(' · ') || 'Match'}
                    </span>
                    {matchStatusBadge(match.status)}
                </div>
            </CardHeader>
            <CardContent className="p-6">
                <div className="flex items-center justify-between gap-4">
                    <div className="flex flex-1 flex-col items-center space-y-2">
                        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">
                            {teamInitial(home)}
                        </div>
                        <span className="line-clamp-1 text-center text-sm font-bold">{home}</span>
                    </div>
                    <div className="flex flex-col items-center">
                        <div className="flex items-center gap-3 text-3xl font-black tracking-tighter">
                            <span>{match.home_score ?? '—'}</span>
                            <span className="text-xl text-muted-foreground/30">-</span>
                            <span>{match.away_score ?? '—'}</span>
                        </div>
                        <Badge
                            variant="outline"
                            className="mt-2 border-primary/20 bg-primary/5 font-mono text-[10px]"
                        >
                            {match.status === 'in_progress'
                                ? 'In progress'
                                : formatDateTime(match.scheduled_at)}
                        </Badge>
                    </div>
                    <div className="flex flex-1 flex-col items-center space-y-2">
                        <div className="flex size-12 items-center justify-center rounded-full bg-secondary/20 font-bold text-secondary-foreground">
                            {teamInitial(away)}
                        </div>
                        <span className="line-clamp-1 text-center text-sm font-bold">{away}</span>
                    </div>
                </div>
            </CardContent>
            <CardFooter className="flex justify-between border-t bg-muted/10 px-4 py-2 text-[11px] font-medium text-muted-foreground">
                <span className="flex items-center gap-1">
                    <MapPin className="size-3" /> {match.display_venue ?? 'Venue TBA'}
                </span>
                {match.round ? <span>Round {match.round}</span> : null}
            </CardFooter>
        </Card>
    );
}

function competitionTags(event: EventResource): string[] {
    const sports = (event.sport_events ?? [])
        .map((sport: SportEventResource) => sport.sport_type)
        .filter(Boolean);
    const culturals = (event.cultural_events ?? [])
        .map((cultural: CulturalEventResource) => cultural.cultural_type)
        .filter(Boolean);

    if (sports.length === 0 && event.sport_event?.sport_type) {
        sports.push(event.sport_event.sport_type);
    }

    return [...new Set([...sports, ...culturals])];
}

export default function Sports({
    events,
    liveMatches,
    upcomingMatches,
    recentMatches,
    tournaments,
}: SportsProps) {
    const [filter, setFilter] = useState<string>('all');
    const [bracketTournamentId, setBracketTournamentId] = useState<string>(
        tournaments[0] ? String(tournaments[0].id) : '',
    );
    const [standingsTournamentId, setStandingsTournamentId] = useState<string>(
        tournaments[0] ? String(tournaments[0].id) : '',
    );

    const filterOptions = useMemo(() => {
        const types = new Set<string>();

        events.data.forEach((event) => {
            competitionTags(event).forEach((tag) => types.add(tag));
        });

        return Array.from(types).sort();
    }, [events.data]);

    const filteredEvents = useMemo(() => {
        if (filter === 'all') {
            return events.data;
        }

        return events.data.filter((event) => competitionTags(event).includes(filter));
    }, [events.data, filter]);

    const bracketTournament =
        tournaments.find((tournament) => String(tournament.id) === bracketTournamentId) ??
        tournaments[0] ??
        null;

    const standingsTournament =
        tournaments.find((tournament) => String(tournament.id) === standingsTournamentId) ??
        tournaments[0] ??
        null;

    const bracketRounds = useMemo(() => {
        if (!bracketTournament) {
            return [];
        }

        const grouped = new Map<number, SportMatchResource[]>();

        bracketTournament.matches.forEach((match) => {
            const round = match.round ?? 1;
            const existing = grouped.get(round) ?? [];
            existing.push(match);
            grouped.set(round, existing);
        });

        return Array.from(grouped.entries())
            .sort(([a], [b]) => a - b)
            .map(([round, matches]) => ({ round, matches }));
    }, [bracketTournament]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Sports and Cultural" />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div className="space-y-1">
                        <h2 className="text-3xl font-bold tracking-tight">Sports and Cultural</h2>
                        <p className="font-medium text-muted-foreground">
                            Track live scores, brackets, standings, and cultural competitions.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Filter className="size-4 text-muted-foreground" />
                        <Select value={filter} onValueChange={setFilter}>
                            <SelectTrigger className="w-[200px]">
                                <SelectValue placeholder="Filter type" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All types</SelectItem>
                                {filterOptions.map((option) => (
                                    <SelectItem key={option} value={option}>
                                        {option}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <Tabs defaultValue="overview" className="w-full">
                    <TabsList className="mb-8 grid w-full max-w-md grid-cols-3">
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

                    <TabsContent value="overview" className="animate-in fade-in space-y-8 duration-500">
                        <section className="space-y-4">
                            <div className="flex items-center gap-2">
                                <div className="size-2 animate-pulse rounded-full bg-red-500" />
                                <h3 className="text-lg font-bold tracking-wider uppercase">Live Now</h3>
                            </div>
                            {liveMatches.length > 0 ? (
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    {liveMatches.map((match) => (
                                        <MatchCard key={match.id} match={match} />
                                    ))}
                                </div>
                            ) : (
                                <Card>
                                    <CardContent className="py-10 text-center text-sm text-muted-foreground">
                                        No matches are live right now. Check upcoming fixtures below.
                                    </CardContent>
                                </Card>
                            )}
                        </section>

                        {upcomingMatches.length > 0 && (
                            <section className="space-y-4">
                                <div className="flex items-center gap-2">
                                    <Clock className="size-4 text-muted-foreground" />
                                    <h3 className="text-lg font-bold tracking-wider uppercase">
                                        Upcoming
                                    </h3>
                                </div>
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    {upcomingMatches.slice(0, 4).map((match) => (
                                        <MatchCard key={match.id} match={match} />
                                    ))}
                                </div>
                            </section>
                        )}

                        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                            <Card className="border-sidebar-border shadow-sm lg:col-span-2">
                                <CardHeader>
                                    <CardTitle>Competitions</CardTitle>
                                    <CardDescription>
                                        Published sports and cultural competitions from campus
                                        organizations.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {filteredEvents.length > 0 ? (
                                        filteredEvents.map((event) => {
                                            const tags = competitionTags(event);
                                            const hasCultural = (event.cultural_events?.length ?? 0) > 0;
                                            const hasSports =
                                                (event.sport_events?.length ?? 0) > 0 ||
                                                Boolean(event.sport_event);

                                            return (
                                                <div
                                                    key={event.id}
                                                    className="flex gap-4 rounded-xl border border-sidebar-border/50 p-3 transition-colors hover:bg-muted/50"
                                                >
                                                    <div className="size-20 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
                                                        <img
                                                            src={event.banner_image || FALLBACK_IMAGE}
                                                            alt={event.title}
                                                            className="h-full w-full object-cover"
                                                        />
                                                    </div>
                                                    <div className="min-w-0 flex-1 space-y-2">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            {tags.slice(0, 4).map((tag) => (
                                                                <Badge
                                                                    key={tag}
                                                                    variant="outline"
                                                                    className="text-[10px]"
                                                                >
                                                                    {tag}
                                                                </Badge>
                                                            ))}
                                                            {hasSports && (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="text-[10px]"
                                                                >
                                                                    Sports
                                                                </Badge>
                                                            )}
                                                            {hasCultural && (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="text-[10px]"
                                                                >
                                                                    <Music2 className="mr-1 size-3" />
                                                                    Cultural
                                                                </Badge>
                                                            )}
                                                            <Badge className="text-[10px] capitalize">
                                                                {event.category_label ?? event.category}
                                                            </Badge>
                                                        </div>
                                                        <h4 className="line-clamp-1 font-bold">
                                                            {event.title}
                                                        </h4>
                                                        <p className="line-clamp-1 text-xs text-muted-foreground">
                                                            {organizationName(event)}
                                                        </p>
                                                        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                                                            <span className="flex items-center gap-1">
                                                                <Calendar className="size-3" />
                                                                {formatEventDateRange(event.start_datetime, event.end_datetime)}
                                                            </span>
                                                            <span className="flex items-center gap-1">
                                                                <MapPin className="size-3" />
                                                                {event.venue ?? 'Venue TBA'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="shrink-0 self-center"
                                                        asChild
                                                    >
                                                        <Link href="/student/events">
                                                            View <ChevronRight className="ml-1 size-4" />
                                                        </Link>
                                                    </Button>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="flex flex-col items-center justify-center py-12 text-center">
                                            <Trophy className="mb-3 h-10 w-10 text-muted-foreground/40" />
                                            <p className="font-semibold">No competitions yet</p>
                                            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                                Sports and cultural competitions will appear here once
                                                organizations publish them.
                                            </p>
                                            <Button variant="outline" size="sm" className="mt-4" asChild>
                                                <Link href="/student/events">Browse Events</Link>
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <Card className="border-sidebar-border border-primary/10 bg-primary/5 shadow-sm">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2 text-lg">
                                        <Trophy className="h-5 w-5 text-primary" /> Recent Results
                                    </CardTitle>
                                    <CardDescription>Latest completed matches</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {recentMatches.length > 0 ? (
                                        recentMatches.slice(0, 6).map((match) => (
                                            <div
                                                key={match.id}
                                                className="space-y-1 border-b border-border/50 pb-3 last:border-0 last:pb-0"
                                            >
                                                <p className="text-[11px] font-medium text-muted-foreground">
                                                    {[match.sport_type, match.event_title]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </p>
                                                <div className="flex items-center justify-between gap-2 text-sm font-bold">
                                                    <span className="truncate">
                                                        {teamName(match.home_team)}
                                                    </span>
                                                    <span className="shrink-0 font-mono">
                                                        {match.home_score ?? 0}-{match.away_score ?? 0}
                                                    </span>
                                                    <span className="truncate text-right">
                                                        {teamName(match.away_team)}
                                                    </span>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-sm text-muted-foreground">
                                            Completed match results will show up here.
                                        </p>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    <TabsContent value="brackets" className="animate-in slide-in-from-left duration-500">
                        <Card className="min-h-[500px] border-sidebar-border shadow-md">
                            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="space-y-1">
                                    <CardTitle>Tournament brackets</CardTitle>
                                    <CardDescription>
                                        Fixtures grouped by round for each sport tournament.
                                    </CardDescription>
                                </div>
                                {tournaments.length > 0 && (
                                    <Select
                                        value={
                                            bracketTournament
                                                ? String(bracketTournament.id)
                                                : undefined
                                        }
                                        onValueChange={setBracketTournamentId}
                                    >
                                        <SelectTrigger className="w-full sm:w-[280px]">
                                            <SelectValue placeholder="Select tournament" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {tournaments.map((tournament) => (
                                                <SelectItem
                                                    key={tournament.id}
                                                    value={String(tournament.id)}
                                                >
                                                    {tournament.sport_type}
                                                    {tournament.event.title
                                                        ? ` · ${tournament.event.title}`
                                                        : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                            </CardHeader>
                            <CardContent className="space-y-6">
                                {!bracketTournament || bracketRounds.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-16 text-center">
                                        <Activity className="mb-3 size-10 text-muted-foreground/40" />
                                        <p className="font-semibold">No bracket fixtures yet</p>
                                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                            When organizations generate tournament matches, they will
                                            appear here by round.
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge className="border-primary/20 bg-primary/10 text-primary capitalize">
                                                {(bracketTournament.bracket_format ?? 'fixtures').replaceAll(
                                                    '_',
                                                    ' ',
                                                )}
                                            </Badge>
                                            <h3 className="text-xl font-bold tracking-tight">
                                                {bracketTournament.sport_type}
                                                {bracketTournament.event.title
                                                    ? ` — ${bracketTournament.event.title}`
                                                    : ''}
                                            </h3>
                                        </div>
                                        {bracketRounds.map(({ round, matches }) => (
                                            <div key={round} className="space-y-3">
                                                <h4 className="text-sm font-bold tracking-wide text-muted-foreground uppercase">
                                                    Round {round}
                                                </h4>
                                                <div className="grid gap-3 md:grid-cols-2">
                                                    {matches.map((match) => (
                                                        <div
                                                            key={match.id}
                                                            className="rounded-xl border bg-card p-4 shadow-sm"
                                                        >
                                                            <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
                                                                {matchStatusBadge(match.status)}
                                                                <span>
                                                                    {formatDateTime(match.scheduled_at)}
                                                                </span>
                                                            </div>
                                                            <div className="space-y-2">
                                                                <div className="flex items-center justify-between font-semibold">
                                                                    <span className="truncate">
                                                                        {teamName(match.home_team)}
                                                                    </span>
                                                                    <span className="font-mono">
                                                                        {match.home_score ?? '—'}
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center justify-between font-semibold text-muted-foreground">
                                                                    <span className="truncate">
                                                                        {teamName(match.away_team)}
                                                                    </span>
                                                                    <span className="font-mono">
                                                                        {match.away_score ?? '—'}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            {match.venue && (
                                                                <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                                                                    <MapPin className="size-3" />{' '}
                                                                    {match.venue}
                                                                </p>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent
                        value="standings"
                        className="animate-in slide-in-from-right duration-500"
                    >
                        <Card className="border-sidebar-border shadow-sm">
                            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="space-y-1">
                                    <CardTitle>Team Standings</CardTitle>
                                    <CardDescription>
                                        Wins, losses, and points from completed matches.
                                    </CardDescription>
                                </div>
                                {tournaments.length > 0 && (
                                    <Select
                                        value={
                                            standingsTournament
                                                ? String(standingsTournament.id)
                                                : undefined
                                        }
                                        onValueChange={setStandingsTournamentId}
                                    >
                                        <SelectTrigger className="w-full sm:w-[280px]">
                                            <SelectValue placeholder="Select tournament" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {tournaments.map((tournament) => (
                                                <SelectItem
                                                    key={tournament.id}
                                                    value={String(tournament.id)}
                                                >
                                                    {tournament.sport_type}
                                                    {tournament.event.title
                                                        ? ` · ${tournament.event.title}`
                                                        : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                            </CardHeader>
                            <CardContent>
                                {!standingsTournament || standingsTournament.standings.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-16 text-center">
                                        <TableIcon className="mb-3 size-10 text-muted-foreground/40" />
                                        <p className="font-semibold">No standings yet</p>
                                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                            Standings appear after teams play completed matches in a
                                            tournament.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="overflow-hidden rounded-xl border border-sidebar-border">
                                        <table className="w-full text-sm">
                                            <thead className="border-b bg-muted/50">
                                                <tr className="text-xs font-black tracking-tighter text-muted-foreground uppercase">
                                                    <th className="px-4 py-3 text-left">Rank</th>
                                                    <th className="px-4 py-3 text-left">Team</th>
                                                    <th className="px-4 py-3 text-center">W</th>
                                                    <th className="px-4 py-3 text-center">L</th>
                                                    <th className="px-4 py-3 text-center">D</th>
                                                    <th className="px-4 py-3 text-center">Points</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y">
                                                {standingsTournament.standings.map((item) => (
                                                    <tr
                                                        key={item.team_id}
                                                        className="transition-colors hover:bg-primary/5"
                                                    >
                                                        <td className="px-4 py-4 text-lg font-black text-muted-foreground/30">
                                                            {item.rank}
                                                        </td>
                                                        <td className="px-4 py-4">
                                                            <div className="flex items-center gap-3 font-bold">
                                                                <div className="flex size-8 items-center justify-center rounded bg-muted text-xs font-bold uppercase">
                                                                    {item.team.substring(0, 2)}
                                                                </div>
                                                                <div>
                                                                    <div>{item.team}</div>
                                                                    {item.department && (
                                                                        <div className="text-xs font-normal text-muted-foreground">
                                                                            {item.department}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-4 text-center font-medium text-green-600 dark:text-green-400">
                                                            {item.wins}
                                                        </td>
                                                        <td className="px-4 py-4 text-center font-medium text-red-600 dark:text-red-400">
                                                            {item.losses}
                                                        </td>
                                                        <td className="px-4 py-4 text-center font-medium">
                                                            {item.draws}
                                                        </td>
                                                        <td className="px-4 py-4 text-center">
                                                            <Badge variant="secondary" className="font-bold">
                                                                {item.points} Pts
                                                            </Badge>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>
        </AppLayout>
    );
}
