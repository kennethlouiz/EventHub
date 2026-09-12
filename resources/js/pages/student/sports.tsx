import { Head, Link, usePoll } from '@inertiajs/react';
import {
    Activity,
    Calendar,
    ChevronRight,
    Clock,
    Filter,
    Flame,
    Gamepad2,
    LayoutDashboard,
    List,
    MapPin,
    Music2,
    Radio,
    Sparkles,
    Swords,
    Table as TableIcon,
    Trophy,
    Users,
    Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { DepartmentStandingsCard } from '@/components/tournament/department-standings-card';
import { EliminationBracket } from '@/components/tournament/elimination-bracket';
import { FixtureSchedule } from '@/components/tournament/fixture-schedule';
import { TournamentMatchCard } from '@/components/tournament/match-card';
import type { TournamentDisplayMatch } from '@/components/tournament/match-card';
import { OfficialRulesModal } from '@/components/tournament/official-rules-modal';
import { ProtestDialog } from '@/components/tournament/protest-dialog';
import { StandingsTable } from '@/components/tournament/standings-table';
import type { OverallDepartmentStandings } from '@/types/models';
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
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppLayout from '@/layouts/app-layout';
import { formatEventDateRange } from '@/lib/event-datetime';
import { isEventCompleted } from '@/lib/event-registration';
import type {
    BreadcrumbItem,
    CulturalEventResource,
    EventResource,
    SportEventResource,
    SportMatchResource,
    SportStandingRow,
    SportTeamResource,
} from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Sports and Cultural', href: '/student/sports' },
];

const FALLBACK_IMAGE =
    'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&q=80&w=800';

interface TournamentCard {
    id: number;
    event_id: number;
    sport_type: string;
    format: string;
    bracket_format: string | null;
    playoff_format: string;
    playoff_qualifiers: number | null;
    win_points: number;
    draw_points: number;
    loss_points: number;
    qualification_finalized_at: string | null;
    champion_team_id: number | null;
    champion: SportTeamResource | null;
    sport_venue: string | null;
    match_duration_minutes: number;
    minimum_rest_minutes: number;
    event: {
        id: number | null;
        title: string | null;
        status: string | null;
        organization_name: string | null;
    };
    teams: SportTeamResource[];
    matches: SportMatchResource[];
    standings: SportStandingRow[];
}

interface SportsProps {
    events: { data: EventResource[] };
    liveMatches: TournamentDisplayMatch[];
    upcomingMatches: TournamentDisplayMatch[];
    recentMatches: TournamentDisplayMatch[];
    tournaments: TournamentCard[];
    overallDepartmentStandings?: OverallDepartmentStandings;
    overallStandingsByEvent?: Record<number, OverallDepartmentStandings>;
}

function organizationName(event: EventResource): string {
    return event.organization?.name || 'CSPC Organization';
}

function teamName(
    team: SportTeamResource | null | undefined,
    fallback = 'TBD',
): string {
    return team?.name || fallback;
}

function resultScore(
    match: TournamentDisplayMatch,
    side: 'home' | 'away',
): number | string {
    const participantId =
        side === 'home' ? match.home_team_id : match.away_team_id;

    if (match.result_type === 'forfeit' || match.result_type === 'bye') {
        return match.winner_team_id === participantId ? 'W' : '—';
    }

    return side === 'home' ? (match.home_score ?? 0) : (match.away_score ?? 0);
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
    overallDepartmentStandings,
}: SportsProps) {
    usePoll(3000, {
        only: ['liveMatches', 'upcomingMatches', 'recentMatches', 'tournaments'],
    });

    const [filter, setFilter] = useState<string>('all');
    const [matchTournamentId, setMatchTournamentId] = useState('all');
    const [matchStatus, setMatchStatus] = useState('all');

    const filterOptions = useMemo(() => {
        const types = new Set<string>();

        events.data.forEach((event) => {
            competitionTags(event).forEach((tag) => types.add(tag));
        });
        tournaments.forEach((tournament) => {
            if (tournament.sport_type) {
                types.add(tournament.sport_type);
            }
        });
        [...liveMatches, ...upcomingMatches, ...recentMatches].forEach((match) => {
            if (match.sport_type) {
                types.add(match.sport_type);
            }
        });

        return Array.from(types).sort();
    }, [events.data, tournaments, liveMatches, upcomingMatches, recentMatches]);

    const filteredEvents = useMemo(() => {
        if (filter === 'all') {
            return events.data;
        }

        return events.data.filter((event) =>
            competitionTags(event).includes(filter),
        );
    }, [events.data, filter]);

    const filteredLiveMatches = useMemo(() => {
        if (filter === 'all') {
            return liveMatches;
        }

        return liveMatches.filter(
            (match) =>
                match.sport_type === filter ||
                match.event_title?.toLowerCase().includes(filter.toLowerCase()),
        );
    }, [liveMatches, filter]);

    const filteredUpcomingMatches = useMemo(() => {
        if (filter === 'all') {
            return upcomingMatches;
        }

        return upcomingMatches.filter(
            (match) =>
                match.sport_type === filter ||
                match.event_title?.toLowerCase().includes(filter.toLowerCase()),
        );
    }, [upcomingMatches, filter]);

    const filteredRecentMatches = useMemo(() => {
        if (filter === 'all') {
            return recentMatches;
        }

        return recentMatches.filter(
            (match) =>
                match.sport_type === filter ||
                match.event_title?.toLowerCase().includes(filter.toLowerCase()),
        );
    }, [recentMatches, filter]);

    const filteredTournaments = useMemo(() => {
        if (filter === 'all') {
            return tournaments;
        }

        return tournaments.filter(
            (tournament) =>
                tournament.sport_type === filter ||
                tournament.event.title?.toLowerCase().includes(filter.toLowerCase()),
        );
    }, [tournaments, filter]);

    const eliminationTournaments = useMemo(
        () =>
            filteredTournaments.filter(
                (tournament) =>
                    tournament.bracket_format === 'single_elimination' ||
                    tournament.bracket_format === 'double_elimination' ||
                    (tournament.bracket_format === 'round_robin' &&
                        tournament.playoff_format !== 'none'),
            ),
        [filteredTournaments],
    );

    const roundRobinTournaments = useMemo(
        () =>
            filteredTournaments.filter(
                (tournament) => tournament.bracket_format === 'round_robin',
            ),
        [filteredTournaments],
    );

    const [bracketTournamentId, setBracketTournamentId] = useState<string>('');
    const [standingsTournamentId, setStandingsTournamentId] = useState<string>('');

    const allTournamentMatches = useMemo(
        () =>
            filteredTournaments.flatMap((tournament) =>
                tournament.matches.map((match): TournamentDisplayMatch => {
                    const homeTeam =
                        match.home_team ??
                        tournament.teams.find(
                            (team) => team.id === match.home_team_id,
                        ) ??
                        null;
                    const awayTeam =
                        match.away_team ??
                        tournament.teams.find(
                            (team) => team.id === match.away_team_id,
                        ) ??
                        null;

                    return {
                        ...match,
                        home_team: homeTeam,
                        away_team: awayTeam,
                        tournament_id: tournament.id,
                        sport_type: tournament.sport_type,
                        event_title: tournament.event.title,
                        organization_name: tournament.event.organization_name,
                        display_venue: match.venue ?? tournament.sport_venue,
                    };
                }),
            ),
        [filteredTournaments],
    );

    const filteredMatches = useMemo(
        () =>
            allTournamentMatches.filter((match) => {
                const tournamentMatches =
                    matchTournamentId === 'all' ||
                    String(match.tournament_id) === matchTournamentId;
                const statusMatches =
                    matchStatus === 'all' || match.status === matchStatus;

                return tournamentMatches && statusMatches;
            }),
        [allTournamentMatches, matchTournamentId, matchStatus],
    );

    const matchGroups = useMemo(
        () =>
            filteredTournaments
                .map((tournament) => {
                    const tournamentMatches = filteredMatches.filter(
                        (match) => match.tournament_id === tournament.id,
                    );
                    const sections = new Map<string, TournamentDisplayMatch[]>();

                    tournamentMatches.forEach((match) => {
                        const phase =
                            match.phase === 'main'
                                ? `Round ${match.round}`
                                : `${match.phase.replaceAll('_', ' ')} · Round ${match.round}`;
                        sections.set(phase, [...(sections.get(phase) ?? []), match]);
                    });

                    return {
                        tournament,
                        sections: Array.from(sections.entries()),
                    };
                })
                .filter((group) => group.sections.length > 0),
        [filteredTournaments, filteredMatches],
    );

    const bracketTournament = useMemo(
        () =>
            eliminationTournaments.find(
                (tournament) => String(tournament.id) === bracketTournamentId,
            ) ??
            eliminationTournaments[0] ??
            null,
        [eliminationTournaments, bracketTournamentId],
    );

    const standingsTournament = useMemo(
        () =>
            roundRobinTournaments.find(
                (tournament) => String(tournament.id) === standingsTournamentId,
            ) ??
            roundRobinTournaments[0] ??
            null,
        [roundRobinTournaments, standingsTournamentId],
    );


    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Sports and Cultural" />

            <div className="mx-auto w-full max-w-7xl space-y-4 p-3 md:p-6">
                {/* Compact Top Navigation & Control Bar */}
                <div className="flex flex-col gap-3 rounded-2xl bg-card border border-border p-3 md:p-4 shadow-sm md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-xl bg-primary/10 text-primary">
                            <Trophy className="h-5 w-5" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold tracking-tight leading-none">
                                Sports &amp; Cultural
                            </h2>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Live scores, brackets &amp; standings
                            </p>
                        </div>
                        {liveMatches.length > 0 && (
                            <Badge className="bg-red-500 text-white animate-pulse text-[10px] uppercase font-bold tracking-wider gap-1 border-none ml-2">
                                <Radio className="h-3 w-3 animate-spin" /> {liveMatches.length} Live
                            </Badge>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        {/* Filter Dropdown */}
                        <div className="flex items-center gap-2">
                            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
                            <Select value={filter} onValueChange={setFilter}>
                                <SelectTrigger className="h-9 w-[180px] rounded-xl text-xs bg-background">
                                    <SelectValue placeholder="All Competition Types" />
                                </SelectTrigger>
                                <SelectContent className="rounded-xl">
                                    <SelectItem value="all">🏆 All Competitions</SelectItem>
                                    {filterOptions.map((option) => (
                                        <SelectItem key={option} value={option}>
                                            {option}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </div>

                <Tabs defaultValue="overview" className="w-full space-y-4">
                    {/* Dark Pill Top Tabs Bar matching visual design */}
                    <div className="overflow-x-auto pb-1">
                        <TabsList className="inline-flex h-11 items-center justify-start rounded-xl bg-muted/80 p-1 border border-border/60 text-muted-foreground w-full sm:w-auto">
                            <TabsTrigger
                                value="overview"
                                className="inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                            >
                                <LayoutDashboard className="h-3.5 w-3.5" /> Overview
                            </TabsTrigger>
                            <TabsTrigger
                                value="matches"
                                className="inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                            >
                                <List className="h-3.5 w-3.5" /> Schedule &amp; Matches
                            </TabsTrigger>
                            <TabsTrigger
                                value="brackets"
                                className="inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                            >
                                <Activity className="h-3.5 w-3.5" /> Bracket
                            </TabsTrigger>
                            <TabsTrigger
                                value="standings"
                                className="inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                            >
                                <TableIcon className="h-3.5 w-3.5" /> Standings
                            </TabsTrigger>
                        </TabsList>
                    </div>

                    <TabsContent
                        value="overview"
                        className="animate-in space-y-8 duration-500 fade-in"
                    >
                        <section className="space-y-4">
                            <div className="flex items-center gap-2">
                                <div className="size-2 animate-pulse rounded-full bg-red-500" />
                                <h3 className="text-lg font-bold tracking-wider uppercase">
                                    Live Now
                                </h3>
                            </div>
                            {filteredLiveMatches.length > 0 ? (
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    {filteredLiveMatches.map((match) => (
                                        <TournamentMatchCard
                                            key={match.id}
                                            match={match}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <Card>
                                    <CardContent className="py-10 text-center text-sm text-muted-foreground">
                                        No matches are live right now. Check
                                        upcoming fixtures below.
                                    </CardContent>
                                </Card>
                            )}
                        </section>

                        {filteredUpcomingMatches.length > 0 && (
                            <section className="space-y-4">
                                <div className="flex items-center gap-2">
                                    <Clock className="size-4 text-muted-foreground" />
                                    <h3 className="text-lg font-bold tracking-wider uppercase">
                                        Upcoming
                                    </h3>
                                </div>
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    {filteredUpcomingMatches
                                        .slice(0, 4)
                                        .map((match) => (
                                            <TournamentMatchCard
                                                key={match.id}
                                                match={match}
                                            />
                                        ))}
                                </div>
                            </section>
                        )}

                        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                            <Card className="border-border shadow-sm lg:col-span-2">
                                <CardHeader>
                                    <CardTitle>Competitions</CardTitle>
                                    <CardDescription>
                                        Published sports and cultural
                                        competitions from campus organizations.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {filteredEvents.length > 0 ? (
                                        filteredEvents.map((event) => {
                                            const tags = competitionTags(event);
                                            const hasCultural =
                                                (event.cultural_events
                                                    ?.length ?? 0) > 0;
                                            const hasSports =
                                                (event.sport_events?.length ??
                                                    0) > 0 ||
                                                Boolean(event.sport_event);

                                            return (
                                                <div
                                                    key={event.id}
                                                    className="flex gap-4 rounded-xl border border-border/50 p-3 transition-colors hover:bg-muted/50"
                                                >
                                                    <div className="size-20 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
                                                        <img
                                                            src={
                                                                event.banner_image ||
                                                                FALLBACK_IMAGE
                                                            }
                                                            alt={event.title}
                                                            className="h-full w-full object-cover"
                                                        />
                                                    </div>
                                                    <div className="min-w-0 flex-1 space-y-2">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            {tags
                                                                .slice(0, 4)
                                                                .map((tag) => (
                                                                    <Badge
                                                                        key={
                                                                            tag
                                                                        }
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
                                                                {event.category_label ??
                                                                    event.category}
                                                            </Badge>
                                                            {isEventCompleted(
                                                                event,
                                                            ) && (
                                                                <Badge className="border-none bg-slate-600 text-[10px] text-white">
                                                                    Completed
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <h4 className="line-clamp-1 font-bold">
                                                            {event.title}
                                                        </h4>
                                                        <p className="line-clamp-1 text-xs text-muted-foreground">
                                                            {organizationName(
                                                                event,
                                                            )}
                                                        </p>
                                                        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                                                            <span className="flex items-center gap-1">
                                                                <Calendar className="size-3" />
                                                                {formatEventDateRange(
                                                                    event.start_datetime,
                                                                    event.end_datetime,
                                                                )}
                                                            </span>
                                                            <span className="flex items-center gap-1">
                                                                <MapPin className="size-3" />
                                                                {event.venue ??
                                                                    'Venue TBA'}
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
                                                            View{' '}
                                                            <ChevronRight className="ml-1 size-4" />
                                                        </Link>
                                                    </Button>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="flex flex-col items-center justify-center py-12 text-center">
                                            <Trophy className="mb-3 h-10 w-10 text-muted-foreground/40" />
                                            <p className="font-semibold">
                                                No competitions yet
                                            </p>
                                            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                                Sports and cultural competitions
                                                will appear here once
                                                organizations publish them.
                                            </p>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="mt-4"
                                                asChild
                                            >
                                                <Link href="/student/events">
                                                    Browse Events
                                                </Link>
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <Card className="border-border border-primary/10 bg-primary/5 shadow-sm">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2 text-lg">
                                        <Trophy className="h-5 w-5 text-primary" />{' '}
                                        Recent Results
                                    </CardTitle>
                                    <CardDescription>
                                        Latest completed matches
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {filteredRecentMatches.length > 0 ? (
                                        filteredRecentMatches
                                            .slice(0, 6)
                                            .map((match) => (
                                                <div
                                                    key={match.id}
                                                    className="space-y-1 border-b border-border/50 pb-3 last:border-0 last:pb-0"
                                                >
                                                    <p className="text-[11px] font-medium text-muted-foreground">
                                                        {[
                                                            match.sport_type,
                                                            match.event_title,
                                                        ]
                                                            .filter(Boolean)
                                                            .join(' · ')}
                                                    </p>
                                                    <div className="flex items-center justify-between gap-2 text-sm font-bold">
                                                        <span className="truncate">
                                                            {teamName(
                                                                match.home_team,
                                                            )}
                                                        </span>
                                                        <span className="shrink-0 font-mono">
                                                            {resultScore(
                                                                match,
                                                                'home',
                                                            )}
                                                            -
                                                            {resultScore(
                                                                match,
                                                                'away',
                                                            )}
                                                        </span>
                                                        <span className="truncate text-right">
                                                            {teamName(
                                                                match.away_team,
                                                            )}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))
                                    ) : (
                                        <p className="text-sm text-muted-foreground">
                                            Completed match results will show up
                                            here.
                                        </p>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    <TabsContent
                        value="matches"
                        className="animate-in space-y-6 duration-500 fade-in"
                    >
                        <Card>
                            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <CardTitle>All Matches</CardTitle>
                                    <CardDescription>
                                        Every scheduled, live, and completed
                                        matchup across tournaments.
                                    </CardDescription>
                                </div>
                                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                                    <Select
                                        value={matchTournamentId}
                                        onValueChange={setMatchTournamentId}
                                    >
                                        <SelectTrigger className="w-full sm:w-64">
                                            <SelectValue placeholder="All tournaments" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                All tournaments
                                            </SelectItem>
                                            {filteredTournaments.map((tournament) => (
                                                <SelectItem
                                                    key={tournament.id}
                                                    value={String(
                                                        tournament.id,
                                                    )}
                                                >
                                                    {tournament.sport_type}
                                                    {tournament.event.title
                                                        ? ` · ${tournament.event.title}`
                                                        : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Select
                                        value={matchStatus}
                                        onValueChange={setMatchStatus}
                                    >
                                        <SelectTrigger className="w-full sm:w-40">
                                            <SelectValue placeholder="All statuses" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                All statuses
                                            </SelectItem>
                                            <SelectItem value="scheduled">
                                                Scheduled
                                            </SelectItem>
                                            <SelectItem value="in_progress">
                                                Live
                                            </SelectItem>
                                            <SelectItem value="completed">
                                                Completed
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </CardHeader>
                        </Card>

                        {matchGroups.length === 0 ? (
                            <Card>
                                <CardContent className="py-16 text-center">
                                    <List className="mx-auto mb-3 size-10 text-muted-foreground/40" />
                                    <p className="font-semibold">
                                        No matching fixtures
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        Try another tournament or status filter.
                                    </p>
                                </CardContent>
                            </Card>
                        ) : (
                            matchGroups.map(({ tournament, sections }) => (
                                <section
                                    key={tournament.id}
                                    className="space-y-4 rounded-xl border border-border/70 bg-card/40 p-4 shadow-xs"
                                >
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border/60 pb-3">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <Badge
                                                    variant="outline"
                                                    className="text-xs font-bold uppercase tracking-wider text-primary border-primary/30 bg-primary/10"
                                                >
                                                    {tournament.event.title ?? 'Competition'}
                                                </Badge>
                                                <h3 className="text-xl font-bold tracking-tight text-foreground">
                                                    {tournament.sport_type}
                                                </h3>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                {tournament.event.organization_name
                                                    ? `Organized by ${tournament.event.organization_name}`
                                                    : ''}
                                                {tournament.sport_venue
                                                    ? ` · Venue: ${tournament.sport_venue}`
                                                    : ''}
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-center">
                                            <Badge
                                                variant="secondary"
                                                className="capitalize text-xs font-semibold"
                                            >
                                                {(
                                                    tournament.bracket_format ??
                                                    tournament.format
                                                ).replaceAll('_', ' ')}
                                            </Badge>
                                            <OfficialRulesModal sportType={tournament.sport_type} />
                                            <ProtestDialog
                                                eventId={tournament.event_id}
                                                sportEventId={tournament.id}
                                                gameName={tournament.sport_type}
                                                triggerText="Protest"
                                            />
                                        </div>
                                    </div>
                                    <FixtureSchedule
                                        eventId={tournament.event_id}
                                        sportEventId={tournament.id}
                                        participantLabel={
                                            tournament.format === 'individual'
                                                ? 'Individual'
                                                : 'Team'
                                        }
                                        participants={tournament.teams}
                                        matches={sections.flatMap(
                                            ([, sectionMatches]) =>
                                                sectionMatches,
                                        )}
                                        defaultVenue={tournament.sport_venue}
                                        matchDurationMinutes={
                                            tournament.match_duration_minutes
                                        }
                                        minimumRestMinutes={
                                            tournament.minimum_rest_minutes
                                        }
                                        readOnly
                                    />
                                </section>
                            ))
                        )}
                    </TabsContent>

                    <TabsContent
                        value="brackets"
                        className="animate-in duration-500 slide-in-from-left"
                    >
                        <Card className="min-h-[500px] border-border shadow-md">
                            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="space-y-1">
                                    <CardTitle>Tournament brackets</CardTitle>
                                    <CardDescription>
                                        Follow each elimination matchup from the
                                        opening round to the final.
                                    </CardDescription>
                                </div>
                                {eliminationTournaments.length > 0 && (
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
                                            {eliminationTournaments.map(
                                                (tournament) => (
                                                    <SelectItem
                                                        key={tournament.id}
                                                        value={String(
                                                            tournament.id,
                                                        )}
                                                    >
                                                        {tournament.sport_type}
                                                        {tournament.event.title
                                                            ? ` · ${tournament.event.title}`
                                                            : ''}
                                                    </SelectItem>
                                                ),
                                            )}
                                        </SelectContent>
                                    </Select>
                                )}
                            </CardHeader>
                            <CardContent className="space-y-6">
                                {!bracketTournament ? (
                                    <div className="flex flex-col items-center justify-center py-16 text-center">
                                        <Activity className="mb-3 size-10 text-muted-foreground/40" />
                                        <p className="font-semibold">
                                            No bracket fixtures yet
                                        </p>
                                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                            Single-elimination tournaments will
                                            appear here after they are created.
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge className="border-primary/20 bg-primary/10 text-primary capitalize">
                                                {(
                                                    bracketTournament.bracket_format ??
                                                    'fixtures'
                                                ).replaceAll('_', ' ')}
                                            </Badge>
                                            <h3 className="text-xl font-bold tracking-tight">
                                                {bracketTournament.sport_type}
                                                {bracketTournament.event.title
                                                    ? ` — ${bracketTournament.event.title}`
                                                    : ''}
                                            </h3>
                                            <p className="text-sm text-muted-foreground">
                                                Scoring:{' '}
                                                {bracketTournament.win_points}{' '}
                                                win ·{' '}
                                                {bracketTournament.draw_points}{' '}
                                                draw ·{' '}
                                                {bracketTournament.loss_points}{' '}
                                                loss
                                            </p>
                                            <div className="flex items-center gap-2 ml-auto">
                                                <OfficialRulesModal sportType={bracketTournament.sport_type} />
                                                <ProtestDialog
                                                    eventId={bracketTournament.event_id}
                                                    sportEventId={bracketTournament.id}
                                                    gameName={bracketTournament.sport_type}
                                                    triggerText="File Protest"
                                                />
                                            </div>
                                        </div>
                                        <EliminationBracket
                                            matches={bracketTournament.matches}
                                            champion={
                                                bracketTournament.champion
                                            }
                                        />
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent
                        value="standings"
                        className="animate-in space-y-6 duration-500 slide-in-from-right"
                    >
                        {overallDepartmentStandings &&
                            overallDepartmentStandings.departments?.length >
                                1 && (
                                <DepartmentStandingsCard
                                    standings={overallDepartmentStandings}
                                />
                            )}

                        <Card className="border-border shadow-sm">
                            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="space-y-1">
                                    <CardTitle>Team Standings</CardTitle>
                                    <CardDescription>
                                        Wins, losses, and points from completed
                                        matches.
                                        {standingsTournament && (
                                            <>
                                                {' '}
                                                Scoring:{' '}
                                                {standingsTournament.win_points}{' '}
                                                win,{' '}
                                                {
                                                    standingsTournament.draw_points
                                                }{' '}
                                                draw,{' '}
                                                {
                                                    standingsTournament.loss_points
                                                }{' '}
                                                loss.
                                            </>
                                        )}
                                    </CardDescription>
                                </div>
                                {roundRobinTournaments.length > 0 && (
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
                                            {roundRobinTournaments.map(
                                                (tournament) => (
                                                    <SelectItem
                                                        key={tournament.id}
                                                        value={String(
                                                            tournament.id,
                                                        )}
                                                    >
                                                        {tournament.sport_type}
                                                        {tournament.event.title
                                                            ? ` · ${tournament.event.title}`
                                                            : ''}
                                                    </SelectItem>
                                                ),
                                            )}
                                        </SelectContent>
                                    </Select>
                                )}
                            </CardHeader>
                            <CardContent>
                                {!standingsTournament ? (
                                    <div className="flex flex-col items-center justify-center py-16 text-center">
                                        <TableIcon className="mb-3 size-10 text-muted-foreground/40" />
                                        <p className="font-semibold">
                                            No standings yet
                                        </p>
                                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                            Standings appear after teams play
                                            completed matches in a tournament.
                                        </p>
                                    </div>
                                ) : (
                                    <StandingsTable
                                        standings={
                                            standingsTournament.standings
                                        }
                                        participantLabel={
                                            standingsTournament.format ===
                                            'individual'
                                                ? 'Individual'
                                                : 'Team'
                                        }
                                        qualificationFinalized={Boolean(
                                            standingsTournament.qualification_finalized_at,
                                        )}
                                        readOnly
                                    />
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>
        </AppLayout>
    );
}
