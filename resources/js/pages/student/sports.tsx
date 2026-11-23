import { Head, router } from '@inertiajs/react';
import {
    Activity,
    ArrowRight,
    Calendar,
    CalendarClock,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Clock,
    Filter,
    LayoutDashboard,
    List,
    MapPin,
    Music2,
    Radio,
    Scale,
    Search,
    Shield,
    Sparkles,
    Swords,
    Table as TableIcon,
    Trophy,
    Users,
    Award,
    Medal,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { CompetitionLiveRegion } from '@/components/competition/competition-live-region';
import { CulturalContestDetail } from '@/components/cultural/cultural-contest-detail';
import { CulturalSection } from '@/components/cultural/cultural-section';
import { EventBanner } from '@/components/events/event-banner';
import { DepartmentStandingsCard } from '@/components/tournament/department-standings-card';
import { EliminationBracket } from '@/components/tournament/elimination-bracket';
import { FixtureSchedule } from '@/components/tournament/fixture-schedule';
import { TournamentMatchCard } from '@/components/tournament/match-card';
import type { TournamentDisplayMatch } from '@/components/tournament/match-card';
import { GamesStartSummary } from '@/components/competition/games-start-summary';
import { OfficialRulesModal } from '@/components/tournament/official-rules-modal';
import { PointSystemAndFormatCard } from '@/components/tournament/point-system-and-format-card';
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
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DEPARTMENT_HEX_COLORS, getDepartmentColors  } from '@/config/department-colors';
import type {DepartmentCode} from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import { formatMatchSideScore } from '@/lib/chess-scoring';
import {
    categoryNoun,
    divisionsForSport,
    isCategorizedIndividualSport,
    participantCategory,
} from '@/lib/cspc-intramurals-rules';
import { eventScheduleStatusLabel, formatEventSchedule } from '@/lib/event-datetime';
import { isEventCompleted } from '@/lib/event-registration';
import type { SwissSettings } from '@/lib/swiss';
import { cn } from '@/lib/utils';
import { show as studentSwissShow } from '@/routes/student/events/tournament/swiss';
import type {
    BreadcrumbItem,
    CulturalEventResource,
    CulturalStandings,
    EventResource,
    OverallDepartmentStandings,
    SportEventResource,
    SportMatchResource,
    SportStandingRow,
    SportTeamResource,
} from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Competition', href: '/student/sports' },
];

interface TournamentCard {
    effective_placement_points?: import('@/lib/placement-points').PlacementPoints;
    is_swiss?: boolean;
    swiss?: SwissSettings;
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

interface EventStats {
    teams_count: number;
    matches_total: number;
    matches_completed: number;
    champions: string[];
}

interface SportsProps {
    events: { data: EventResource[] };
    liveMatches: TournamentDisplayMatch[];
    upcomingMatches: TournamentDisplayMatch[];
    recentMatches: TournamentDisplayMatch[];
    tournaments: TournamentCard[];
    eventStats?: Record<number, EventStats>;
    overallDepartmentStandings?: OverallDepartmentStandings;
    overallStandingsByEvent?: Record<number, OverallDepartmentStandings>;
    culturalStandingsByEvent?: Record<number, CulturalStandings>;
}

type EventSection = 'sports' | 'cultural';

type EventPhase = 'ongoing' | 'upcoming' | 'completed';

const PHASE_META: Record<EventPhase, { label: string; badge: string; accent: string; dot: string }> = {
    ongoing: {
        label: 'Ongoing',
        badge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
        accent: 'from-emerald-500 to-teal-500',
        dot: 'bg-emerald-500 animate-pulse',
    },
    upcoming: {
        label: 'Upcoming',
        badge: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30',
        accent: 'from-blue-500 to-indigo-500',
        dot: 'bg-blue-500',
    },
    completed: {
        label: 'Completed',
        badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/30',
        accent: 'from-slate-500 to-slate-700',
        dot: 'bg-slate-400',
    },
};

function eventPhase(event: EventResource): EventPhase {
    if (isEventCompleted(event)) {
        return 'completed';
    }

    if (event.status === 'ongoing') {
        return 'ongoing';
    }

    if (event.start_datetime && new Date(event.start_datetime) <= new Date()) {
        return 'ongoing';
    }

    return 'upcoming';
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
    return formatMatchSideScore(match, side, 0);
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

function cleanCompetitionTags(event: EventResource): string[] {
    const raw = competitionTags(event);
    const cleaned = new Set<string>();
    raw.forEach((tag) => {
        const simplified = tag.replace(/\s*\(.*?\)/g, '').trim();
        if (simplified) {
            cleaned.add(simplified);
        }
    });
    return Array.from(cleaned);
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
    tournaments: rawTournaments,
    eventStats,
    overallStandingsByEvent,
    culturalStandingsByEvent,
}: SportsProps) {

    const tournaments = useMemo(
        () =>
            rawTournaments.map((tournament) => ({
                ...tournament,
                matches: tournament.matches.map((match) =>
                    match.display_status === 'unscored' ? { ...match, status: 'unscored' } : match,
                ),
            })),
        [rawTournaments],
    );

    const [isLiveModalOpen, setIsLiveModalOpen] = useState(false);
    const [filter, setFilter] = useState<string>('all');
    const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
    const [selectedSportTournamentId, setSelectedSportTournamentId] =
        useState<string>('');
    const [eventSection, setEventSection] = useState<EventSection>('sports');
    const [selectedCulturalId, setSelectedCulturalId] = useState<number | null>(
        null,
    );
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

    const openSportTournament = (id: string) => {
        const target = tournaments.find(item => String(item.id) === id);
        if (target?.is_swiss) {
            router.visit(studentSwissShow([target.event_id, target.id]));
            return;
        }
        setSelectedSportTournamentId(id);
    };

    const [statusFilter, setStatusFilter] = useState<'all' | EventPhase>('all');
    const [eventSearch, setEventSearch] = useState('');
    const [eventSort, setEventSort] = useState<'soonest' | 'newest'>('soonest');

    const typeFilteredEvents = useMemo(() => {
        const query = eventSearch.trim().toLowerCase();

        return events.data.filter((event) => {
            if (filter !== 'all' && !competitionTags(event).includes(filter)) {
                return false;
            }

            if (query === '') {
                return true;
            }

            return (
                event.title.toLowerCase().includes(query) ||
                organizationName(event).toLowerCase().includes(query)
            );
        });
    }, [events.data, filter, eventSearch]);

    const statusCounts = useMemo(() => {
        const counts = { all: typeFilteredEvents.length, ongoing: 0, upcoming: 0, completed: 0 };

        typeFilteredEvents.forEach((event) => {
            counts[eventPhase(event)] += 1;
        });

        return counts;
    }, [typeFilteredEvents]);

    const filteredEvents = useMemo(() => {
        const list = typeFilteredEvents.filter(
            (event) => statusFilter === 'all' || eventPhase(event) === statusFilter,
        );
        const time = (event: EventResource) =>
            event.start_datetime ? new Date(event.start_datetime).getTime() : 0;

        return [...list].sort((a, b) =>
            eventSort === 'newest' ? time(b) - time(a) : time(a) - time(b),
        );
    }, [typeFilteredEvents, statusFilter, eventSort]);

    const eventSections = useMemo(() => {
        if (statusFilter !== 'all') {
            return [{ key: statusFilter, title: null as string | null, events: filteredEvents }];
        }

        return (['ongoing', 'upcoming', 'completed'] as EventPhase[])
            .map((phase) => ({
                key: phase,
                title: PHASE_META[phase].label,
                events: filteredEvents.filter((event) => eventPhase(event) === phase),
            }))
            .filter((section) => section.events.length > 0);
    }, [filteredEvents, statusFilter]);

    const selectedEvent = useMemo(
        () => events.data.find((event) => event.id === selectedEventId) ?? null,
        [events.data, selectedEventId],
    );

    const selectedCulturalEvents = useMemo(() => {
        if (!selectedEvent) return [];
        return selectedEvent.cultural_events ?? [];
    }, [selectedEvent]);

    const selectedCultural = useMemo(
        () =>
            selectedCulturalEvents.find(
                (cultural) => cultural.id === selectedCulturalId,
            ) ?? null,
        [selectedCulturalEvents, selectedCulturalId],
    );

    const eventDepartmentStandings =
        selectedEventId === null
            ? undefined
            : overallStandingsByEvent?.[selectedEventId];

    const eventCulturalStandings =
        selectedEventId === null
            ? undefined
            : culturalStandingsByEvent?.[selectedEventId];

    const eventHasCultural = selectedCulturalEvents.length > 0;
    const eventHasSports =
        (selectedEvent?.sport_events?.length ?? 0) > 0 ||
        Boolean(selectedEvent?.sport_event) ||
        tournaments.some((tournament) => tournament.event_id === selectedEventId);
    const activeSection: EventSection =
        eventHasCultural && (!eventHasSports || eventSection === 'cultural')
            ? 'cultural'
            : 'sports';
    const isCulturalView = activeSection === 'cultural';

    const openCompetition = (eventId: number) => {
        const target = events.data.find((event) => event.id === eventId);
        const targetHasSports =
            (target?.sport_events?.length ?? 0) > 0 ||
            Boolean(target?.sport_event);

        setSelectedEventId(eventId);
        setEventSection(
            (target?.cultural_events?.length ?? 0) > 0 && !targetHasSports
                ? 'cultural'
                : 'sports',
        );
        setSelectedCulturalId(null);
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

    const eventLiveMatchesCount = (eventId: number) => {
        return liveMatches.filter((match) => match.event_id === eventId).length;
    };

    const handleSelectLiveMatch = (match: TournamentDisplayMatch) => {
        if (match.event_id) {
            setSelectedEventId(match.event_id);
        }
        setEventSection('sports');
        setSelectedCulturalId(null);
        const targetTournament = tournaments.find(
            (t) =>
                t.id === match.tournament_id ||
                (match.sport_type &&
                    t.event_id === match.event_id &&
                    t.sport_type?.toLowerCase() === match.sport_type?.toLowerCase()),
        );
        if (targetTournament) {
            openSportTournament(String(targetTournament.id));
        } else if (match.tournament_id) {
            setSelectedSportTournamentId(String(match.tournament_id));
        } else {
            setSelectedSportTournamentId('');
        }
        setMatchStatus('all');
        setIsLiveModalOpen(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const scrollToSection = (sectionId: string) => {
        const element = document.getElementById(sectionId);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    const handleSportsCategoriesClick = () => {
        setOverviewCategoryFilter('all');
        setOverviewSportSearch('');
        scrollToSection('sports-tournaments');
    };

    const handleCulturalContestsClick = () => {
        setEventSection('cultural');
        setSelectedCulturalId(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleSectionChange = (section: EventSection) => {
        setEventSection(section);
        setSelectedCulturalId(null);
        setSelectedSportTournamentId('');
        setMatchStatus('all');
    };

    const handleDepartmentsClick = () => {
        const standingsEl = document.getElementById('department-standings');
        if (standingsEl) {
            standingsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
            scrollToSection('point-system-and-format');
        }
    };

    const handleLiveNowClick = () => {
        if (eventLiveMatches.length > 0) {
            scrollToSection('live-matches');
        } else {
            scrollToSection('sports-tournaments');
        }
    };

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

    const activeLiveMatches = useMemo(() => {
        return selectedEvent ? filteredLiveMatches : liveMatches;
    }, [selectedEvent, filteredLiveMatches, liveMatches]);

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

    const categorizedTeamGroups = useMemo(() => {
        const sportType = displayedTournaments[0]?.sport_type ?? '';
        if (!isCategorizedIndividualSport(sportType)) {
            return null;
        }

        const official = divisionsForSport(sportType);
        const buckets = new Map<string, SportTeamResource[]>();
        const extras: string[] = [];

        selectedCompetitionTeams.forEach((team) => {
            const category = participantCategory(team.name) ?? 'Other';
            if (!buckets.has(category)) {
                buckets.set(category, []);
                if (!official.includes(category)) {
                    extras.push(category);
                }
            }
            buckets.get(category)?.push(team);
        });

        const order = [
            ...official.filter((division) => buckets.has(division)),
            ...extras.sort((first, second) => first.localeCompare(second)),
        ];

        return {
            noun: categoryNoun(sportType),
            groups: order.map((label) => ({
                label,
                teams: buckets.get(label) ?? [],
            })),
        };
    }, [displayedTournaments, selectedCompetitionTeams]);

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


    const liveButton =
        activeLiveMatches.length > 0 ? (
            <button
                type="button"
                onClick={() => setIsLiveModalOpen(true)}
                className="group inline-flex cursor-pointer items-center gap-2 rounded-full border border-red-500/40 bg-red-500/10 px-3 py-1 text-xs font-bold text-red-500 shadow-xs transition-all hover:bg-red-500/20 hover:shadow-red-500/20 active:scale-95"
                title="Click to view all live games in progress"
            >
                <span className="relative flex size-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex size-2 rounded-full bg-red-500" />
                </span>
                <span>{activeLiveMatches.length} Live Now</span>
                <ChevronRight className="size-3 text-red-400/80 transition-transform group-hover:translate-x-0.5" />
            </button>
        ) : (
            <button
                type="button"
                onClick={() => setIsLiveModalOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border/60 bg-muted/30 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-all hover:bg-muted/50"
                title="No active matches right now"
            >
                <Radio className="size-3 text-muted-foreground/60" />
                <span>0 Live</span>
            </button>
        );

    const renderEventCard = (event: EventResource) => {
        const tags = cleanCompetitionTags(event);
        const hasCultural = (event.cultural_events?.length ?? 0) > 0;
        const hasSports = (event.sport_events?.length ?? 0) > 0 || Boolean(event.sport_event);
        const liveCount = eventLiveMatchesCount(event.id);
        const phase = eventPhase(event);
        const meta = PHASE_META[phase];
        const stats = eventStats?.[event.id];
        const progress =
            stats && stats.matches_total > 0
                ? Math.round((stats.matches_completed / stats.matches_total) * 100)
                : null;

        return (
            <div
                key={event.id}
                role="button"
                tabIndex={0}
                onClick={() => openCompetition(event.id)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openCompetition(event.id);
                    }
                }}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border/80 bg-card/70 shadow-xs transition-all duration-200 hover:border-primary/50 hover:bg-card hover:shadow-lg cursor-pointer select-none active:scale-[0.99]"
            >
                <div className={cn('h-1 w-full bg-gradient-to-r', meta.accent)} />
                <div className="space-y-3 p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="outline" className={cn('gap-1.5 text-[10px] font-semibold', meta.badge)}>
                                <span className={cn('size-1.5 rounded-full', meta.dot)} />
                                {eventScheduleStatusLabel(event, meta.label)}
                            </Badge>
                            {hasSports && (
                                <Badge variant="secondary" className="text-[10px] font-semibold">
                                    Sports
                                </Badge>
                            )}
                            {hasCultural && (
                                <Badge variant="secondary" className="border-purple-500/20 bg-purple-500/10 text-[10px] font-semibold text-purple-600 dark:text-purple-400">
                                    <Music2 className="mr-1 size-3" />
                                    Cultural
                                </Badge>
                            )}
                        </div>
                        {liveCount > 0 && (
                            <Badge className="animate-pulse border-none bg-red-500 text-[10px] font-bold uppercase tracking-wider text-white">
                                {liveCount} Live
                            </Badge>
                        )}
                    </div>

                    <div className="flex items-start gap-3">
                        <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                            <Trophy className="size-5" />
                        </div>
                        <div className="min-w-0">
                            <h4 className="line-clamp-1 text-base font-bold text-foreground transition-colors group-hover:text-primary">
                                {event.title}
                            </h4>
                            <p className="mt-0.5 line-clamp-1 text-xs font-medium text-muted-foreground">
                                {organizationName(event)}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                            <Calendar className="size-3 shrink-0 text-primary/70" />
                            <span className="truncate">Event dates: {formatEventSchedule(event)}</span>
                        </span>
                        <span className="flex items-center gap-1">
                            <MapPin className="size-3 shrink-0 text-primary/70" />
                            <span className="truncate">{event.venue || 'Venue TBA'}</span>
                        </span>
                    </div>

                    <p className="text-xs text-muted-foreground"><GamesStartSummary event={event} /></p>
                    {stats && (
                        <div className="grid grid-cols-3 gap-2 rounded-xl border border-border/60 bg-muted/30 p-2.5 text-center">
                            <div>
                                <p className="text-sm font-black tabular-nums">{event.sport_events?.length ?? 0}</p>
                                <p className="text-[10px] text-muted-foreground">Categories</p>
                            </div>
                            <div>
                                <p className="text-sm font-black tabular-nums">{stats.teams_count}</p>
                                <p className="text-[10px] text-muted-foreground">Teams</p>
                            </div>
                            <div>
                                <p className="text-sm font-black tabular-nums">
                                    {stats.matches_completed}/{stats.matches_total}
                                </p>
                                <p className="text-[10px] text-muted-foreground">Matches played</p>
                            </div>
                        </div>
                    )}

                    {progress !== null && (
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                                className={cn('h-full rounded-full bg-gradient-to-r', meta.accent)}
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                    )}

                    {phase === 'completed' && stats && stats.champions.length > 0 && (
                        <p className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                            <Medal className="size-3.5 shrink-0" />
                            <span className="truncate">
                                Champion{stats.champions.length > 1 ? 's' : ''}: {stats.champions.slice(0, 2).join(', ')}
                                {stats.champions.length > 2 ? ` +${stats.champions.length - 2}` : ''}
                            </span>
                        </p>
                    )}

                    <div className="flex flex-wrap gap-1">
                        {tags.slice(0, 4).map((tag) => (
                            <span
                                key={tag}
                                className="inline-block rounded border border-border/50 bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                            >
                                {tag}
                            </span>
                        ))}
                        {tags.length > 4 && (
                            <span className="inline-block rounded bg-muted/60 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground/70">
                                +{tags.length - 4} more
                            </span>
                        )}
                    </div>
                </div>

                <div className="flex items-center justify-between border-t border-border/50 px-4 py-3 text-xs sm:px-5">
                    <span className="font-medium text-muted-foreground">
                        {hasCultural && !hasSports ? 'Cultural contests' : 'Brackets, scores & standings'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-primary transition-transform group-hover:translate-x-0.5">
                        <span>View Details</span>
                        <ChevronRight className="size-3.5" />
                    </span>
                </div>
            </div>
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <CompetitionLiveRegion eventIds={events.data.map((event) => event.id)} only={['events', 'liveMatches', 'upcomingMatches', 'recentMatches', 'tournaments', 'eventStats', 'overallStandingsByEvent', 'culturalStandingsByEvent']}>
            <Head title="Competition" />

            <div className="mx-auto w-full max-w-7xl space-y-4 p-3 md:p-6">
                {!selectedEvent && (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="rounded-xl bg-primary/10 p-2 text-primary">
                                    <Trophy className="h-5 w-5" />
                                </div>
                                <div>
                                    <h1 className="text-xl leading-none font-bold tracking-tight">
                                        Competition
                                    </h1>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        {filteredEvents.length}{' '}
                                        {filteredEvents.length === 1 ? 'competition' : 'competitions'} · live scores, brackets &amp; standings
                                    </p>
                                </div>
                            </div>
                            {liveButton}
                        </div>

                        <div className="flex items-center gap-2">
                            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
                            <Select value={filter} onValueChange={setFilter}>
                                <SelectTrigger className="h-9 w-[180px] rounded-xl bg-background text-xs">
                                    <SelectValue placeholder="All Competition Types" />
                                </SelectTrigger>
                                <SelectContent className="rounded-xl">
                                    <SelectItem value="all">All competitions</SelectItem>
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

                {/* Live Matches Dialog Modal */}
                <Dialog open={isLiveModalOpen} onOpenChange={setIsLiveModalOpen}>
                    <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto p-5 sm:p-6">
                        <DialogHeader className="border-b border-border/60 pb-3">
                            <div className="flex items-center gap-2">
                                <div className="flex size-7 items-center justify-center rounded-lg bg-red-500/10 text-red-500">
                                    <Radio className="size-4 animate-pulse" />
                                </div>
                                <DialogTitle className="text-lg font-bold">
                                    Live Matches ({activeLiveMatches.length})
                                </DialogTitle>
                            </div>
                            <DialogDescription className="text-xs">
                                Real-time scores from ongoing sports tournaments. Click any match to view its bracket and detailed scoreboard.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-3 pt-2">
                            {activeLiveMatches.length === 0 ? (
                                <div className="py-10 text-center text-muted-foreground border border-dashed rounded-xl p-6">
                                    <Radio className="mx-auto size-8 text-muted-foreground/30 mb-2" />
                                    <p className="text-sm font-semibold">No matches currently in progress</p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Check tournament brackets and schedules for upcoming match times.
                                    </p>
                                </div>
                            ) : (
                                activeLiveMatches.map((match) => (
                                    <div
                                        key={match.id}
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => handleSelectLiveMatch(match)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                handleSelectLiveMatch(match);
                                            }
                                        }}
                                        className="group relative overflow-hidden rounded-xl border border-border/80 bg-card hover:border-red-500/50 p-4 transition-all duration-200 cursor-pointer shadow-xs hover:shadow-md hover:bg-muted/30 active:scale-[0.99] select-none"
                                    >
                                        <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-2 mb-3 text-xs">
                                            <div className="flex items-center gap-1.5 font-bold text-foreground truncate min-w-0">
                                                <span className="text-muted-foreground truncate">{match.event_title || 'Competition'}</span>
                                                <span className="text-muted-foreground/40">•</span>
                                                <span className="text-primary truncate">{match.sport_type || 'Match'}</span>
                                            </div>
                                            <Badge className="bg-red-500 text-white text-[10px] font-bold uppercase tracking-wider gap-1 border-none shrink-0 animate-pulse">
                                                <span className="size-1.5 rounded-full bg-white" />
                                                Live
                                            </Badge>
                                        </div>

                                        <div className="grid grid-cols-7 items-center gap-2">
                                            {/* Home team */}
                                            <div className="col-span-3 flex flex-col items-center gap-1 text-center min-w-0">
                                                <span className="font-bold text-xs truncate max-w-full text-foreground group-hover:text-primary transition-colors">
                                                    {match.home_team?.name || 'TBD'}
                                                </span>
                                                {match.home_team?.department && (
                                                    <span className="text-[10px] text-muted-foreground truncate">
                                                        {match.home_team.department}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Score display */}
                                            <div className="col-span-1 flex flex-col items-center justify-center">
                                                <div className="flex items-center gap-1.5 text-xl font-black tabular-nums tracking-tight">
                                                    <span>{resultScore(match, 'home')}</span>
                                                    <span className="text-xs text-muted-foreground/50">:</span>
                                                    <span>{resultScore(match, 'away')}</span>
                                                </div>
                                                <span className="text-[10px] text-muted-foreground capitalize mt-0.5 whitespace-nowrap">
                                                    {match.score_display || 'In Progress'}
                                                </span>
                                            </div>

                                            {/* Away team */}
                                            <div className="col-span-3 flex flex-col items-center gap-1 text-center min-w-0">
                                                <span className="font-bold text-xs truncate max-w-full text-foreground group-hover:text-primary transition-colors">
                                                    {match.away_team?.name || 'TBD'}
                                                </span>
                                                {match.away_team?.department && (
                                                    <span className="text-[10px] text-muted-foreground truncate">
                                                        {match.away_team.department}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-2 text-[11px] text-muted-foreground">
                                            <span className="flex items-center gap-1 truncate">
                                                <MapPin className="size-3 text-primary/70 shrink-0" />
                                                <span className="truncate">{match.display_venue || match.venue || 'Venue TBA'}</span>
                                            </span>
                                            <span className="inline-flex items-center gap-1 text-primary font-semibold text-xs group-hover:translate-x-0.5 transition-transform shrink-0">
                                                <span>Open Bracket</span>
                                                <ArrowRight className="size-3" />
                                            </span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </DialogContent>
                </Dialog>

                {!selectedEvent ? (
                    <div className="space-y-6">
                        {/* ========================================================= */}
                        {/* ALL COMPETITIONS DIRECTORY (RESPONSIVE GRID)              */}
                        {/* ========================================================= */}
                        <div className="space-y-5">
                            <div className="space-y-3">
                                <div className="flex gap-2 overflow-x-auto pb-1">
                                    {(
                                        [
                                            { value: 'all', label: 'All' },
                                            { value: 'ongoing', label: 'Ongoing' },
                                            { value: 'upcoming', label: 'Upcoming' },
                                            { value: 'completed', label: 'Completed' },
                                        ] as { value: 'all' | EventPhase; label: string }[]
                                    ).map((chip) => (
                                        <button
                                            key={chip.value}
                                            type="button"
                                            onClick={() => setStatusFilter(chip.value)}
                                            className={cn(
                                                'inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                                                statusFilter === chip.value
                                                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                                                    : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
                                            )}
                                        >
                                            {chip.label}
                                            <span
                                                className={cn(
                                                    'rounded-full px-1.5 text-[10px] tabular-nums',
                                                    statusFilter === chip.value ? 'bg-white/20' : 'bg-muted',
                                                )}
                                            >
                                                {statusCounts[chip.value]}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                                <div className="flex flex-col gap-2 sm:flex-row">
                                    <div className="relative flex-1">
                                        <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                        <Input
                                            value={eventSearch}
                                            onChange={(e) => setEventSearch(e.target.value)}
                                            placeholder="Search competitions or organizations"
                                            className="h-9 rounded-xl pl-9 text-xs"
                                        />
                                    </div>
                                    <Select value={eventSort} onValueChange={(value) => setEventSort(value as 'soonest' | 'newest')}>
                                        <SelectTrigger className="h-9 w-full rounded-xl text-xs sm:w-[170px]">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="rounded-xl">
                                            <SelectItem value="soonest">Earliest first</SelectItem>
                                            <SelectItem value="newest">Latest first</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {filteredEvents.length === 0 ? (
                                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/40 p-6 py-12 text-center">
                                    <Trophy className="mb-3 size-10 text-muted-foreground/40" />
                                    <p className="font-semibold">No competitions found</p>
                                    <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                                        {statusFilter === 'all'
                                            ? 'Try clearing the search or selecting a different competition type.'
                                            : `No ${statusFilter} competitions match your filters. Try another status.`}
                                    </p>
                                </div>
                            ) : (
                                eventSections.map((section) => (
                                    <section key={section.key} className="space-y-3">
                                        {section.title && (
                                            <div className="flex items-center gap-2">
                                                <span className={cn('size-2 rounded-full', PHASE_META[section.key as EventPhase].dot)} />
                                                <h3 className="text-sm font-bold tracking-tight">{section.title}</h3>
                                                <span className="text-xs text-muted-foreground">({section.events.length})</span>
                                            </div>
                                        )}
                                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                            {section.events.map((event) => renderEventCard(event))}
                                        </div>
                                    </section>
                                ))
                            )}
                        </div>
                    </div>
                ) : (
                <div className="space-y-6">
                    {/* Single compact header: context line + title with section switch and one contextual switcher */}
                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                                {(isCulturalView ? selectedCultural : selectedSportTournament) ? (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-8 rounded-xl text-xs font-semibold"
                                        onClick={() =>
                                            isCulturalView
                                                ? setSelectedCulturalId(null)
                                                : setSelectedSportTournamentId('')
                                        }
                                    >
                                        <ChevronLeft className="mr-1 size-3.5" />
                                        {isCulturalView ? 'All Cultural Contests' : 'Event Overview'}
                                    </Button>
                                ) : (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-8 rounded-xl text-xs font-semibold"
                                        onClick={() => {
                                            setSelectedEventId(null);
                                            setSelectedSportTournamentId('');
                                            setSelectedCulturalId(null);
                                        }}
                                    >
                                        <ChevronLeft className="mr-1 size-3.5" />
                                        All Competitions
                                    </Button>
                                )}
                                <p className="min-w-0 truncate text-xs text-muted-foreground">
                                    {[
                                        (isCulturalView ? selectedCultural : selectedSportTournament)
                                            ? selectedEvent.title
                                            : null,
                                        organizationName(selectedEvent),
                                        selectedEvent.venue,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            </div>
                            {!isCulturalView && liveButton}
                        </div>

                        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 items-center gap-3">
                                <div
                                    className={cn(
                                        'flex size-10 shrink-0 items-center justify-center rounded-xl',
                                        isCulturalView
                                            ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
                                            : 'bg-primary/10 text-primary',
                                    )}
                                >
                                    {isCulturalView ? (
                                        <Sparkles className="size-5" />
                                    ) : (
                                        <Trophy className="size-5" />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <h2 className="truncate text-lg leading-tight font-bold tracking-tight">
                                        {isCulturalView
                                            ? (selectedCultural?.cultural_type ?? selectedEvent.title)
                                            : selectedSportTournament
                                              ? selectedSportTournament.sport_type
                                              : selectedEvent.title}
                                    </h2>
                                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                        {isCulturalView ? (
                                            selectedCultural ? (
                                                <>
                                                    {selectedCultural.category && (
                                                        <Badge variant="secondary" className="text-[10px]">
                                                            {selectedCultural.category}
                                                        </Badge>
                                                    )}
                                                    <span>
                                                        {selectedCultural.entries?.length ?? 0}{' '}
                                                        {(selectedCultural.entries?.length ?? 0) === 1
                                                            ? 'entry'
                                                            : 'entries'}
                                                    </span>
                                                    <span>
                                                        ·{' '}
                                                        {selectedCultural.is_finalized
                                                            ? 'Results posted'
                                                            : 'Awaiting results'}
                                                    </span>
                                                </>
                                            ) : (
                                                <span>
                                                    {selectedCulturalEvents.length} cultural{' '}
                                                    {selectedCulturalEvents.length === 1 ? 'contest' : 'contests'}
                                                </span>
                                            )
                                        ) : selectedSportTournament ? (
                                            <>
                                                <Badge variant="secondary" className="text-[10px] capitalize">
                                                    {selectedSportTournament.format}
                                                </Badge>
                                                <span>
                                                    {selectedSportTournament.teams.length}{' '}
                                                    {selectedSportTournament.format === 'individual'
                                                        ? 'participants'
                                                        : 'teams'}
                                                </span>
                                                {selectedSportTournament.bracket_format && (
                                                    <span className="capitalize">
                                                        · {selectedSportTournament.bracket_format.replaceAll('_', ' ')}
                                                    </span>
                                                )}
                                            </>
                                        ) : (
                                            <span>{filteredTournaments.length} sports</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                                {eventHasSports && eventHasCultural && (
                                    <div
                                        role="tablist"
                                        aria-label="Competition section"
                                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-muted/70 p-1 text-xs font-semibold"
                                    >
                                        {(
                                            [
                                                { id: 'sports', label: 'Sports', icon: Trophy },
                                                { id: 'cultural', label: 'Cultural', icon: Sparkles },
                                            ] as const
                                        ).map((section) => (
                                            <button
                                                key={section.id}
                                                type="button"
                                                role="tab"
                                                aria-selected={activeSection === section.id}
                                                onClick={() => handleSectionChange(section.id)}
                                                className={cn(
                                                    'inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 transition-all',
                                                    activeSection === section.id
                                                        ? 'bg-background text-foreground shadow-xs'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                <section.icon className="size-3.5" />
                                                {section.label}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {isCulturalView
                                    ? selectedCulturalEvents.length > 0 && (
                                          <div className="w-full sm:w-64">
                                              <Select
                                                  value={selectedCulturalId ? String(selectedCulturalId) : 'overview'}
                                                  onValueChange={(val) =>
                                                      setSelectedCulturalId(val === 'overview' ? null : Number(val))
                                                  }
                                              >
                                                  <SelectTrigger className="h-9 w-full rounded-xl bg-background text-xs">
                                                      <SelectValue placeholder="Switch contest" />
                                                  </SelectTrigger>
                                                  <SelectContent className="max-h-80 rounded-xl">
                                                      <SelectItem value="overview" className="font-semibold text-primary">
                                                          All cultural contests
                                                      </SelectItem>
                                                      {selectedCulturalEvents.map((cultural) => (
                                                          <SelectItem key={cultural.id} value={String(cultural.id)}>
                                                              {cultural.cultural_type}
                                                          </SelectItem>
                                                      ))}
                                                  </SelectContent>
                                              </Select>
                                          </div>
                                      )
                                    : filteredTournaments.length > 0 && (
                                          <div className="w-full sm:w-72">
                                              <Select
                                                  value={selectedSportTournamentId ? String(selectedSportTournamentId) : 'overview'}
                                                  onValueChange={(val) => {
                                                      if (val === 'overview') {
                                                          setSelectedSportTournamentId('');
                                                      } else {
                                                          openSportTournament(val);
                                                          setMatchStatus('all');
                                                      }
                                                  }}
                                              >
                                                  <SelectTrigger className="h-9 w-full rounded-xl bg-background text-xs">
                                                      <SelectValue placeholder="Switch sport" />
                                                  </SelectTrigger>
                                                  <SelectContent className="max-h-80 rounded-xl">
                                                      <SelectItem value="overview" className="font-semibold text-primary">
                                                          Event overview &amp; tally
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
                        </div>
                    </div>

                    {isCulturalView ? (
                        selectedCultural ? (
                            <CulturalContestDetail contest={selectedCultural} />
                        ) : (
                            <CulturalSection
                                contests={selectedCulturalEvents}
                                standings={eventCulturalStandings}
                                officialTally={
                                    eventDepartmentStandings &&
                                    eventDepartmentStandings.departments?.length > 1 ? (
                                        <DepartmentStandingsCard
                                            standings={eventDepartmentStandings}
                                            titleOverride={selectedEvent?.title}
                                        />
                                    ) : undefined
                                }
                                onSelectContest={(contestId) => {
                                    setSelectedCulturalId(contestId);
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                            />
                        )
                    ) : !selectedSportTournament ? (
                        /* ========================================================= */
                        /* EVENT OVERVIEW SCREEN                                     */
                        /* ========================================================= */
                        <div className="space-y-8 animate-in duration-300 fade-in">
                            {/* Quick Stats Header Row - Clickable cards linking to specific sections */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <Card
                                    role="button"
                                    tabIndex={0}
                                    onClick={handleSportsCategoriesClick}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            handleSportsCategoriesClick();
                                        }
                                    }}
                                    className="group border-border/70 bg-card/60 hover:bg-card hover:border-primary/60 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer text-left active:scale-[0.98] select-none"
                                >
                                    <CardContent className="p-4 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                                                <Trophy className="size-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs text-muted-foreground font-medium group-hover:text-foreground transition-colors">Sports Categories</p>
                                                <p className="text-lg font-bold">{filteredTournaments.length}</p>
                                            </div>
                                        </div>
                                        <ChevronDown className="size-4 text-muted-foreground/40 group-hover:text-primary group-hover:translate-y-0.5 transition-all shrink-0" />
                                    </CardContent>
                                </Card>

                                <Card
                                    role="button"
                                    tabIndex={0}
                                    onClick={handleCulturalContestsClick}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            handleCulturalContestsClick();
                                        }
                                    }}
                                    className="group border-border/70 bg-card/60 hover:bg-card hover:border-purple-500/60 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer text-left active:scale-[0.98] select-none"
                                >
                                    <CardContent className="p-4 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="size-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-purple-600 group-hover:text-white transition-all">
                                                <Sparkles className="size-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs text-muted-foreground font-medium group-hover:text-foreground transition-colors">Cultural Contests</p>
                                                <p className="text-lg font-bold">{selectedCulturalEvents.length}</p>
                                            </div>
                                        </div>
                                        <ChevronDown className="size-4 text-muted-foreground/40 group-hover:text-purple-500 group-hover:translate-y-0.5 transition-all shrink-0" />
                                    </CardContent>
                                </Card>

                                <Card
                                    role="button"
                                    tabIndex={0}
                                    onClick={handleDepartmentsClick}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            handleDepartmentsClick();
                                        }
                                    }}
                                    className="group border-border/70 bg-card/60 hover:bg-card hover:border-amber-500/60 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer text-left active:scale-[0.98] select-none"
                                >
                                    <CardContent className="p-4 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="size-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-amber-500 group-hover:text-white transition-all">
                                                <Shield className="size-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs text-muted-foreground font-medium group-hover:text-foreground transition-colors">Departments</p>
                                                <p className="text-lg font-bold">{eventDepartmentStandings?.departments?.length ?? 7}</p>
                                            </div>
                                        </div>
                                        <ChevronDown className="size-4 text-muted-foreground/40 group-hover:text-amber-500 group-hover:translate-y-0.5 transition-all shrink-0" />
                                    </CardContent>
                                </Card>

                                <Card
                                    role="button"
                                    tabIndex={0}
                                    onClick={handleLiveNowClick}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            handleLiveNowClick();
                                        }
                                    }}
                                    className="group border-border/70 bg-card/60 hover:bg-card hover:border-red-500/60 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer text-left active:scale-[0.98] select-none"
                                >
                                    <CardContent className="p-4 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="size-10 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-red-500 group-hover:text-white transition-all">
                                                <Radio className="size-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs text-muted-foreground font-medium group-hover:text-foreground transition-colors">Live Now</p>
                                                <p className="text-lg font-bold">{eventLiveMatches.length}</p>
                                            </div>
                                        </div>
                                        <ChevronDown className="size-4 text-muted-foreground/40 group-hover:text-red-500 group-hover:translate-y-0.5 transition-all shrink-0" />
                                    </CardContent>
                                </Card>
                            </div>

                            {/* Overall Department Standings Card (Poster matching Image 3) */}
                            {eventDepartmentStandings && eventDepartmentStandings.departments?.length > 1 && (
                                <section id="department-standings" className="space-y-2 scroll-mt-24">
                                    <DepartmentStandingsCard
                                        standings={eventDepartmentStandings}
                                        titleOverride={selectedEvent.title}
                                    />
                                </section>
                            )}

                            {/* Live Matches across the Event */}
                            {eventLiveMatches.length > 0 && (
                                <section id="live-matches" className="space-y-3 scroll-mt-24">
                                    <div className="flex items-center gap-2">
                                        <div className="size-2 animate-pulse rounded-full bg-red-500" />
                                        <h3 className="text-sm font-semibold text-red-500">Live now</h3>
                                    </div>
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                        {eventLiveMatches.map((match) => (
                                            <TournamentMatchCard
                                                key={match.id}
                                                match={match}
                                                onClick={() => {
                                                    const targetTournament = tournaments.find(
                                                        (t) =>
                                                            t.id === match.tournament_id ||
                                                            (match.sport_type &&
                                                                t.sport_type?.toLowerCase() ===
                                                                    match.sport_type?.toLowerCase()),
                                                    );
                                                    if (targetTournament) {
                                                        openSportTournament(String(targetTournament.id));
                                                        setMatchStatus('all');
                                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                                    }
                                                }}
                                            />
                                        ))}
                                    </div>
                                </section>
                            )}

                            {/* Sports Tournaments Browser Grid */}
                            {filteredTournaments.length > 0 && (
                                <section id="sports-tournaments" className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-xs scroll-mt-24">
                                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                                        <Trophy className="size-4 text-primary" />
                                        Sports ({filteredTournaments.length})
                                    </h3>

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
                                                        role="button"
                                                        tabIndex={0}
                                                        onClick={() => {
                                                            openSportTournament(String(tournament.id));
                                                            setMatchStatus('all');
                                                            window.scrollTo({ top: 0, behavior: 'smooth' });
                                                        }}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter' || e.key === ' ') {
                                                                e.preventDefault();
                                                                openSportTournament(String(tournament.id));
                                                                setMatchStatus('all');
                                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                                            }
                                                        }}
                                                        className="min-w-0 border-border/70 hover:border-primary/60 transition-all bg-card/80 hover:bg-card shadow-xs hover:shadow-md flex flex-col justify-between cursor-pointer group active:scale-[0.99] select-none"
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

                                                                <h4 className="font-bold text-sm text-foreground truncate group-hover:text-primary transition-colors">
                                                                    {tournament.sport_type}
                                                                </h4>

                                                                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                                                    <span className="flex items-center gap-1">
                                                                        <Users className="size-3" />
                                                                        {tournament.is_swiss ? (tournament.swiss?.players_count ?? 0) + ' players' : tournament.teams.length + (tournament.format === 'individual' ? ' athletes' : ' teams')}
                                                                    </span>
                                                                    <span className="flex items-center gap-1">
                                                                        <CalendarClock className="size-3" />
                                                                        {tournament.is_swiss ? (tournament.swiss?.completed_rounds ?? 0) + '/' + (tournament.swiss?.round_count ?? 7) + ' rounds' : tournament.matches.length + ' matches'}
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
                                                                className="w-full h-8 text-xs font-semibold cursor-pointer rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs mt-2 group-hover:shadow-sm"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    openSportTournament(String(tournament.id));
                                                                    setMatchStatus('all');
                                                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                                                }}
                                                            >
                                                                <span>View Matches &amp; Bracket</span>
                                                                <ChevronRight className="size-3.5 ml-1 group-hover:translate-x-0.5 transition-transform" />
                                                            </Button>
                                                        </CardContent>
                                                    </Card>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>
                            )}

                            {/* Official Point System & Tournament Formats Section */}
                            <PointSystemAndFormatCard />
                        </div>
                    ) : (
                        /* ========================================================= */
                        /* SPECIFIC SPORT CATEGORY VIEW                              */
                        /* ========================================================= */
                        <div className="space-y-4 animate-in duration-300 fade-in">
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
                        <section className="space-y-3">
                            {filteredLiveMatches.length > 0 ? (
                                <>
                                    <div className="flex items-center gap-2 text-sm font-semibold text-red-500">
                                        <div className="size-2 animate-pulse rounded-full bg-red-500" />
                                        Live now
                                    </div>
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                        {filteredLiveMatches.map((match) => (
                                            <TournamentMatchCard
                                                key={match.id}
                                                match={match}
                                            />
                                        ))}
                                    </div>
                                </>
                            ) : (
                                <p className="rounded-xl border border-dashed border-border/70 px-4 py-3 text-center text-xs text-muted-foreground">
                                    No matches are live right now. Check
                                    upcoming fixtures below.
                                </p>
                            )}
                        </section>

                        {filteredUpcomingMatches.length > 0 && (
                            <section className="space-y-3">
                                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                    <Clock className="size-4 text-muted-foreground" />
                                    Upcoming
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
                            <section className="space-y-3">
                                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                    <Users className="size-4 text-muted-foreground" />
                                    Teams
                                    {categorizedTeamGroups && (
                                        <span className="text-xs font-medium text-muted-foreground">
                                            by {categorizedTeamGroups.noun}
                                        </span>
                                    )}
                                </div>
                                {categorizedTeamGroups ? (
                                    <div className="space-y-6">
                                        {categorizedTeamGroups.groups.map((group) => (
                                            <div key={group.label} className="space-y-2.5">
                                                <div className="flex items-center gap-2 border-b border-border/60 pb-2">
                                                    <Badge
                                                        variant="outline"
                                                        className="border-primary/40 bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary"
                                                    >
                                                        {group.label}
                                                    </Badge>
                                                    <span className="text-xs font-medium text-muted-foreground">
                                                        {group.teams.length}{' '}
                                                        {group.teams.length === 1 ? 'athlete' : 'athletes'}
                                                    </span>
                                                </div>
                                                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                                    {group.teams.map((team) => (
                                                        <TeamRosterCard
                                                            key={team.id}
                                                            team={team}
                                                            highlighted={team.is_my_team}
                                                            defaultOpen={false}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                        {selectedCompetitionTeams.map((team) => (
                                            <TeamRosterCard
                                                key={team.id}
                                                team={team}
                                                highlighted={team.is_my_team}
                                            />
                                        ))}
                                    </div>
                                )}
                            </section>
                        )}

                        <Card className="border-border border-primary/10 bg-primary/5 shadow-sm">
                                <CardHeader className="pb-2">
                                    <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                                        <Trophy className="h-4 w-4 text-primary" />{' '}
                                        Recent results
                                    </CardTitle>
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
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-sm font-semibold text-foreground">
                                Schedule &amp; matches
                            </p>
                            <div className="flex w-auto">
                                    <Select
                                        value={matchStatus}
                                        onValueChange={setMatchStatus}
                                    >
                                        <SelectTrigger className="h-9 w-40 text-xs">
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
                                            <SelectItem value="unscored">
                                                Not scored
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                            </div>
                        </div>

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
                                        <p className="text-xs text-muted-foreground">
                                            {tournament.sport_venue
                                                ? `Venue: ${tournament.sport_venue}`
                                                : 'Venue to be announced'}
                                        </p>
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
                                            <OfficialRulesModal sportType={tournament.sport_type} points={tournament.effective_placement_points} />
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
                            <CardContent className="space-y-6 pt-6">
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
                                            <p className="text-xs text-muted-foreground">
                                                Scoring:{' '}
                                                {bracketTournament.win_points}{' '}
                                                win ·{' '}
                                                {bracketTournament.draw_points}{' '}
                                                draw ·{' '}
                                                {bracketTournament.loss_points}{' '}
                                                loss
                                            </p>
                                            <div className="flex items-center gap-2 ml-auto">
                                                <OfficialRulesModal sportType={bracketTournament.sport_type} points={bracketTournament.effective_placement_points} />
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
                            <CardHeader className="flex flex-col gap-4 pb-2 sm:flex-row sm:items-center sm:justify-between">
                                <div className="space-y-1">
                                    <CardTitle className="text-sm font-semibold">
                                        Team standings
                                    </CardTitle>
                                    <CardDescription className="text-xs">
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
                                        sportType={
                                            standingsTournament.sport_type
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
        )}
    </div>
)}
            </div>
            </CompetitionLiveRegion>
        </AppLayout>
    );
}
