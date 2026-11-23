import { Link } from '@inertiajs/react';
import {
    CalendarClock,
    ChevronRight,
    MapPin,
    Medal,
    Music2,
    Pencil,
    Scale,
    Search,
    Shield,
    Sparkles,
    Trophy,
    Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { competitionDetails } from '@/actions/App/Http/Controllers/Organization/SportController';
import { show as tournamentShow } from '@/actions/App/Http/Controllers/Organization/TournamentController';
import { CompetitionTeamAvatar } from '@/components/competition/competition-team-avatar';
import { DeclaredTeamAvatarEditor } from '@/components/competition/declared-team-avatar-editor';
import { GamesStartSummary } from '@/components/competition/games-start-summary';
import { DepartmentStandingsCard } from '@/components/tournament/department-standings-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { competitionSetupLabel } from '@/lib/event-form-sections';
import { cn } from '@/lib/utils';
import { show as culturalShow } from '@/routes/organization/events/cultural';
import { show as swissShow } from '@/routes/organization/events/swiss';
import { show as sportSwissShow } from '@/routes/organization/events/tournament/swiss';
import type { OverallDepartmentStandings } from '@/types/models';

export interface SportSubEvent {
    is_swiss?: boolean;
    swiss?: { round_count: number; players_count: number; completed_rounds: number; max_players: number | string };
    id: number;
    sport_type: string;
    format: string;
    bracket_format: string | null;
    sport_venue?: string | null;
    match_duration_minutes?: number;
    teams_count: number;
    matches_count: number;
    completed_matches_count: number;
}

export interface CulturalSubEvent {
    competition_format?: 'judged' | 'swiss';
    workspace_url?: string;
    swiss?: { round_count: number; max_players: number; };
    id: number;
    cultural_type: string;
    venue?: string | null;
    schedule?: string | null;
    max_slots?: number | null;
    rules_guidelines?: string | null;
    rubrics?: Array<{ name: string; weight: number }> | null;
    entries_count: number;
}

export interface DeclaredTeamItem {
    id: number;
    name: string;
    code?: string | null;
    color?: string | null;
    department?: string | null;
    logo_url?: string | null;
}

export interface CompetitionEventCard {
    games_start_date?: string | null;
    effective_games_start_date?: string | null;
    id: number;
    title: string;
    description: string | null;
    status: string;
    venue: string | null;
    competition_kind: string;
    competition_ruleset?: string | null;
    start_datetime: string | null;
    end_datetime: string | null;
    declared_teams: DeclaredTeamItem[];
    can_edit_declared_team_avatars?: boolean;
    overall_department_standings?: OverallDepartmentStandings | null;
    sports: SportSubEvent[];
    cultural_events: CulturalSubEvent[];
    stats: {
        sports_count: number;
        cultural_count: number;
        teams_count: number;
        matches_count: number;
        completed_matches_count: number;
        progress_percent: number;
    };
}

export interface CompetitionCategoriesModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    competition: CompetitionEventCard | null;
    isLoading?: boolean;
    onTeamAvatarUpdated?: (eventId: number, team: DeclaredTeamItem) => void;
}

function formatDate(iso: string | null): string {
    if (!iso) return 'TBA';
    return new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

function getSportDivision(sportType: string): { label: string; badgeClass: string } | null {
    const lower = sportType.toLowerCase();
    if (lower.includes("women's") || lower.includes('women') || lower.includes('girls')) {
        return {
            label: "Women's",
            badgeClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30',
        };
    }
    if (lower.includes("men's") || lower.includes('men') || lower.includes('boys')) {
        return {
            label: "Men's",
            badgeClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30',
        };
    }
    if (lower.includes('mixed')) {
        return {
            label: 'Mixed',
            badgeClass: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30',
        };
    }
    return null;
}

function CompetitionTallies({
    competition,
    isLoadingDetails,
}: {
    competition: CompetitionEventCard;
    isLoadingDetails: boolean;
}) {
    const { id, overall_department_standings: providedStandings } = competition;
    const [standings, setStandings] = useState<OverallDepartmentStandings | null>();
    const [loadError, setLoadError] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (providedStandings !== undefined || isLoadingDetails) {
            return;
        }

        const controller = new AbortController();
        fetch(competitionDetails.url(id), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then(async (response) => {
                if (!response.ok) {
                    throw new Error('Could not load competition tallies');
                }

                const data: CompetitionEventCard = await response.json();
                if (!controller.signal.aborted) {
                    setStandings(data.overall_department_standings ?? null);
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setLoadError(true);
                }
            });

        return () => controller.abort();
    }, [attempt, id, isLoadingDetails, providedStandings]);

    const tally = providedStandings === undefined ? standings : providedStandings;
    if (tally === undefined) {
        return loadError ? (
            <div className="space-y-3 rounded-xl border border-border/70 p-6 text-center">
                <p role="alert" className="text-sm">Could not load competition tallies.</p>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                        setLoadError(false);
                        setAttempt((current) => current + 1);
                    }}
                >
                    Try again
                </Button>
            </div>
        ) : (
            <p role="status" className="rounded-xl border border-border/70 p-6 text-center text-sm text-muted-foreground">
                Loading competition tallies…
            </p>
        );
    }

    if (!tally?.departments.length) {
        return (
            <p className="rounded-xl border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">
                No overall tally is available for this competition.
            </p>
        );
    }

    return <DepartmentStandingsCard standings={tally} titleOverride="Overall Tally" />;
}

export function CompetitionCategoriesModal({
    open,
    onOpenChange,
    competition,
    isLoading = false,
    onTeamAvatarUpdated,
}: CompetitionCategoriesModalProps) {
    const [sportFilter, setSportFilter] = useState<'all' | 'men' | 'women' | 'team' | 'individual'>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [editingAvatar, setEditingAvatar] = useState<{ eventId: number; team: DeclaredTeamItem } | null>(null);

    const filteredSports = useMemo(() => {
        if (!competition?.sports) return [];
        return competition.sports.filter((s) => {
            const matchesQuery = s.sport_type
                .toLowerCase()
                .includes(searchQuery.toLowerCase().trim());
            if (!matchesQuery) return false;

            if (sportFilter === 'all') return true;
            if (sportFilter === 'men') {
                const lower = s.sport_type.toLowerCase();
                return lower.includes("men's") || lower.includes('men');
            }
            if (sportFilter === 'women') {
                const lower = s.sport_type.toLowerCase();
                return lower.includes("women's") || lower.includes('women');
            }
            if (sportFilter === 'team') return s.format === 'team';
            if (sportFilter === 'individual') return s.format === 'individual';
            return true;
        });
    }, [competition, sportFilter, searchQuery]);

    const defaultTab = useMemo(() => {
        if (!competition) return 'sports';
        if (competition.sports.length > 0) return 'sports';
        if (competition.cultural_events.length > 0) return 'cultural';
        return competition.declared_teams.length > 0 ? 'teams' : 'tallies';
    }, [competition]);

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => {
            if (!nextOpen) setEditingAvatar(null);
            onOpenChange(nextOpen);
        }}>
            <DialogContent className="w-[95vw] sm:max-w-4xl lg:max-w-5xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
                {isLoading && !competition ? (
                    <div className="p-8 space-y-4">
                        <div className="h-6 w-1/3 bg-muted animate-pulse rounded-md" />
                        <div className="h-4 w-1/2 bg-muted/60 animate-pulse rounded-md" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                            <div className="h-32 bg-muted/40 animate-pulse rounded-xl" />
                            <div className="h-32 bg-muted/40 animate-pulse rounded-xl" />
                        </div>
                    </div>
                ) : competition ? (
                    <>
                        {/* Modal Header */}
                        <div className="border-b border-border/70 p-5 sm:p-6 bg-muted/20">
                            <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                <Badge variant="secondary" className="text-[10px] uppercase font-bold">
                                    {competition.status}
                                </Badge>
                                <Badge variant="outline" className="text-[10px]">
                                    {competitionSetupLabel(competition)}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                    Event dates: {formatDate(competition.start_datetime)} – {formatDate(competition.end_datetime)}
                                </span>
                            </div>
                            <p className="mb-2 text-xs text-muted-foreground"><GamesStartSummary event={competition} /></p>
                            <DialogTitle className="text-xl sm:text-2xl font-bold tracking-tight">
                                {competition.title}
                            </DialogTitle>
                            {competition.description && (
                                <DialogDescription className="text-xs mt-1">
                                    {competition.description}
                                </DialogDescription>
                            )}
                        </div>

                        {/* Modal Tabs Container */}
                        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 space-y-4">
                            <Tabs defaultValue={defaultTab} className="w-full">
                                <TabsList className="h-auto w-full flex-wrap justify-start gap-x-3 gap-y-1 rounded-none border-b border-border/60 bg-transparent p-0 sm:gap-x-6">
                                    {competition.sports.length > 0 && (
                                        <TabsTrigger
                                            value="sports"
                                            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 pb-3 pt-2 text-sm font-semibold flex items-center gap-2"
                                        >
                                            <Trophy className="size-4 text-primary" />
                                            Sports Tournaments ({competition.sports.length})
                                        </TabsTrigger>
                                    )}
                                    {competition.cultural_events.length > 0 && (
                                        <TabsTrigger
                                            value="cultural"
                                            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 pb-3 pt-2 text-sm font-semibold flex items-center gap-2"
                                        >
                                            <Music2 className="size-4 text-purple-500" />
                                            {competition.competition_kind === 'custom'
                                                ? 'Competition Categories'
                                                : 'Cultural Competitions'}{' '}
                                            ({competition.cultural_events.length})
                                        </TabsTrigger>
                                    )}
                                    {competition.declared_teams.length > 0 && (
                                        <TabsTrigger
                                            value="teams"
                                            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 pb-3 pt-2 text-sm font-semibold flex items-center gap-2"
                                        >
                                            <Shield className="size-4 text-amber-500" />
                                            Declared Teams ({competition.declared_teams.length})
                                        </TabsTrigger>
                                    )}
                                    <TabsTrigger
                                        value="tallies"
                                        className="rounded-none border-b-2 border-transparent px-2 pt-2 pb-3 text-sm font-semibold data-[state=active]:border-primary data-[state=active]:bg-transparent"
                                    >
                                        <Medal className="mr-2 size-4 text-amber-500" />
                                        Tallies
                                    </TabsTrigger>
                                </TabsList>

                                {/* SPORTS TAB */}
                                {competition.sports.length > 0 && (
                                    <TabsContent value="sports" className="pt-4 space-y-4 focus-visible:outline-none">
                                        {/* Sports Filter Bar */}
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
                                                        onClick={() => setSportFilter(f.id)}
                                                        className={cn(
                                                            'px-2.5 py-1 rounded-lg transition-all cursor-pointer',
                                                            sportFilter === f.id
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
                                                    value={searchQuery}
                                                    onChange={(e) => setSearchQuery(e.target.value)}
                                                    className="h-8 pl-8 text-xs rounded-lg"
                                                />
                                            </div>
                                        </div>

                                        {/* Sports List Grid */}
                                        {filteredSports.length === 0 ? (
                                            <div className="py-12 text-center text-muted-foreground border border-dashed rounded-xl p-6">
                                                <Trophy className="mx-auto size-8 text-muted-foreground/40 mb-2" />
                                                <p className="text-sm font-medium">No sports match the selected filter</p>
                                                <Button
                                                    variant="link"
                                                    size="sm"
                                                    onClick={() => {
                                                        setSportFilter('all');
                                                        setSearchQuery('');
                                                    }}
                                                >
                                                    Clear filters
                                                </Button>
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                                {filteredSports.map((sport) => {
                                                    const division = getSportDivision(sport.sport_type);
                                                    return (
                                                        <Card
                                                            key={sport.id}
                                                            className="min-w-0 border-border/60 hover:border-primary/40 transition-all bg-card/60"
                                                        >
                                                            <CardContent className="p-4 sm:p-5 flex flex-col justify-between h-full space-y-3.5 min-w-0">
                                                                <div className="space-y-1.5 min-w-0">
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
                                                                            {sport.format}
                                                                        </Badge>
                                                                        {sport.bracket_format && (
                                                                            <span className="text-[10px] text-muted-foreground">
                                                                                {sport.bracket_format.replaceAll('_', ' ')}
                                                                            </span>
                                                                        )}
                                                                    </div>

                                                                    <h4 className="font-bold text-sm text-foreground truncate">
                                                                        {sport.sport_type}
                                                                    </h4>

                                                                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                                                        <span className="flex items-center gap-1">
                                                                            <Users className="size-3" />
                                                                            {sport.is_swiss ? (sport.swiss?.players_count ?? 0) + ' players' : sport.teams_count + (sport.format === 'individual' ? ' athletes' : ' teams')}
                                                                        </span>
                                                                        <span className="flex items-center gap-1">
                                                                            <CalendarClock className="size-3" />
                                                                            {sport.is_swiss ? (sport.swiss?.completed_rounds ?? 0) + '/' + (sport.swiss?.round_count ?? 7) + ' rounds' : sport.completed_matches_count + '/' + sport.matches_count + ' matches'}
                                                                        </span>
                                                                    </div>
                                                                </div>

                                                                <Button
                                                                    size="sm"
                                                                    className="w-full h-8 text-xs font-semibold cursor-pointer rounded-lg"
                                                                    asChild
                                                                >
                                                                    <Link
                                                                        href={sport.is_swiss ? sportSwissShow([competition.id, sport.id]) : tournamentShow.url({
                                                                            event: competition.id,
                                                                            sportEvent: sport.id,
                                                                        })}
                                                                        className="flex items-center justify-between w-full min-w-0 px-1"
                                                                    >
                                                                        <span>{sport.is_swiss ? 'Players, Rounds & Standings' : 'Manage Tournament'}</span>
                                                                        <ChevronRight className="size-3.5 ml-1" />
                                                                    </Link>
                                                                </Button>
                                                            </CardContent>
                                                        </Card>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </TabsContent>
                                )}

                                {/* CULTURAL TAB */}
                                {competition.cultural_events.length > 0 && (
                                    <TabsContent value="cultural" className="pt-4 space-y-4 focus-visible:outline-none">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                            {competition.cultural_events.map((ce) => (
                                                <Card
                                                    key={ce.id}
                                                    className="group min-w-0 border-border/70 hover:border-purple-500/50 transition-all bg-card/80 hover:bg-card shadow-xs hover:shadow-md flex flex-col justify-between"
                                                >
                                                    <CardContent className="p-4 sm:p-5 flex flex-col justify-between h-full space-y-3.5 min-w-0">
                                                        <div className="space-y-2 min-w-0">
                                                            <div className="flex items-center justify-between gap-1.5">
                                                                <Badge
                                                                    variant="outline"
                                                                    className="text-[10px] font-bold uppercase tracking-wider bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30"
                                                                >
                                                                    <Sparkles className="size-2.5 mr-1" />
                                                                    {competition.competition_kind === 'custom'
                                                                        ? (ce.competition_format === 'swiss' ? 'Campus Swiss' : 'Custom Category')
                                                                        : 'Cultural Contest'}
                                                                </Badge>
                                                                <div className="flex items-center gap-2">
                                                                    {ce.max_slots != null && (
                                                                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                                                            {ce.max_slots} {ce.max_slots === 1 ? 'slot' : 'slots'}
                                                                        </span>
                                                                    )}
                                                                    {ce.competition_format !== 'swiss' && ce.entries_count !== undefined && (
                                                                        <span className="text-[11px] text-muted-foreground font-medium">
                                                                            {ce.entries_count} {ce.entries_count === 1 ? 'entry' : 'entries'}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <h4 className="font-bold text-sm text-foreground group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors line-clamp-2">
                                                                {ce.cultural_type}
                                                            </h4>

                                                            <div className="space-y-1 text-xs text-muted-foreground">
                                                                {ce.venue && (
                                                                    <p className="flex items-center gap-1.5 truncate">
                                                                        <MapPin className="size-3 text-primary/70 shrink-0" />
                                                                        <span className="truncate">{ce.venue}</span>
                                                                    </p>
                                                                )}
                                                                {ce.schedule && (
                                                                    <p className="flex items-center gap-1.5 truncate">
                                                                        <CalendarClock className="size-3 text-primary/70 shrink-0" />
                                                                        <span className="truncate">{ce.schedule}</span>
                                                                    </p>
                                                                )}
                                                                {ce.rubrics && ce.rubrics.length > 0 && (
                                                                    <p className="flex items-center gap-1.5 truncate">
                                                                        <Scale className="size-3 text-primary/70 shrink-0" />
                                                                        <span className="truncate">
                                                                            {ce.rubrics.length} rubric {ce.rubrics.length === 1 ? 'criterion' : 'criteria'}
                                                                        </span>
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>

                                                        <Button
                                                            size="sm"
                                                            className="w-full h-9 text-xs font-semibold cursor-pointer rounded-xl bg-purple-600 hover:bg-purple-700 text-white shadow-xs transition-colors mt-2"
                                                            asChild
                                                        >
                                                            <Link
                                                                href={ce.competition_format === 'swiss' ? swissShow([competition.id, ce.id]) : culturalShow([competition.id, ce.id])}
                                                                className="flex items-center justify-between w-full min-w-0 px-1"
                                                            >
                                                                <span className="flex items-center gap-1.5 min-w-0 truncate">
                                                                    <Scale className="size-3.5 shrink-0" />
                                                                    <span className="truncate">{ce.competition_format === 'swiss' ? 'Players, Rounds & Standings' : 'Judging & Scoring Workspace'}</span>
                                                                </span>
                                                                <ChevronRight className="size-3.5 shrink-0 ml-1.5" />
                                                            </Link>
                                                        </Button>
                                                    </CardContent>
                                                </Card>
                                            ))}
                                        </div>
                                    </TabsContent>
                                )}

                                {/* DECLARED TEAMS TAB */}
                                {competition.declared_teams.length > 0 && (
                                    <TabsContent value="teams" className="pt-4 space-y-4 focus-visible:outline-none">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            {competition.declared_teams.map((team) => (
                                                <div
                                                    key={team.id}
                                                    className="p-3.5 rounded-xl border border-border/70 bg-card/60 flex items-center gap-3 min-w-0"
                                                >
                                                    <CompetitionTeamAvatar
                                                        name={team.name}
                                                        code={team.code}
                                                        color={team.color}
                                                        logoUrl={team.logo_url}
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <p className="font-bold text-sm truncate">{team.name}</p>
                                                        <p className="text-xs text-muted-foreground truncate">
                                                            {team.code && `[${team.code}]`} {team.department ? `· ${team.department}` : ''}
                                                        </p>
                                                    </div>
                                                    {competition.can_edit_declared_team_avatars && onTeamAvatarUpdated && (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            className="size-8 shrink-0"
                                                            aria-label={`Edit avatar for ${team.name}`}
                                                            title="Edit avatar"
                                                            onClick={() => setEditingAvatar({ eventId: competition.id, team })}
                                                        >
                                                            <Pencil className="size-4" />
                                                        </Button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </TabsContent>
                                )}
                                <TabsContent value="tallies" className="pt-4">
                                    <CompetitionTallies key={competition.id} competition={competition} isLoadingDetails={isLoading} />
                                </TabsContent>
                            </Tabs>
                        </div>

                        {open && editingAvatar?.eventId === competition.id && (
                            <DeclaredTeamAvatarEditor
                                key={editingAvatar.team.id}
                                eventId={competition.id}
                                team={editingAvatar.team}
                                onClose={() => setEditingAvatar(null)}
                                onSaved={(team) => {
                                    onTeamAvatarUpdated?.(competition.id, team);
                                    setEditingAvatar(null);
                                }}
                            />
                        )}

                        {/* Modal Footer */}
                        <div className="border-t border-border/70 p-4 sm:p-5 bg-muted/20 flex flex-wrap items-center justify-between gap-3">
                            <span className="text-xs text-muted-foreground">
                                {competition.competition_kind === 'custom'
                                    ? `${competition.cultural_events.length} custom categories`
                                    : `${competition.sports.length} sports & ${competition.cultural_events.length} cultural categories`}
                            </span>
                            <div className="flex items-center gap-2">
                                {competition.sports.length > 0 && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        asChild
                                        className="text-xs rounded-xl"
                                    >
                                        <Link
                                            href={tournamentShow.url({
                                                event: competition.id,
                                                sportEvent: competition.sports[0].id,
                                            })}
                                        >
                                            <Trophy className="size-3.5 mr-1 text-primary" />
                                            {competition.sports[0].is_swiss ? 'Campus Swiss Workspace' : 'Tournament Workspace'}
                                        </Link>
                                    </Button>
                                )}
                                {competition.cultural_events.length > 0 && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        asChild
                                        className="text-xs rounded-xl border-purple-500/30 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10 hover:border-purple-500/50"
                                    >
                                        <Link
                                            href={competition.cultural_events[0].competition_format === 'swiss'
                                                ? swissShow([competition.id, competition.cultural_events[0].id])
                                                : culturalShow([competition.id, competition.cultural_events[0].id])}
                                        >
                                            <Sparkles className="size-3.5 mr-1 text-purple-500" />
                                            {competition.cultural_events[0].competition_format === 'swiss'
                                                ? 'Campus Swiss Workspace'
                                                : competition.competition_kind === 'custom'
                                                  ? 'Judging Workspace'
                                                  : 'Cultural Workspace'}
                                        </Link>
                                    </Button>
                                )}
                                <Button
                                    variant="default"
                                    size="sm"
                                    onClick={() => { setEditingAvatar(null); onOpenChange(false); }}
                                    className="text-xs rounded-xl"
                                >
                                    Close
                                </Button>
                            </div>
                        </div>
                    </>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}
