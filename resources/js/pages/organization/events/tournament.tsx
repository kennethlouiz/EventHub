import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    ArrowLeft,
    CalendarClock,
    GitBranch,
    Layers,
    LayoutGrid,
    ListOrdered,
    Lock,
    LockOpen,
    PencilLine,
    Radio,
    RotateCcw,
    Scale,
    TableProperties,
    Timer,
    Trophy,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';


import { lock as lockRoster, unlock as unlockRoster } from '@/actions/App/Http/Controllers/Organization/AthleticsRosterController';
import {
    index as eventsIndex,
    show,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import { index as sportsIndex } from '@/actions/App/Http/Controllers/Organization/SportController';
import {
    generateFixtures,
    generatePlayoffs,
    index as tournamentIndex,
    show as tournamentShow,
} from '@/actions/App/Http/Controllers/Organization/TournamentController';
import { CompetitionLiveRegion } from '@/components/competition/competition-live-region';
import { GamesStartSummary } from '@/components/competition/games-start-summary';
import InputError from '@/components/input-error';
import {
    AthleticsResultsPanel


} from '@/components/tournament/athletics-results-panel';
import type {AthleticsDiscipline, AthleticsResultRecord} from '@/components/tournament/athletics-results-panel';
import { DepartmentStandingsCard } from '@/components/tournament/department-standings-card';
import { EliminationBracket } from '@/components/tournament/elimination-bracket';
import { FixtureSchedule } from '@/components/tournament/fixture-schedule';
import { LiveScorePanel } from '@/components/tournament/live-score-panel';
import { ManualMatchupDialog } from '@/components/tournament/manual-matchup-dialog';
import type { ManualFixtureSetup } from '@/components/tournament/manual-matchup-dialog';
import { OfficialRulesModal } from '@/components/tournament/official-rules-modal';
import {
    ParticipantManager

} from '@/components/tournament/participant-manager';
import type {RegisteredTournamentStudent} from '@/components/tournament/participant-manager';
import { SportRankingsTable } from '@/components/tournament/sport-rankings-table';
import type { SportRankings } from '@/components/tournament/sport-rankings-table';
import { StandingsTable } from '@/components/tournament/standings-table';
import {
    SubpointLeaderboardCard

} from '@/components/tournament/subpoint-leaderboard-card';
import type {SubpointStandingsData} from '@/components/tournament/subpoint-leaderboard-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import { isEventCompleted } from '@/lib/event-registration';
import type {
    BreadcrumbItem,
    EventResource,
    SportEventResource,
    SportMatchResource,
    SportStandingRow,
    SportTeamResource,
    TournamentQualificationPreview,
} from '@/types';
import type { OverallDepartmentStandings } from '@/types/models';

interface DepartmentOption {
    code: string;
    label: string;
}

interface TournamentPageProps {
    event: { data: EventResource };
    sportEvent: { data: SportEventResource };
    sports: { data: SportEventResource[] };
    teams: { data: SportTeamResource[] };
    matches: { data: SportMatchResource[] };
    standings: SportStandingRow[];
    sportRankings: SportRankings;
    overallDepartmentStandings?: OverallDepartmentStandings;
    participantLabel: 'Team' | 'Individual';
    registeredStudents: RegisteredTournamentStudent[];
    departmentOptions: DepartmentOption[];
    showDepartmentField: boolean;
    canGenerateFixtures: boolean;
    manualFixtureSetups?: ManualFixtureSetup[];
    canGeneratePlayoffs: boolean;
    playoffsGenerated: boolean;
    qualification: TournamentQualificationPreview | null;
    declaredTeams?: Array<{ id: number; name: string; code?: string | null; color?: string | null; department?: string | null; logo_url?: string | null }>;
    templateLimits?: { min_players: number; max_players: number; student_coaches: number; faculty_coaches: number };
    isSubpointSport?: boolean;
    divisions?: string[];
    subpointStandings?: SubpointStandingsData | null;
    usesAthleticsResults?: boolean;
    usesRosterLock?: boolean;
    generatableDivisions?: string[];
    lockedDisciplines?: Record<string, string>;
    athleticsDisciplines?: AthleticsDiscipline[];
    athleticsPlayoffDiscipline?: string;
    athleticsResults?: AthleticsResultRecord[];
}

type TournamentTab =
    | 'participants'
    | 'results'
    | 'schedule'
    | 'live'
    | 'standings'
    | 'bracket'
    | 'rankings'
    | 'subpoints'
    | 'overall';

function bracketLabel(value: string | null | undefined): string {
    if (value === 'round_robin') {
        return 'Round Robin';
    }

    if (value === 'single_elimination') {
        return 'Single Elimination';
    }

    if (value === 'double_elimination') {
        return 'Double Elimination';
    }

    return 'Manual Fixtures';
}

export default function TournamentPage({
    event: eventProp,
    sportEvent: sportEventProp,
    sports,
    teams,
    matches,
    standings,
    sportRankings,
    overallDepartmentStandings,
    participantLabel,
    registeredStudents,
    departmentOptions,
    showDepartmentField,
    canGenerateFixtures,
    manualFixtureSetups = [],
    canGeneratePlayoffs,
    playoffsGenerated,
    qualification,
    declaredTeams = [],
    templateLimits,
    isSubpointSport = false,
    divisions = [],
    subpointStandings = null,
    usesAthleticsResults = false,
    usesRosterLock = false,
    generatableDivisions = [],
    lockedDisciplines = {},
    athleticsDisciplines = [],
    athleticsPlayoffDiscipline = 'Tie-break Playoff',
    athleticsResults = [],
}: TournamentPageProps) {
    const event = eventProp.data;
    const sportEvent = sportEventProp.data;
    const concluded = isEventCompleted(event);
    const sportRoute = { event: event.id, sportEvent: sportEvent.id! };
    const [activeTab, setActiveTab] = useState<TournamentTab>(
        usesAthleticsResults && Object.keys(lockedDisciplines).length > 0
            ? 'results'
            : usesRosterLock && matches.data.length > 0
              ? 'bracket'
              : 'participants',
    );
    const [confirmLockRoster, setConfirmLockRoster] = useState(false);
    const [lockTarget, setLockTarget] = useState<string | null>(null);
    const lockNoun = usesAthleticsResults ? 'categories' : 'weight classes';
    const [rosterError, setRosterError] = useState<string | null>(null);
    const [rosterProcessing, setRosterProcessing] = useState(false);

    const submitRosterLock = (locking: boolean, discipline: string | null) => {
        const target = {
            event: event.id,
            sportEvent: sportEvent.id!,
        };
        setRosterError(null);
        setRosterProcessing(true);
        const options = {
            preserveScroll: true,
            onError: (errors: Record<string, string>) =>
                setRosterError(errors.roster ?? 'Could not update the roster lock.'),
            onSuccess: () => {
                setConfirmLockRoster(false);
                if (locking) {
                    setActiveTab('results');
                }
            },
            onFinish: () => setRosterProcessing(false),
        };

        if (locking) {
            router.post(lockRoster.url(target), { discipline }, options);
        } else {
            router.delete(unlockRoster.url(target), { ...options, data: { discipline } });
        }
    };
    const [selectedDivision, setSelectedDivision] = useState<string>('all');
    const [manualMatchupDrafts, setManualMatchupDrafts] = useState<ManualFixtureSetup[] | null>(null);
    const fixtureForm = useForm<{ replace: boolean; division?: string | null }>({ replace: false });
    const playoffForm = useForm({});
    const hasFixtures = matches.data.length > 0;
    const hasMatchesIn = (division: string): boolean =>
        matches.data.some(
            (match) =>
                (match.division ??
                    match.score_details?.division ??
                    match.score_details?.discipline) === division,
        );
    const selectedDivisionHasMatches = hasMatchesIn(selectedDivision);
    const replacesFixtures = usesRosterLock
        ? generatableDivisions.every(hasMatchesIn)
        : hasFixtures;
    const isRoundRobin = sportEvent.bracket_format === 'round_robin';
    const isElimination =
        sportEvent.bracket_format === 'single_elimination' ||
        sportEvent.bracket_format === 'double_elimination';
    const hasConfiguredPlayoffs =
        isRoundRobin && sportEvent.playoff_format !== 'none';
    const showBracket =
        (isElimination || hasConfiguredPlayoffs) && !usesAthleticsResults;
    const participantPlural =
        participantLabel === 'Individual' ? 'Individuals' : 'Teams';

    const filteredMatches = useMemo(() => {
        if (!isSubpointSport || selectedDivision === 'all') {
            return matches.data;
        }
        return matches.data.filter((match) => {
            const matchDiv = match.division ?? match.score_details?.division ?? match.score_details?.discipline;
            return matchDiv === selectedDivision;
        });
    }, [matches.data, isSubpointSport, selectedDivision]);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Competition', href: sportsIndex.url() },
        { title: event.title, href: sportsIndex.url() },
        { title: sportEvent.sport_type, href: tournamentShow.url(sportRoute) },
    ];

    const [pendingFixtureAction, setPendingFixtureAction] = useState<{
        replace: boolean;
        targetDivision: string | null;
    } | null>(null);

    const executeFixtureGeneration = (replace: boolean, targetDivision?: string | null) => {
        const payload: { replace: boolean; division?: string } = { replace };
        if (targetDivision) {
            payload.division = targetDivision;
        }
        fixtureForm.setData('replace', replace);
        fixtureForm.transform(() => payload);
        fixtureForm.post(generateFixtures.url(sportRoute), {
            preserveScroll: true,
            onSuccess: () =>
                setActiveTab(isElimination ? 'bracket' : 'schedule'),
        });
    };

    const runFixtureGeneration = (replace: boolean, targetDivision?: string | null) => {
        setPendingFixtureAction({
            replace,
            targetDivision: targetDivision ?? null,
        });
    };

    const handleConfirmFixtureGeneration = () => {
        if (!pendingFixtureAction) {
            return;
        }
        const { replace, targetDivision } = pendingFixtureAction;
        setPendingFixtureAction(null);
        executeFixtureGeneration(replace, targetDivision);
    };

    const switchSport = (value: string) => {
        router.visit(
            tournamentShow.url({
                event: event.id,
                sportEvent: Number(value),
            }),
        );
    };

    const runPlayoffGeneration = () => {
        playoffForm.post(generatePlayoffs.url(sportRoute), {
            preserveScroll: true,
            onSuccess: () => setActiveTab('bracket'),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <CompetitionLiveRegion eventIds={[event.id]} only={['event', 'sportEvent', 'sports', 'teams', 'matches', 'standings', 'sportRankings', 'overallDepartmentStandings', 'registeredStudents', 'declaredTeams', 'canGenerateFixtures', 'manualFixtureSetups', 'canGeneratePlayoffs', 'playoffsGenerated', 'qualification', 'subpointStandings', 'generatableDivisions', 'lockedDisciplines', 'athleticsResults']} blocked={fixtureForm.processing || playoffForm.processing || rosterProcessing}>
            <Head title={`${event.title} · ${sportEvent.sport_type}`} />
            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                {/* Header with Back Button */}
                <div className="flex flex-col gap-4 border-b border-border pb-6">
                    <div className="flex items-start gap-3">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="mt-0.5 shrink-0"
                            asChild
                        >
                            <Link href={sportsIndex.url()}>
                                <ArrowLeft className="h-5 w-5" />
                            </Link>
                        </Button>
                        <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 uppercase font-bold text-[10px]">
                                    Competition
                                </Badge>
                                <Badge variant="outline" className="capitalize">
                                    {event.status}
                                </Badge>
                            </div>
                            <h2 className="truncate text-2xl font-bold tracking-tight md:text-3xl">
                                {event.title}
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Managing {sportEvent.sport_type} tournament, fixtures, live scores, and standings.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                        <div className="space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge className="capitalize">
                                    {sportEvent.format}
                                </Badge>
                                <Badge variant="outline">
                                    {bracketLabel(sportEvent.bracket_format)}
                                </Badge>
                                {hasConfiguredPlayoffs && (
                                    <Badge
                                        variant="outline"
                                        className="capitalize"
                                    >
                                        {sportEvent.playoff_format.replaceAll(
                                            '_',
                                            ' ',
                                        )}{' '}
                                        · Top {sportEvent.playoff_qualifiers}
                                    </Badge>
                                )}
                                <Badge variant="secondary">
                                    {teams.data.length} {participantPlural}
                                </Badge>
                                {usesAthleticsResults ? (
                                    <Badge variant="secondary">
                                        {new Set(athleticsResults.map((result) => result.discipline)).size}/
                                        {athleticsDisciplines.length} events recorded
                                    </Badge>
                                ) : (
                                    <>
                                        <Badge variant="secondary">
                                            {matches.data.length} Matches
                                        </Badge>
                                        <Badge variant="outline">
                                            Points: {sportEvent.win_points}/
                                            {sportEvent.draw_points}/
                                            {sportEvent.loss_points}
                                        </Badge>
                                    </>
                                )}
                            </div>
                                <div className="flex items-center gap-2">
                                    <h1 className="text-2xl font-bold tracking-tight">
                                        {sportEvent.sport_type}
                                    </h1>
                                    {(() => {
                                        const lower = sportEvent.sport_type.toLowerCase();
                                        if (lower.includes("women's") || lower.includes("women")) {
                                            return (
                                                <span className="text-xs px-2 py-0.5 rounded-full font-bold border bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30">
                                                    Women's
                                                </span>
                                            );
                                        }
                                        if (lower.includes("men's") || lower.includes("men")) {
                                            return (
                                                <span className="text-xs px-2 py-0.5 rounded-full font-bold border bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30">
                                                    Men's
                                                </span>
                                            );
                                        }
                                        if (lower.includes("mixed")) {
                                            return (
                                                <span className="text-xs px-2 py-0.5 rounded-full font-bold border bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30">
                                                    Mixed
                                                </span>
                                            );
                                        }
                                        return null;
                                    })()}
                                </div>
                                <p className="text-muted-foreground">
                                    {concluded
                                        ? 'This event has concluded. Tournament results remain viewable.'
                                        : `Add ${participantPlural.toLowerCase()}, generate fair fixtures, schedule games, and record live scores.`}
                                </p>
                            </div>

                        <div className="flex flex-wrap items-center gap-2 sm:flex-row">
                            <span className="text-xs text-muted-foreground"><GamesStartSummary event={event} /></span>
                            <OfficialRulesModal
                                sportType={sportEvent.sport_type}
                                points={sportEvent.effective_placement_points}
                            />
                            {sports.data.length > 1 && (
                                <Select
                                    value={String(sportEvent.id)}
                                    onValueChange={switchSport}
                                >
                                    <SelectTrigger className="w-full sm:w-64">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {sports.data.map((sport) => {
                                            const lower = sport.sport_type.toLowerCase();
                                            const isWomen = lower.includes("women's") || lower.includes("women");
                                            const isMen = !isWomen && (lower.includes("men's") || lower.includes("men"));
                                            const isMixed = lower.includes("mixed");

                                            return (
                                                <SelectItem
                                                    key={sport.id}
                                                    value={String(sport.id)}
                                                >
                                                    <div className="flex items-center justify-between w-full gap-2">
                                                        <span className="truncate">{sport.sport_type}</span>
                                                        {isWomen && (
                                                            <span className="text-[9px] px-1.5 py-0.5 rounded font-bold border shrink-0 bg-rose-500/10 text-rose-500 border-rose-500/30">
                                                                Women's
                                                            </span>
                                                        )}
                                                        {isMen && (
                                                            <span className="text-[9px] px-1.5 py-0.5 rounded font-bold border shrink-0 bg-blue-500/10 text-blue-500 border-blue-500/30">
                                                                Men's
                                                            </span>
                                                        )}
                                                        {isMixed && (
                                                            <span className="text-[9px] px-1.5 py-0.5 rounded font-bold border shrink-0 bg-purple-500/10 text-purple-500 border-purple-500/30">
                                                                Mixed
                                                            </span>
                                                        )}
                                                    </div>
                                                </SelectItem>
                                            );
                                        })}
                                    </SelectContent>
                                </Select>
                            )}

                            {manualFixtureSetups.length > 0 && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setManualMatchupDrafts(manualFixtureSetups)}
                                    disabled={fixtureForm.processing || playoffForm.processing}
                                >
                                    <PencilLine className="size-4" />
                                    Set matchups manually
                                </Button>
                            )}
                            {canGenerateFixtures && (
                                <Button
                                    type="button"
                                    onClick={() =>
                                        runFixtureGeneration(replacesFixtures)
                                    }
                                    disabled={fixtureForm.processing}
                                >
                                    {replacesFixtures ? (
                                        <RotateCcw className="size-4" />
                                    ) : (
                                        <LayoutGrid className="size-4" />
                                    )}
                                    {usesRosterLock
                                        ? replacesFixtures
                                            ? 'Regenerate brackets'
                                            : 'Generate brackets'
                                        : hasFixtures
                                          ? 'Regenerate matchups'
                                          : 'Generate matchups'}
                                </Button>
                            )}
                            {canGeneratePlayoffs && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={runPlayoffGeneration}
                                    disabled={playoffForm.processing}
                                >
                                    <GitBranch className="size-4" />
                                    Generate playoffs
                                </Button>
                            )}
                        </div>
                    </div>

                    <InputError
                        message={
                            (
                                fixtureForm.errors as Record<
                                    string,
                                    string | undefined
                                >
                            ).fixtures
                        }
                    />
                    <InputError
                        message={
                            (
                                playoffForm.errors as Record<
                                    string,
                                    string | undefined
                                >
                            ).playoffs
                        }
                    />

                    {hasConfiguredPlayoffs &&
                        hasFixtures &&
                        !playoffsGenerated &&
                        !canGeneratePlayoffs && (
                            <Card className="border-dashed">
                                <CardContent className="py-4 text-sm text-muted-foreground">
                                    {qualification?.blockers[0] ??
                                        (sportEvent.qualification_finalized_at
                                            ? 'Generate the finalized playoff bracket when ready.'
                                            : `Review and finalize the Top ${sportEvent.playoff_qualifiers} qualifiers in Standings before generating playoffs.`)}
                                </CardContent>
                            </Card>
                        )}

                    {!canGenerateFixtures && !usesAthleticsResults && teams.data.length < 2 && (
                        <Card className="border-dashed">
                            <CardContent className="py-4 text-sm text-muted-foreground">
                                Add at least two{' '}
                                {participantPlural.toLowerCase()} to enable
                                automatic fixture generation.
                            </CardContent>
                        </Card>
                    )}

                    {isSubpointSport && !usesAthleticsResults && divisions && divisions.length > 0 && (
                        <div className="flex flex-col gap-3 rounded-2xl border bg-card/60 p-4 shadow-xs backdrop-blur-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Layers className="size-4 text-primary" />
                                    <span className="text-sm font-semibold">
                                        {sportEvent.sport_type.toLowerCase().includes('athletics') ? 'Events & Disciplines' : 'Weight Divisions'}
                                    </span>
                                    <Badge variant="outline" className="text-xs">
                                        {divisions.length} {sportEvent.sport_type.toLowerCase().includes('athletics') ? 'Disciplines' : 'Divisions'}
                                    </Badge>
                                </div>
                                {canGenerateFixtures && (!usesRosterLock || (selectedDivision !== 'all' && generatableDivisions.includes(selectedDivision))) && (
                                    <div className="flex items-center gap-2">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => runFixtureGeneration(
                                                usesRosterLock ? selectedDivisionHasMatches : hasFixtures,
                                                selectedDivision === 'all' ? null : selectedDivision,
                                            )}
                                            disabled={fixtureForm.processing}
                                            className="text-xs h-8 gap-1.5"
                                        >
                                            <RotateCcw className="size-3.5" />
                                            {selectedDivision === 'all'
                                                ? (sportEvent.sport_type.toLowerCase().includes('athletics') ? 'Regenerate All Disciplines' : 'Regenerate All Divisions')
                                                : `${usesRosterLock && !selectedDivisionHasMatches ? 'Generate' : 'Regenerate'} ${selectedDivision}`}
                                        </Button>
                                    </div>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setSelectedDivision('all')}
                                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                                        selectedDivision === 'all'
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
                                    }`}
                                >
                                    {sportEvent.sport_type.toLowerCase().includes('athletics') ? 'All Events' : 'All Divisions'}
                                    {matches.data.length > 0 ? ` (${matches.data.length})` : ''}
                                </button>
                                {divisions.map((div) => {
                                    const divMatches = matches.data.filter(
                                        (m) => (m.division ?? m.score_details?.division ?? m.score_details?.discipline) === div,
                                    );
                                    const completedCount = divMatches.filter((m) => m.status === 'completed').length;

                                    return (
                                        <button
                                            key={div}
                                            type="button"
                                            onClick={() => setSelectedDivision(div)}
                                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                                                selectedDivision === div
                                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                                    : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
                                            }`}
                                        >
                                            <span>{div}</span>
                                            {usesRosterLock && div in lockedDisciplines && (
                                                <Lock className="size-3" />
                                            )}
                                            {divMatches.length > 0 && (
                                                <span
                                                    className={`text-[10px] px-1 py-0.2 rounded-full ${
                                                        selectedDivision === div
                                                            ? 'bg-primary-foreground/20 text-primary-foreground'
                                                            : 'bg-muted text-muted-foreground'
                                                    }`}
                                                >
                                                    {completedCount}/{divMatches.length}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                            {usesRosterLock && selectedDivision !== 'all' && !(selectedDivision in lockedDisciplines) && (
                                <p className="text-xs text-muted-foreground">
                                    Lock the {selectedDivision} roster on the Roster tab to generate its bracket.
                                </p>
                            )}
                        </div>
                    )}

                    <Tabs
                        value={activeTab}
                        onValueChange={(value) =>
                            setActiveTab(value as TournamentTab)
                        }
                    >
                        <TabsList className="h-auto w-full justify-start overflow-x-auto">
                            <TabsTrigger value="participants">
                                <Users className="size-4" />{' '}
                                {usesRosterLock ? 'Roster' : participantPlural}
                            </TabsTrigger>
                            {usesAthleticsResults && (
                                <TabsTrigger value="results">
                                    <Timer className="size-4" /> Results
                                </TabsTrigger>
                            )}
                            {usesAthleticsResults ? null : (
                                <>
                                    <TabsTrigger value="schedule">
                                        <CalendarClock className="size-4" />{' '}
                                        Schedule
                                    </TabsTrigger>
                                    <TabsTrigger value="live">
                                        <Radio className="size-4" /> Live
                                        Scores
                                    </TabsTrigger>
                                </>
                            )}
                            {isRoundRobin && (
                                <TabsTrigger value="standings">
                                    <TableProperties className="size-4" />{' '}
                                    Standings
                                </TabsTrigger>
                            )}
                            {showBracket && (
                                <TabsTrigger value="bracket">
                                    <GitBranch className="size-4" /> Bracket
                                </TabsTrigger>
                            )}
                            {isSubpointSport && (
                                <TabsTrigger value="subpoints">
                                    <Scale className="size-4" /> Sub-points Leaderboard
                                </TabsTrigger>
                            )}
                            <TabsTrigger value="rankings">
                                <ListOrdered className="size-4" /> Rankings
                            </TabsTrigger>
                            {overallDepartmentStandings &&
                                overallDepartmentStandings.departments?.length >
                                    1 && (
                                    <TabsTrigger value="overall">
                                        <Trophy className="size-4" /> Overall
                                        Tally
                                    </TabsTrigger>
                                )}
                        </TabsList>

                        <TabsContent value="participants" className="mt-6">
                            <ErrorBoundary fallbackTitle="Participants Error">
                                {usesRosterLock && (
                                    <div className="mb-4 space-y-3">
                                        {usesAthleticsResults && (
                                        <div className="flex flex-wrap gap-1.5">
                                            {['all', ...divisions].map((div) => (
                                                <button
                                                    key={div}
                                                    type="button"
                                                    onClick={() => setSelectedDivision(div)}
                                                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                                                        selectedDivision === div
                                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                                            : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
                                                    }`}
                                                >
                                                    {div === 'all' ? `All Events (${teams.data.length})` : div}
                                                    {div in lockedDisciplines && <Lock className="ml-1 inline size-3" />}
                                                </button>
                                            ))}
                                        </div>
                                        )}
                                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 px-4 py-3">
                                            <p className="text-xs text-muted-foreground">
                                                {selectedDivision === 'all'
                                                    ? `${Object.keys(lockedDisciplines).length} of ${divisions.length} ${lockNoun} locked. Pick one to lock it on its own, or lock everything that has athletes.`
                                                    : selectedDivision in lockedDisciplines
                                                        ? `${selectedDivision} is locked. ${usesAthleticsResults ? 'Its athletes are listed in Results.' : 'Its bracket can now be generated.'} Withdrawals are still allowed.`
                                                        : `Add every ${selectedDivision} athlete, then lock this ${usesAthleticsResults ? 'category to start recording its results' : 'weight class to generate its bracket'}.`}
                                            </p>
                                            {!concluded && (
                                                selectedDivision !== 'all' && selectedDivision in lockedDisciplines ? (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={rosterProcessing}
                                                        onClick={() => submitRosterLock(false, selectedDivision)}
                                                    >
                                                        <LockOpen className="size-4" />
                                                        Unlock {selectedDivision}
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        disabled={rosterProcessing}
                                                        onClick={() => {
                                                            setRosterError(null);
                                                            setLockTarget(selectedDivision === 'all' ? null : selectedDivision);
                                                            setConfirmLockRoster(true);
                                                        }}
                                                    >
                                                        <Lock className="size-4" />
                                                        {selectedDivision === 'all' ? `Lock all ${lockNoun}` : `Lock ${selectedDivision}`}
                                                    </Button>
                                                )
                                            )}
                                        </div>
                                        <InputError message={rosterError ?? undefined} />
                                    </div>
                                )}
                                <ParticipantManager
                                    eventId={event.id}
                                    sportEventId={sportEvent.id!}
                                    sportType={sportEvent.sport_type}
                                    format={sportEvent.format}
                                    participants={teams.data}
                                    registeredStudents={registeredStudents}
                                    departmentOptions={departmentOptions}
                                    showDepartmentField={showDepartmentField}
                                    readOnly={concluded}
                                    lockedDisciplines={usesRosterLock ? Object.keys(lockedDisciplines) : []}
                                    declaredTeams={declaredTeams}
                                    templateLimits={templateLimits}
                                    divisions={divisions}
                                    activeDivision={selectedDivision}
                                    onSelectDivision={setSelectedDivision}
                                />
                            </ErrorBoundary>
                        </TabsContent>

                        {usesAthleticsResults && (
                            <TabsContent value="results" className="mt-6">
                                <ErrorBoundary fallbackTitle="Athletics Results Error">
                                    <AthleticsResultsPanel
                                        eventId={event.id}
                                        sportEventId={sportEvent.id!}
                                        teams={teams.data}
                                        disciplines={athleticsDisciplines}
                                        playoffDiscipline={athleticsPlayoffDiscipline}
                                        results={athleticsResults}
                                        standings={subpointStandings}
                                        lockedDisciplines={lockedDisciplines}
                                        onGoToRoster={(discipline) => {
                                            setSelectedDivision(discipline);
                                            setActiveTab('participants');
                                        }}
                                        readOnly={concluded}
                                    />
                                </ErrorBoundary>
                            </TabsContent>
                        )}

                        <TabsContent value="schedule" className="mt-6">
                            <FixtureSchedule
                                eventId={event.id}
                                sportEventId={sportEvent.id!}
                                participantLabel={participantLabel}
                                participants={teams.data}
                                matches={filteredMatches}
                                defaultVenue={sportEvent.sport_venue}
                                matchDurationMinutes={
                                    sportEvent.match_duration_minutes
                                }
                                minimumRestMinutes={
                                    sportEvent.minimum_rest_minutes
                                }
                                scheduleStartTime={
                                    sportEvent.schedule_start_time
                                }
                                scheduleEndTime={sportEvent.schedule_end_time}
                                scheduleVenues={sportEvent.schedule_venues}
                                gamesStartDate={event.effective_games_start_date}
                                readOnly={concluded}
                            />
                        </TabsContent>

                        <TabsContent value="live" className="mt-6">
                            <ErrorBoundary fallbackTitle="Live Scores Error">
                                <LiveScorePanel
                                    eventId={event.id}
                                    sportEventId={sportEvent.id!}
                                    matches={filteredMatches}
                                    sportType={sportEvent.sport_type}
                                    format={sportEvent.format}
                                    readOnly={concluded}
                                />
                            </ErrorBoundary>
                        </TabsContent>

                        {isRoundRobin && (
                            <TabsContent value="standings" className="mt-6">
                                <StandingsTable
                                    standings={standings}
                                    sportType={sportEvent.sport_type}
                                    participantLabel={participantLabel}
                                    eventId={event.id}
                                    sportEventId={sportEvent.id}
                                    qualification={qualification}
                                    qualificationFinalized={Boolean(
                                        sportEvent.qualification_finalized_at,
                                    )}
                                    readOnly={concluded}
                                />
                            </TabsContent>
                        )}

                        {showBracket && (
                            <TabsContent value="bracket" className="mt-6">
                                {isSubpointSport && selectedDivision === 'all' ? (
                                    <div className="space-y-8">
                                        {divisions.map((div) => {
                                            const divMatches = matches.data.filter(
                                                (m) =>
                                                    (m.division ??
                                                        m.score_details?.division ??
                                                        m.score_details?.discipline) === div,
                                            );
                                            if (divMatches.length === 0) return null;
                                            return (
                                                <div
                                                    key={div}
                                                    className="space-y-3 rounded-2xl border border-border/60 bg-card/40 p-5 shadow-xs"
                                                >
                                                    <div className="flex items-center justify-between border-b pb-3">
                                                        <div className="flex items-center gap-2">
                                                            <Badge
                                                                variant="outline"
                                                                className="font-bold text-sm bg-primary/10 text-primary border-primary/20"
                                                            >
                                                                {div}
                                                            </Badge>
                                                            <span className="text-xs text-muted-foreground">
                                                                {
                                                                    divMatches.filter(
                                                                        (m) => m.status === 'completed',
                                                                    ).length
                                                                }
                                                                /{divMatches.length} matches completed
                                                            </span>
                                                        </div>
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            onClick={() => setSelectedDivision(div)}
                                                            className="text-xs h-7"
                                                        >
                                                            Focus division &rarr;
                                                        </Button>
                                                    </div>
                                                    <EliminationBracket
                                                        matches={divMatches}
                                                        champion={null}
                                                        onScore={
                                                            concluded
                                                                ? undefined
                                                                : () => setActiveTab('live')
                                                        }
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <EliminationBracket
                                        matches={filteredMatches}
                                        champion={isSubpointSport ? null : sportEvent.champion}
                                        onScore={
                                            concluded
                                                ? undefined
                                                : () => setActiveTab('live')
                                        }
                                    />
                                )}
                            </TabsContent>
                        )}

                        {isSubpointSport && (
                            <TabsContent value="subpoints" className="mt-6">
                                <SubpointLeaderboardCard
                                    subpointStandings={subpointStandings}
                                    sportType={sportEvent.sport_type}
                                    onSelectDivision={(div) => {
                                        setSelectedDivision(div);
                                        setActiveTab(
                                            usesAthleticsResults
                                                ? 'results'
                                                : 'bracket',
                                        );
                                    }}
                                />
                            </TabsContent>
                        )}

                        <TabsContent value="rankings" className="mt-6">
                            <SportRankingsTable key={sportEvent.id} sportName={sportEvent.sport_type} rankings={sportRankings} />
                        </TabsContent>

                        {overallDepartmentStandings &&
                            overallDepartmentStandings.departments?.length >
                                1 && (
                                <TabsContent value="overall" className="mt-6">
                                    <DepartmentStandingsCard
                                        standings={overallDepartmentStandings}
                                    />
                                </TabsContent>
                            )}
                    </Tabs>

                    <Button variant="ghost" asChild>
                        <Link href={tournamentIndex.url(event.id)}>
                            <Activity className="size-4" /> Back to tournament
                            sports
                        </Link>
                    </Button>
                </div>

                {/* Modal: Confirm Lock Roster */}
                <Dialog open={confirmLockRoster} onOpenChange={setConfirmLockRoster}>
                    <DialogContent className="sm:max-w-md rounded-2xl">
                        <DialogHeader>
                            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <Lock className="h-6 w-6" />
                            </div>
                            <DialogTitle className="text-center text-lg">{lockTarget ? `Lock the ${lockTarget} roster?` : `Lock all ${lockNoun}?`}</DialogTitle>
                            <DialogDescription className="text-center text-sm">
                                {lockTarget
                                    ? `Athletes can no longer be added, edited or removed in ${lockTarget}, and ${usesAthleticsResults ? 'they will appear in its Results' : 'its bracket can be generated'}.`
                                    : `Every ${lockNoun === 'categories' ? 'category' : 'weight class'} that has athletes will be locked. Empty ones are skipped.`}{' '}
                                {usesAthleticsResults
                                    ? 'A category can be unlocked only until its first result is saved.'
                                    : 'A weight class can be unlocked only until its first match is scored.'}
                            </DialogDescription>
                        </DialogHeader>
                        <InputError message={rosterError ?? undefined} />
                        <DialogFooter className="mt-4 gap-2 sm:justify-center">
                            <Button variant="outline" onClick={() => setConfirmLockRoster(false)} className="rounded-xl">
                                Cancel
                            </Button>
                            <Button onClick={() => submitRosterLock(true, lockTarget)} disabled={rosterProcessing} className="rounded-xl gap-2">
                                <Lock className="size-4" />
                                {lockTarget ? 'Lock category' : 'Lock all'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {manualMatchupDrafts && (
                    <ManualMatchupDialog
                        setups={manualMatchupDrafts}
                        selectedDivision={selectedDivision}
                        sportRoute={sportRoute}
                        teams={teams.data}
                        participantLabel={participantLabel}
                        onClose={() => setManualMatchupDrafts(null)}
                        onSaved={(setup) => {
                            setManualMatchupDrafts(null);
                            setSelectedDivision(setup.division ?? 'all');
                            setActiveTab(setup.format === 'round_robin' ? 'schedule' : 'bracket');
                        }}
                    />
                )}

                {/* Modal: Confirm Generate/Regenerate Matchups */}
                <Dialog
                    open={pendingFixtureAction !== null}
                    onOpenChange={(open) => {
                        if (!open) {
                            setPendingFixtureAction(null);
                        }
                    }}
                >
                    <DialogContent className="sm:max-w-md rounded-2xl">
                        <DialogHeader>
                            <div
                                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full mb-2 ${
                                    pendingFixtureAction?.replace
                                        ? 'bg-amber-500/10 text-amber-500'
                                        : 'bg-primary/10 text-primary'
                                }`}
                            >
                                {pendingFixtureAction?.replace ? (
                                    <AlertTriangle className="h-6 w-6" />
                                ) : (
                                    <LayoutGrid className="h-6 w-6" />
                                )}
                            </div>
                            <DialogTitle className="text-center text-lg">
                                {pendingFixtureAction?.replace
                                    ? usesRosterLock
                                        ? 'Regenerate Brackets?'
                                        : 'Regenerate Matchups?'
                                    : usesRosterLock
                                      ? 'Generate Brackets?'
                                      : 'Generate Matchups?'}
                            </DialogTitle>
                            <DialogDescription className="text-center text-sm">
                                {pendingFixtureAction?.replace ? (
                                    <>
                                        Replace the untouched initial fixtures for{' '}
                                        <span className="font-semibold text-foreground">
                                            {sportEvent.sport_type}
                                            {pendingFixtureAction.targetDivision
                                                ? ` (${pendingFixtureAction.targetDivision})`
                                                : ''}
                                        </span>
                                        ? This will overwrite the existing schedule.
                                    </>
                                ) : (
                                    <>
                                        Generate official matchups and tournament fixtures for{' '}
                                        <span className="font-semibold text-foreground">
                                            {sportEvent.sport_type}
                                            {pendingFixtureAction?.targetDivision
                                                ? ` (${pendingFixtureAction.targetDivision})`
                                                : ''}
                                        </span>
                                        ? Participating teams and athletes will be seeded and scheduled into their matches.
                                    </>
                                )}
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter className="sm:justify-center gap-2 mt-4">
                            <Button
                                variant="outline"
                                onClick={() => setPendingFixtureAction(null)}
                                className="rounded-xl cursor-pointer"
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleConfirmFixtureGeneration}
                                disabled={fixtureForm.processing}
                                className={`rounded-xl gap-2 cursor-pointer ${
                                    pendingFixtureAction?.replace
                                        ? 'bg-amber-600 hover:bg-amber-700 text-white'
                                        : ''
                                }`}
                            >
                                {pendingFixtureAction?.replace ? (
                                    <RotateCcw className="size-4" />
                                ) : (
                                    <LayoutGrid className="size-4" />
                                )}
                                {pendingFixtureAction?.replace
                                    ? usesRosterLock
                                        ? 'Regenerate Brackets'
                                        : 'Regenerate Matchups'
                                    : usesRosterLock
                                      ? 'Generate Brackets'
                                      : 'Generate Matchups'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
            </CompetitionLiveRegion>
        </AppLayout>
    );
}
