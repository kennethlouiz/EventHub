import { Head, Link } from '@inertiajs/react';
import {
    Activity,
    Calendar,
    ChevronRight,
    Clock,
    Filter,
    LayoutDashboard,
    List,
    MapPin,
    Music2,
    Table as TableIcon,
    Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { EliminationBracket } from '@/components/tournament/elimination-bracket';
import { FixtureSchedule } from '@/components/tournament/fixture-schedule';
import { TournamentMatchCard } from '@/components/tournament/match-card';
import type { TournamentDisplayMatch } from '@/components/tournament/match-card';
import { StandingsTable } from '@/components/tournament/standings-table';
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
}: SportsProps) {
    const eliminationTournaments = tournaments.filter(
        (tournament) =>
            tournament.bracket_format === 'single_elimination' ||
            (tournament.bracket_format === 'round_robin' &&
                tournament.playoff_format !== 'none'),
    );
    const roundRobinTournaments = tournaments.filter(
        (tournament) => tournament.bracket_format === 'round_robin',
    );
    const [filter, setFilter] = useState<string>('all');
    const [matchTournamentId, setMatchTournamentId] = useState('all');
    const [matchStatus, setMatchStatus] = useState('all');
    const [bracketTournamentId, setBracketTournamentId] = useState<string>(
        eliminationTournaments[0] ? String(eliminationTournaments[0].id) : '',
    );
    const [standingsTournamentId, setStandingsTournamentId] = useState<string>(
        roundRobinTournaments[0] ? String(roundRobinTournaments[0].id) : '',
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

        return events.data.filter((event) =>
            competitionTags(event).includes(filter),
        );
    }, [events.data, filter]);
    const allTournamentMatches = useMemo(
        () =>
            tournaments.flatMap((tournament) =>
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
        [tournaments],
    );
    const filteredMatches = allTournamentMatches.filter((match) => {
        const tournamentMatches =
            matchTournamentId === 'all' ||
            String(match.tournament_id) === matchTournamentId;
        const statusMatches =
            matchStatus === 'all' || match.status === matchStatus;

        return tournamentMatches && statusMatches;
    });
    const matchGroups = tournaments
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
        .filter((group) => group.sections.length > 0);

    const bracketTournament =
        eliminationTournaments.find(
            (tournament) => String(tournament.id) === bracketTournamentId,
        ) ??
        eliminationTournaments[0] ??
        null;

    const standingsTournament =
        roundRobinTournaments.find(
            (tournament) => String(tournament.id) === standingsTournamentId,
        ) ??
        roundRobinTournaments[0] ??
        null;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Sports and Cultural" />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div className="space-y-1">
                        <h2 className="text-3xl font-bold tracking-tight">
                            Sports and Cultural
                        </h2>
                        <p className="font-medium text-muted-foreground">
                            Track live scores, brackets, standings, and cultural
                            competitions.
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
                    <TabsList className="mb-8 grid h-auto w-full max-w-2xl grid-cols-2 sm:grid-cols-4">
                        <TabsTrigger
                            value="overview"
                            className="flex items-center gap-2"
                        >
                            <LayoutDashboard className="h-4 w-4" /> Overview
                        </TabsTrigger>
                        <TabsTrigger
                            value="matches"
                            className="flex items-center gap-2"
                        >
                            <List className="h-4 w-4" /> Matches
                        </TabsTrigger>
                        <TabsTrigger
                            value="brackets"
                            className="flex items-center gap-2"
                        >
                            <Activity className="h-4 w-4" /> Brackets
                        </TabsTrigger>
                        <TabsTrigger
                            value="standings"
                            className="flex items-center gap-2"
                        >
                            <TableIcon className="h-4 w-4" /> Standings
                        </TabsTrigger>
                    </TabsList>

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
                            {liveMatches.length > 0 ? (
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    {liveMatches.map((match) => (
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

                        {upcomingMatches.length > 0 && (
                            <section className="space-y-4">
                                <div className="flex items-center gap-2">
                                    <Clock className="size-4 text-muted-foreground" />
                                    <h3 className="text-lg font-bold tracking-wider uppercase">
                                        Upcoming
                                    </h3>
                                </div>
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    {upcomingMatches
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
                                    {recentMatches.length > 0 ? (
                                        recentMatches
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
                                        <SelectTrigger className="w-full sm:w-56">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                All tournaments
                                            </SelectItem>
                                            {tournaments.map((tournament) => (
                                                <SelectItem
                                                    key={tournament.id}
                                                    value={String(
                                                        tournament.id,
                                                    )}
                                                >
                                                    {tournament.sport_type}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Select
                                        value={matchStatus}
                                        onValueChange={setMatchStatus}
                                    >
                                        <SelectTrigger className="w-full sm:w-40">
                                            <SelectValue />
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
                                    className="space-y-4"
                                >
                                    <div>
                                        <h3 className="text-xl font-bold">
                                            {tournament.sport_type}
                                        </h3>
                                        <p className="text-sm text-muted-foreground">
                                            {tournament.event.title}
                                        </p>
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
                        className="animate-in duration-500 slide-in-from-right"
                    >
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
