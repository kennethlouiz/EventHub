import { Head, usePoll } from '@inertiajs/react';
import {
    Activity,
    Calendar,
    CalendarClock,
    ChevronLeft,
    ChevronRight,
    Clock,
    Filter,
    Flame,
    LayoutDashboard,
    List,
    MapPin,
    Music2,
    Radio,
    Scale,
    Search,
    Shield,
    Sparkles,
    Table as TableIcon,
    Trophy,
    Users,
    Award,
    Medal,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DEPARTMENT_HEX_COLORS, type DepartmentCode } from '@/config/department-colors';

import { EventBanner } from '@/components/events/event-banner';
import { DepartmentStandingsCard } from '@/components/tournament/department-standings-card';
import { EliminationBracket } from '@/components/tournament/elimination-bracket';
import { FixtureSchedule } from '@/components/tournament/fixture-schedule';
import { TournamentMatchCard } from '@/components/tournament/match-card';
import type { TournamentDisplayMatch } from '@/components/tournament/match-card';
import { OfficialRulesModal } from '@/components/tournament/official-rules-modal';
import { StandingsTable } from '@/components/tournament/standings-table';
import { TeamRosterCard } from '@/components/tournament/team-roster-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
import { cn } from '@/lib/utils';
import type {
    BreadcrumbItem,
    CulturalEventResource,
    EventResource,
    OverallDepartmentStandings,
    SportEventResource,
    SportMatchResource,
    SportStandingRow,
    SportTeamResource,
} from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Sports and Cultural', href: '/student/sports' },
];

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

function getSportDivision(sportType: string): { label: string; badgeClass: string } | null {
    const lower = sportType.toLowerCase();
    if (lower.includes("women's") || lower.includes('(women') || lower.includes('women')) {
        return {
            label: "Women's",
            badgeClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30',
        };
    }
    if (lower.includes("men's") || lower.includes('(men') || lower.includes('men')) {
        return {
            label: "Men's",
            badgeClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30',
        };
    }
    return null;
}

export default function Sports({
    events,
    liveMatches,
    upcomingMatches,
    recentMatches,
    tournaments,
    overallStandingsByEvent,
}: SportsProps) {
    usePoll(3000, {
        only: ['liveMatches', 'upcomingMatches', 'recentMatches', 'tournaments'],
    });

    const [filter, setFilter] = useState<string>('all');
    const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
    const [selectedSportTournamentId, setSelectedSportTournamentId] =
        useState<string>('');
    const [matchStatus, setMatchStatus] = useState('all');
    const [overviewSportSearch, setOverviewSportSearch] = useState('');
    const [overviewCategoryFilter, setOverviewCategoryFilter] = useState<
        'all' | 'men' | 'women' | 'team' | 'individual'
    >('all');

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

    const selectedEvent = useMemo(
        () => events.data.find((event) => event.id === selectedEventId) ?? null,
        [events.data, selectedEventId],
    );

    const selectedCulturalEvents = useMemo(() => {
        if (!selectedEvent) return [];
        return selectedEvent.cultural_events ?? [];
    }, [selectedEvent]);

    const eventDepartmentStandings =
        selectedEventId === null
            ? undefined
            : overallStandingsByEvent?.[selectedEventId];

    const openCompetition = (eventId: number) => {
        setSelectedEventId(eventId);
        setSelectedSportTournamentId('');
        setMatchStatus('all');
        setOverviewSportSearch('');
        setOverviewCategoryFilter('all');
    };

    const selectedSportTournament = useMemo(() => {
        if (!selectedEventId || !selectedSportTournamentId) {
            return null;
        }

        return (
            tournaments.find(
                (tournament) =>
                    tournament.event_id === selectedEventId &&
                    String(tournament.id) === selectedSportTournamentId,
            ) ?? null
        );
    }, [tournaments, selectedEventId, selectedSportTournamentId]);
    const activeSportTournamentId = selectedSportTournament?.id ?? null;

    const filteredLiveMatches = useMemo(() => {
        if (selectedEventId === null || activeSportTournamentId === null) {
            return [];
        }

        return liveMatches.filter(
            (match) =>
                match.event_id === selectedEventId &&
                match.tournament_id === activeSportTournamentId,
        );
    }, [liveMatches, selectedEventId, activeSportTournamentId]);

    const filteredUpcomingMatches = useMemo(() => {
        if (selectedEventId === null || activeSportTournamentId === null) {
            return [];
        }

        return upcomingMatches.filter(
            (match) =>
                match.event_id === selectedEventId &&
                match.tournament_id === activeSportTournamentId,
        );
    }, [upcomingMatches, selectedEventId, activeSportTournamentId]);

    const filteredRecentMatches = useMemo(() => {
        if (selectedEventId === null || activeSportTournamentId === null) {
            return [];
        }

        return recentMatches.filter(
            (match) =>
                match.event_id === selectedEventId &&
                match.tournament_id === activeSportTournamentId,
        );
    }, [recentMatches, selectedEventId, activeSportTournamentId]);

    const filteredTournaments = useMemo(() => {
        if (selectedEventId === null) {
            return [];
        }

        return tournaments.filter(
            (tournament) => tournament.event_id === selectedEventId,
        );
    }, [tournaments, selectedEventId]);

    const overviewFilteredTournaments = useMemo(() => {
        return filteredTournaments.filter((tournament) => {
            const matchesSearch =
                overviewSportSearch.trim() === '' ||
                tournament.sport_type
                    .toLowerCase()
                    .includes(overviewSportSearch.toLowerCase().trim());

            if (!matchesSearch) return false;

            const lower = tournament.sport_type.toLowerCase();
            if (overviewCategoryFilter === 'men') {
                return (
                    lower.includes("men's") ||
                    (lower.includes('men') && !lower.includes('women'))
                );
            }
            if (overviewCategoryFilter === 'women') {
                return lower.includes("women's") || lower.includes('women');
            }
            if (overviewCategoryFilter === 'team') {
                return tournament.format === 'team';
            }
            if (overviewCategoryFilter === 'individual') {
                return tournament.format === 'individual';
            }

            return true;
        });
    }, [filteredTournaments, overviewSportSearch, overviewCategoryFilter]);

    const eventLiveMatches = useMemo(() => {
        if (selectedEventId === null) return [];
        return liveMatches.filter((match) => match.event_id === selectedEventId);
    }, [liveMatches, selectedEventId]);

    const eventRecentMatches = useMemo(() => {
        if (selectedEventId === null) return [];
        return recentMatches.filter((match) => match.event_id === selectedEventId);
    }, [recentMatches, selectedEventId]);

    const eventDeclaredTeams = useMemo(() => {
        if (!selectedEventId) return [];
        const map = new Map<string, { name: string; department?: string | null; color?: string }>();
        filteredTournaments.forEach((t) => {
            t.teams.forEach((tm) => {
                if (!map.has(tm.name)) {
                    const color = DEPARTMENT_HEX_COLORS[tm.department as DepartmentCode] ?? '#3b82f6';
                    map.set(tm.name, {
                        name: tm.name,
                        department: tm.department ?? null,
                        color,
                    });
                }
            });
        });
        return Array.from(map.values());
    }, [selectedEventId, filteredTournaments]);

    const displayedTournaments = useMemo(
        () => (selectedSportTournament ? [selectedSportTournament] : []),
        [selectedSportTournament],
    );

    const selectedCompetitionTeams = useMemo(() => {
        const uniqueTeams = new Map<number, SportTeamResource>();

        displayedTournaments.forEach((tournament) => {
            tournament.teams.forEach((team) => {
                uniqueTeams.set(team.id, team);
            });
        });

        return Array.from(uniqueTeams.values()).sort(
            (first, second) =>
                Number(second.is_my_team) - Number(first.is_my_team) ||
                first.name.localeCompare(second.name),
        );
    }, [displayedTournaments]);

    const eliminationTournaments = useMemo(
        () =>
            displayedTournaments.filter(
                (tournament) =>
                    tournament.bracket_format === 'single_elimination' ||
                    tournament.bracket_format === 'double_elimination' ||
                    (tournament.bracket_format === 'round_robin' &&
                        tournament.playoff_format !== 'none'),
            ),
        [displayedTournaments],
    );

    const roundRobinTournaments = useMemo(
        () =>
            displayedTournaments.filter(
                (tournament) => tournament.bracket_format === 'round_robin',
            ),
        [displayedTournaments],
    );

    const allTournamentMatches = useMemo(
        () =>
            displayedTournaments.flatMap((tournament) =>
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
                        event_id: tournament.event_id,
                        event_title: tournament.event.title,
                        organization_name: tournament.event.organization_name,
                        display_venue: match.venue ?? tournament.sport_venue,
                    };
                }),
            ),
        [displayedTournaments],
    );

    const filteredMatches = useMemo(
        () =>
            allTournamentMatches.filter((match) => {
                const statusMatches =
                    matchStatus === 'all' || match.status === matchStatus;

                return statusMatches;
            }),
        [allTournamentMatches, matchStatus],
    );

    const matchGroups = useMemo(
        () =>
            displayedTournaments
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
        [displayedTournaments, filteredMatches],
    );

    const bracketTournament = useMemo(
        () => eliminationTournaments[0] ?? null,
        [eliminationTournaments],
    );

    const standingsTournament = useMemo(
        () => roundRobinTournaments[0] ?? null,
        [roundRobinTournaments],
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
                        {(selectedEvent
                            ? filteredLiveMatches.length
                            : liveMatches.length) > 0 && (
                            <Badge className="bg-red-500 text-white animate-pulse text-[10px] uppercase font-bold tracking-wider gap-1 border-none ml-2">
                                <Radio className="h-3 w-3 animate-spin" />{' '}
                                {selectedEvent
                                    ? filteredLiveMatches.length
                                    : liveMatches.length}{' '}
                                Live
                            </Badge>
                        )}
                    </div>

                    {!selectedEvent && (
                    <div className="flex flex-wrap items-center gap-3">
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
                    )}
                </div>

                {!selectedEvent ? (
                    <Card className="border-border shadow-sm">
                        <CardHeader>
                            <CardTitle>Competitions</CardTitle>
                            <CardDescription>
                                Choose a sports or cultural competition to see
                                its scores, schedule, bracket, and standings.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {filteredEvents.length > 0 ? (
                                filteredEvents.map((event) => {
                                    const tags = competitionTags(event);
                                    const hasCultural =
                                        (event.cultural_events?.length ?? 0) > 0;
                                    const hasSports =
                                        (event.sport_events?.length ?? 0) > 0 ||
                                        Boolean(event.sport_event);

                                    return (
                                        <button
                                            key={event.id}
                                            type="button"
                                            onClick={() => openCompetition(event.id)}
                                            className="flex w-full gap-4 rounded-xl border border-border/50 p-3 text-left transition-colors hover:bg-muted/50"
                                        >
                                            <div className="size-20 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
                                                <EventBanner
                                                    src={event.banner_image}
                                                    alt={event.title}
                                                    department={
                                                        event.organization
                                                            ?.department
                                                    }
                                                    className="h-full w-full"
                                                    iconClassName="h-8 w-8"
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
                                                        {event.category_label ??
                                                            event.category}
                                                    </Badge>
                                                    {isEventCompleted(event) && (
                                                        <Badge className="border-none bg-slate-600 text-[10px] text-white">
                                                            Completed
                                                        </Badge>
                                                    )}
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
                                                        {formatEventDateRange(
                                                            event.start_datetime,
                                                            event.end_datetime,
                                                        )}
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                        <MapPin className="size-3" />
                                                        {event.venue ?? 'Venue TBA'}
                                                    </span>
                                                </div>
                                            </div>
                                            <span className="inline-flex shrink-0 items-center self-center text-sm font-medium">
                                                View
                                                <ChevronRight className="ml-1 size-4" />
                                            </span>
                                        </button>
                                    );
                                })
                            ) : (
                                <div className="flex flex-col items-center justify-center py-12 text-center">
                                    <Trophy className="mb-3 h-10 w-10 text-muted-foreground/40" />
                                    <p className="font-semibold">
                                        No competitions yet
                                    </p>
                                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                        Sports and cultural competitions will
                                        appear here once organizations publish
                                        them.
                                    </p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                ) : (
                <div className="space-y-6">
                    {/* Top Header & Breadcrumbs / Fast category switcher */}
                    <div className="flex flex-col gap-3 rounded-2xl bg-card border border-border p-3 md:p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                            {selectedSportTournament ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="rounded-xl h-8 text-xs font-semibold"
                                    onClick={() => setSelectedSportTournamentId('')}
                                >
                                    <ChevronLeft className="mr-1 size-3.5" />
                                    Event Overview
                                </Button>
                            ) : (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="rounded-xl h-8 text-xs font-semibold"
                                    onClick={() => {
                                        setSelectedEventId(null);
                                        setSelectedSportTournamentId('');
                                    }}
                                >
                                    <ChevronLeft className="mr-1 size-3.5" />
                                    All Competitions
                                </Button>
                            )}

                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h3 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
                                        {selectedEvent.title}
                                    </h3>
                                    {selectedSportTournament && (
                                        <>
                                            <span className="text-muted-foreground text-xs">/</span>
                                            <Badge variant="secondary" className="text-xs font-bold text-primary bg-primary/10 border-primary/20">
                                                {selectedSportTournament.sport_type}
                                            </Badge>
                                        </>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {organizationName(selectedEvent)}
                                    {selectedEvent.venue && ` · ${selectedEvent.venue}`}
                                </p>
                            </div>
                        </div>

                        {/* Fast Sport Switcher Dropdown */}
                        {filteredTournaments.length > 0 && (
                            <div className="w-full sm:w-72">
                                <Select
                                    value={selectedSportTournamentId ? String(selectedSportTournamentId) : 'overview'}
                                    onValueChange={(val) => {
                                        if (val === 'overview') {
                                            setSelectedSportTournamentId('');
                                        } else {
                                            setSelectedSportTournamentId(val);
                                            setMatchStatus('all');
                                        }
                                    }}
                                >
                                    <SelectTrigger className="w-full bg-background rounded-xl h-9 text-xs">
                                        <SelectValue placeholder="Switch category" />
                                    </SelectTrigger>
                                    <SelectContent className="rounded-xl max-h-80">
                                        <SelectItem value="overview" className="font-semibold text-primary">
                                            🏆 Event Overview &amp; Tally
                                        </SelectItem>
                                        {filteredTournaments.map((t) => (
                                            <SelectItem key={t.id} value={String(t.id)}>
                                                {t.sport_type}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </div>

                    {!selectedSportTournament ? (
                        /* ========================================================= */
                        /* EVENT OVERVIEW SCREEN                                     */
                        /* ========================================================= */
                        <div className="space-y-8 animate-in duration-300 fade-in">
                            {/* Quick Stats Header Row */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <Card className="border-border/70 bg-card/60 shadow-xs">
                                    <CardContent className="p-4 flex items-center gap-3">
                                        <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                            <Trophy className="size-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs text-muted-foreground font-medium">Sports Categories</p>
                                            <p className="text-lg font-bold">{filteredTournaments.length}</p>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className="border-border/70 bg-card/60 shadow-xs">
                                    <CardContent className="p-4 flex items-center gap-3">
                                        <div className="size-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                                            <Sparkles className="size-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs text-muted-foreground font-medium">Cultural Contests</p>
                                            <p className="text-lg font-bold">{selectedCulturalEvents.length}</p>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className="border-border/70 bg-card/60 shadow-xs">
                                    <CardContent className="p-4 flex items-center gap-3">
                                        <div className="size-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                                            <Shield className="size-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs text-muted-foreground font-medium">Departments</p>
                                            <p className="text-lg font-bold">{eventDepartmentStandings?.departments?.length ?? eventDeclaredTeams.length}</p>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className="border-border/70 bg-card/60 shadow-xs">
                                    <CardContent className="p-4 flex items-center gap-3">
                                        <div className="size-10 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                                            <Radio className="size-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs text-muted-foreground font-medium">Live Now</p>
                                            <p className="text-lg font-bold">{eventLiveMatches.length}</p>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>

                            {/* Overall Department Standings Card (Poster matching Image 3) */}
                            {eventDepartmentStandings && eventDepartmentStandings.departments?.length > 1 && (
                                <section className="space-y-2">
                                    <DepartmentStandingsCard
                                        standings={eventDepartmentStandings}
                                        titleOverride={selectedEvent.title}
                                    />
                                </section>
                            )}

                            {/* Live Matches across the Event */}
                            {eventLiveMatches.length > 0 && (
                                <section className="space-y-3">
                                    <div className="flex items-center gap-2">
                                        <div className="size-2 animate-pulse rounded-full bg-red-500" />
                                        <h3 className="text-lg font-bold tracking-wider uppercase">Live Matches Now</h3>
                                    </div>
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                        {eventLiveMatches.map((match) => (
                                            <TournamentMatchCard key={match.id} match={match} />
                                        ))}
                                    </div>
                                </section>
                            )}

                            {/* Sports Tournaments Browser Grid */}
                            {filteredTournaments.length > 0 && (
                                <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-xs">
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border/60 pb-3">
                                        <div>
                                            <h3 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
                                                <Trophy className="size-5 text-primary" />
                                                Sports Tournaments ({filteredTournaments.length})
                                            </h3>
                                            <p className="text-xs text-muted-foreground">
                                                Select a sport below to view its tournament schedule, brackets, and team standings.
                                            </p>
                                        </div>
                                    </div>

                                    {/* Filter pills & Search input */}
                                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                                        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-muted/60 rounded-xl text-xs font-medium">
                                            {(
                                                [
                                                    { id: 'all', label: 'All Categories' },
                                                    { id: 'men', label: "Men's" },
                                                    { id: 'women', label: "Women's" },
                                                    { id: 'team', label: 'Team Sports' },
                                                    { id: 'individual', label: 'Individuals' },
                                                ] as const
                                            ).map((f) => (
                                                <button
                                                    key={f.id}
                                                    type="button"
                                                    onClick={() => setOverviewCategoryFilter(f.id)}
                                                    className={cn(
                                                        'px-2.5 py-1 rounded-lg transition-all cursor-pointer',
                                                        overviewCategoryFilter === f.id
                                                            ? 'bg-background text-foreground shadow-xs font-semibold'
                                                            : 'text-muted-foreground hover:text-foreground',
                                                    )}
                                                >
                                                    {f.label}
                                                </button>
                                            ))}
                                        </div>

                                        <div className="relative w-full sm:w-64">
                                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                                            <Input
                                                type="search"
                                                placeholder="Search sports..."
                                                value={overviewSportSearch}
                                                onChange={(e) => setOverviewSportSearch(e.target.value)}
                                                className="h-8 pl-8 text-xs rounded-lg"
                                            />
                                        </div>
                                    </div>

                                    {/* Sports Grid */}
                                    {overviewFilteredTournaments.length === 0 ? (
                                        <div className="py-12 text-center text-muted-foreground border border-dashed rounded-xl p-6">
                                            <Trophy className="mx-auto size-8 text-muted-foreground/40 mb-2" />
                                            <p className="text-sm font-medium">No sports match the selected filter</p>
                                            <Button
                                                variant="link"
                                                size="sm"
                                                onClick={() => {
                                                    setOverviewCategoryFilter('all');
                                                    setOverviewSportSearch('');
                                                }}
                                            >
                                                Clear filters
                                            </Button>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                            {overviewFilteredTournaments.map((tournament) => {
                                                const division = getSportDivision(tournament.sport_type);
                                                return (
                                                    <Card
                                                        key={tournament.id}
                                                        className="min-w-0 border-border/70 hover:border-primary/50 transition-all bg-card/80 hover:bg-card shadow-xs hover:shadow-md flex flex-col justify-between"
                                                    >
                                                        <CardContent className="p-4 sm:p-5 flex flex-col justify-between h-full space-y-3.5 min-w-0">
                                                            <div className="space-y-2 min-w-0">
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    {division && (
                                                                        <span
                                                                            className={cn(
                                                                                'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border',
                                                                                division.badgeClass,
                                                                            )}
                                                                        >
                                                                            {division.label}
                                                                        </span>
                                                                    )}
                                                                    <Badge
                                                                        variant="outline"
                                                                        className="text-[10px] font-medium capitalize"
                                                                    >
                                                                        {tournament.format}
                                                                    </Badge>
                                                                    {tournament.bracket_format && (
                                                                        <span className="text-[10px] text-muted-foreground">
                                                                            {tournament.bracket_format.replaceAll('_', ' ')}
                                                                        </span>
                                                                    )}
                                                                </div>

                                                                <h4 className="font-bold text-sm text-foreground truncate">
                                                                    {tournament.sport_type}
                                                                </h4>

                                                                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                                                    <span className="flex items-center gap-1">
                                                                        <Users className="size-3" />
                                                                        {tournament.teams.length}{' '}
                                                                        {tournament.format === 'individual' ? 'athletes' : 'teams'}
                                                                    </span>
                                                                    <span className="flex items-center gap-1">
                                                                        <CalendarClock className="size-3" />
                                                                        {tournament.matches.length} matches
                                                                    </span>
                                                                    {tournament.sport_venue && (
                                                                        <span className="flex items-center gap-1 truncate">
                                                                            <MapPin className="size-3" />
                                                                            <span className="truncate">{tournament.sport_venue}</span>
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <Button
                                                                size="sm"
                                                                className="w-full h-8 text-xs font-semibold cursor-pointer rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs mt-2"
                                                                onClick={() => {
                                                                    setSelectedSportTournamentId(String(tournament.id));
                                                                    setMatchStatus('all');
                                                                }}
                                                            >
                                                                <span>View Matches &amp; Bracket</span>
                                                                <ChevronRight className="size-3.5 ml-1" />
                                                            </Button>
                                                        </CardContent>
                                                    </Card>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>
                            )}

                            {/* Cultural Contests Section */}
                            {selectedCulturalEvents.length > 0 && (
                                <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-xs">
                                    <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
                                        <div>
                                            <h3 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
                                                <Sparkles className="size-5 text-purple-500" />
                                                Cultural Contests ({selectedCulturalEvents.length})
                                            </h3>
                                            <p className="text-xs text-muted-foreground">
                                                Stage performances, musical and literary competitions.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                        {selectedCulturalEvents.map((cultural) => {
                                            const entries = cultural.entries ?? [];
                                            const champion = entries.find((e) => e.rank === 1);
                                            return (
                                                <Card
                                                    key={cultural.id}
                                                    className="border-border/70 bg-card/80 hover:border-purple-500/40 transition-all p-4 rounded-xl flex flex-col justify-between space-y-3"
                                                >
                                                    <div className="space-y-1.5">
                                                        <div className="flex items-center justify-between">
                                                            <Badge
                                                                variant="outline"
                                                                className="text-[10px] font-bold uppercase tracking-wider bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30"
                                                            >
                                                                Cultural Contest
                                                            </Badge>
                                                            <span className="text-[11px] text-muted-foreground">
                                                                {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
                                                            </span>
                                                        </div>
                                                        <h4 className="font-bold text-sm truncate">{cultural.cultural_type}</h4>
                                                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                                            {cultural.venue && (
                                                                <span className="flex items-center gap-1 truncate">
                                                                    <MapPin className="size-3" />
                                                                    <span className="truncate">{cultural.venue}</span>
                                                                </span>
                                                            )}
                                                            {cultural.schedule && (
                                                                <span className="flex items-center gap-1 truncate">
                                                                    <Clock className="size-3" />
                                                                    <span className="truncate">{cultural.schedule}</span>
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {champion && (
                                                        <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2 text-xs flex items-center justify-between">
                                                            <div className="flex items-center gap-1.5 truncate">
                                                                <span>🥇</span>
                                                                <span className="font-bold text-amber-700 dark:text-amber-300">{champion.department}:</span>
                                                                <span className="truncate">{champion.contestant_name}</span>
                                                            </div>
                                                            {champion.final_score != null && (
                                                                <span className="font-black text-amber-600 dark:text-amber-400 shrink-0">
                                                                    {champion.final_score.toFixed(1)} pts
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                </Card>
                                            );
                                        })}
                                    </div>
                                </section>
                            )}

                            {/* Participating Departments Section */}
                            {eventDeclaredTeams.length > 0 && (
                                <section className="space-y-3">
                                    <div className="flex items-center gap-2">
                                        <Shield className="size-4 text-muted-foreground" />
                                        <h3 className="text-sm font-bold tracking-wider uppercase text-muted-foreground">
                                            Participating Departments &amp; Teams ({eventDeclaredTeams.length})
                                        </h3>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                                        {eventDeclaredTeams.map((team, idx) => (
                                            <div
                                                key={idx}
                                                className="p-3 rounded-xl border border-border/70 bg-card/60 flex items-center gap-2.5 min-w-0"
                                            >
                                                <span
                                                    className="size-3.5 rounded-full shrink-0 shadow-xs"
                                                    style={{ backgroundColor: team.color || '#3b82f6' }}
                                                />
                                                <div className="min-w-0">
                                                    <p className="font-bold text-xs truncate">{team.name}</p>
                                                    {team.department && (
                                                        <p className="text-[11px] text-muted-foreground truncate">{team.department}</p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            )}
                        </div>
                    ) : (
                        /* ========================================================= */
                        /* SPECIFIC SPORT CATEGORY VIEW                              */
                        /* ========================================================= */
                        <div className="space-y-4 animate-in duration-300 fade-in">
                            <div className="flex flex-col gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                        <Trophy className="size-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                                            Sport category
                                        </p>
                                        <h3 className="truncate text-lg font-bold">
                                            {selectedSportTournament.sport_type}
                                        </h3>
                                        <div className="mt-1 flex flex-wrap gap-1.5">
                                            <Badge
                                                variant="secondary"
                                                className="capitalize"
                                            >
                                                {selectedSportTournament.format}
                                            </Badge>
                                            <Badge variant="outline">
                                                {selectedSportTournament.teams.length}{' '}
                                                {selectedSportTournament.format ===
                                                'individual'
                                                    ? 'participants'
                                                    : 'teams'}
                                            </Badge>
                                        </div>
                                    </div>
                                </div>

                                <div className="w-full sm:w-80">
                                    <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                                        Switch sport category
                                    </p>
                                    <Select
                                        value={String(selectedSportTournament.id)}
                                        onValueChange={(value) => {
                                            if (value === 'overview') {
                                                setSelectedSportTournamentId('');
                                            } else {
                                                setSelectedSportTournamentId(value);
                                                setMatchStatus('all');
                                            }
                                        }}
                                    >
                                        <SelectTrigger className="w-full bg-background">
                                            <SelectValue placeholder="Select a sport" />
                                        </SelectTrigger>
                                        <SelectContent className="max-h-80">
                                            <SelectItem value="overview" className="font-semibold text-primary">
                                                🏆 Back to Event Overview
                                            </SelectItem>
                                            {filteredTournaments.map((tournament) => (
                                                <SelectItem
                                                    key={tournament.id}
                                                    value={String(tournament.id)}
                                                >
                                                    {tournament.sport_type}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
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
                            {selectedCulturalEvents.length > 0 && (
                                <TabsTrigger
                                    value="cultural"
                                    className="inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                                >
                                    <Sparkles className="h-3.5 w-3.5 text-purple-500" />
                                    Cultural Contests ({selectedCulturalEvents.length})
                                </TabsTrigger>
                            )}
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

                        {selectedCompetitionTeams.length > 0 && (
                            <section className="space-y-4">
                                <div className="flex items-center gap-2">
                                    <Users className="size-4 text-muted-foreground" />
                                    <h3 className="text-lg font-bold tracking-wider uppercase">
                                        Teams
                                    </h3>
                                </div>
                                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                    {selectedCompetitionTeams.map((team) => (
                                        <TeamRosterCard
                                            key={team.id}
                                            team={team}
                                            highlighted={team.is_my_team}
                                        />
                                    ))}
                                </div>
                            </section>
                        )}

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
                                                        <span className="truncate flex-1 min-w-0" title={teamName(match.home_team)}>
                                                            {teamName(
                                                                match.home_team,
                                                            )}
                                                        </span>
                                                        <span className="shrink-0 font-mono px-1">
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
                                                        <span className="truncate text-right flex-1 min-w-0" title={teamName(match.away_team)}>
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
                                        matchup for the selected sport category.
                                    </CardDescription>
                                </div>
                                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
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
                        {eventDepartmentStandings &&
                            eventDepartmentStandings.departments?.length >
                                1 && (
                                <DepartmentStandingsCard
                                    standings={eventDepartmentStandings}
                                    titleOverride={selectedEvent.title}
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

                    {selectedCulturalEvents.length > 0 && (
                        <TabsContent
                            value="cultural"
                            className="animate-in space-y-6 duration-500 fade-in"
                        >
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border/60 pb-3">
                                <div>
                                    <h3 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
                                        <Sparkles className="size-5 text-purple-500" />
                                        <span>Cultural Contests &amp; Performances</span>
                                    </h3>
                                    <p className="text-xs text-muted-foreground">
                                        Official departmental entries, stage schedules, and placing results.
                                    </p>
                                </div>
                                <Badge variant="outline" className="w-fit text-xs font-semibold text-purple-600 dark:text-purple-400 border-purple-500/30 bg-purple-500/5">
                                    {selectedCulturalEvents.length} Contests Contested
                                </Badge>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {selectedCulturalEvents.map((cultural) => {
                                    const entries = cultural.entries ?? [];
                                    const champion = entries.find((e) => e.rank === 1);
                                    const firstRunnerUp = entries.find((e) => e.rank === 2);
                                    const secondRunnerUp = entries.find((e) => e.rank === 3);
                                    const hasRankings = entries.some((e) => e.rank != null);

                                    return (
                                        <Card
                                            key={cultural.id}
                                            className="group relative overflow-hidden border-border/80 bg-card/80 shadow-xs hover:shadow-md hover:border-purple-500/40 transition-all flex flex-col justify-between min-w-0"
                                        >
                                            <CardHeader className="p-5 sm:p-6 pb-3 space-y-2.5 min-w-0">
                                                <div className="flex items-start justify-between gap-2">
                                                    <Badge
                                                        variant="outline"
                                                        className="text-[10px] font-bold uppercase tracking-wider bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30 px-2.5 py-0.5"
                                                    >
                                                        <Sparkles className="size-2.5 mr-1" />
                                                        Cultural Event
                                                    </Badge>
                                                    {hasRankings ? (
                                                        <Badge className="bg-emerald-600/90 text-white text-[10px] gap-1 px-2.5 py-0.5">
                                                            <Trophy className="size-2.5" />
                                                            Final Results
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="secondary" className="text-[10px] text-muted-foreground px-2 py-0.5">
                                                            {entries.length} {entries.length === 1 ? 'Entry' : 'Entries'}
                                                        </Badge>
                                                    )}
                                                </div>

                                                <CardTitle className="text-lg sm:text-xl font-bold tracking-tight text-foreground truncate">
                                                    {cultural.cultural_type}
                                                </CardTitle>

                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                                    {cultural.venue && (
                                                        <span className="flex items-center gap-1 truncate">
                                                            <MapPin className="size-3 text-primary/70 shrink-0" />
                                                            <span className="truncate">{cultural.venue}</span>
                                                        </span>
                                                    )}
                                                    {cultural.schedule && (
                                                        <span className="flex items-center gap-1 truncate">
                                                            <Clock className="size-3 text-primary/70 shrink-0" />
                                                            <span className="truncate">{cultural.schedule}</span>
                                                        </span>
                                                    )}
                                                </div>
                                            </CardHeader>

                                            <CardContent className="p-5 sm:p-6 pt-0 space-y-3.5 text-xs min-w-0">
                                                {/* Podium Finishers if ranked */}
                                                {hasRankings ? (
                                                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3 space-y-2">
                                                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                                                            Podium Placements
                                                        </span>
                                                        <div className="space-y-1.5">
                                                            {champion && (
                                                                <div className="flex items-center justify-between rounded-lg bg-amber-500/10 border border-amber-500/30 p-2 text-amber-700 dark:text-amber-300">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-base">🥇</span>
                                                                        <span className="font-bold">{champion.department}:</span>
                                                                        <span className="font-medium text-foreground">{champion.contestant_name}</span>
                                                                    </div>
                                                                    {champion.final_score != null && (
                                                                        <span className="font-black text-xs text-amber-600 dark:text-amber-400">
                                                                            {champion.final_score.toFixed(2)} pts
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                            {firstRunnerUp && (
                                                                <div className="flex items-center justify-between rounded-lg bg-slate-400/10 border border-slate-400/30 p-1.5 text-slate-700 dark:text-slate-300">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-base">🥈</span>
                                                                        <span className="font-bold">{firstRunnerUp.department}:</span>
                                                                        <span className="font-medium text-foreground">{firstRunnerUp.contestant_name}</span>
                                                                    </div>
                                                                    {firstRunnerUp.final_score != null && (
                                                                        <span className="font-bold text-xs">
                                                                            {firstRunnerUp.final_score.toFixed(2)} pts
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                            {secondRunnerUp && (
                                                                <div className="flex items-center justify-between rounded-lg bg-amber-700/10 border border-amber-700/30 p-1.5 text-amber-800 dark:text-amber-400">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-base">🥉</span>
                                                                        <span className="font-bold">{secondRunnerUp.department}:</span>
                                                                        <span className="font-medium text-foreground">{secondRunnerUp.contestant_name}</span>
                                                                    </div>
                                                                    {secondRunnerUp.final_score != null && (
                                                                        <span className="font-bold text-xs">
                                                                            {secondRunnerUp.final_score.toFixed(2)} pts
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    /* Department Entries List */
                                                    <div className="space-y-1.5 rounded-xl border border-border/60 bg-muted/20 p-3">
                                                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                                                            Competing Department Entries ({entries.length})
                                                        </span>
                                                        {entries.length > 0 ? (
                                                            <div className="flex flex-wrap gap-1.5">
                                                                {entries.map((entry) => {
                                                                    const deptHex =
                                                                        DEPARTMENT_HEX_COLORS[entry.department as DepartmentCode] ?? '#3b82f6';
                                                                    return (
                                                                        <span
                                                                            key={entry.id}
                                                                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium border bg-background"
                                                                            style={{ borderColor: `${deptHex}50` }}
                                                                        >
                                                                            <span
                                                                                className="size-2 rounded-full shrink-0"
                                                                                style={{ backgroundColor: deptHex }}
                                                                            />
                                                                            <span>{entry.department}</span>
                                                                            <span className="text-muted-foreground text-[11px]">
                                                                                ({entry.contestant_name})
                                                                            </span>
                                                                        </span>
                                                                    );
                                                                })}
                                                            </div>
                                                        ) : (
                                                            <p className="text-xs text-muted-foreground italic">
                                                                Entries are being prepared by college departments.
                                                            </p>
                                                        )}
                                                    </div>
                                                )}
                                            </CardContent>
                                        </Card>
                                    );
                                })}
                            </div>
                        </TabsContent>
                    )}
                </Tabs>
            </div>
        )}
    </div>
)}
            </div>
        </AppLayout>
    );
}
