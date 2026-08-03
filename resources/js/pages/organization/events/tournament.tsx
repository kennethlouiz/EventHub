import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Activity,
    Calendar,
    LayoutGrid,
    Plus,
    Trash2,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { index as eventsIndex, show } from '@/actions/App/Http/Controllers/Organization/EventController';
import {
    destroy as destroyMatch,
    store as storeMatch,
    update as updateMatch,
} from '@/actions/App/Http/Controllers/Organization/SportMatchController';
import {
    destroy as destroyTeam,
    store as storeTeam,
    update as updateTeam,
} from '@/actions/App/Http/Controllers/Organization/SportTeamController';
import {
    generateFixtures,
    index as tournamentIndex,
    show as tournamentShow,
} from '@/actions/App/Http/Controllers/Organization/TournamentController';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import type {
    BreadcrumbItem,
    EventResource,
    SportEventResource,
    SportMatchResource,
    SportMatchStatus,
    SportStandingRow,
    SportTeamResource,
} from '@/types';

interface TournamentPageProps {
    event: { data: EventResource };
    sportEvent: { data: SportEventResource };
    sports: { data: SportEventResource[] };
    teams: { data: SportTeamResource[] };
    matches: { data: SportMatchResource[] };
    standings: SportStandingRow[];
    matchStatuses: SportMatchStatus[];
    canGenerateFixtures: boolean;
}

function formatMatchWhen(iso: string | null): string {
    if (!iso) {
        return 'Unscheduled';
    }

    return new Date(iso).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

export default function TournamentPage({
    event: eventProp,
    sportEvent: sportEventProp,
    sports,
    teams,
    matches,
    standings,
    matchStatuses,
    canGenerateFixtures,
}: TournamentPageProps) {
    const event = eventProp.data;
    const sportEvent = sportEventProp.data;
    const sportRoute = { event: event.id, sportEvent: sportEvent.id! };
    const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
    const [scoringMatchId, setScoringMatchId] = useState<number | null>(null);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: show.url(event.id) },
        { title: 'Tournament', href: tournamentIndex.url(event.id) },
        { title: sportEvent.sport_type, href: tournamentShow.url(sportRoute) },
    ];

    const teamForm = useForm({
        name: '',
        department: '',
        seed: '',
    });

    const matchForm = useForm({
        home_team_id: '',
        away_team_id: '',
        round: '1',
        scheduled_at: '',
        venue: '',
        status: 'scheduled' as string,
    });

    const scoreForm = useForm({
        home_score: '',
        away_score: '',
        status: 'completed' as string,
    });

    const matchesByRound = useMemo(() => {
        const grouped = new Map<number, SportMatchResource[]>();
        for (const match of matches.data) {
            const list = grouped.get(match.round) ?? [];
            list.push(match);
            grouped.set(match.round, list);
        }

        return Array.from(grouped.entries()).sort(([a], [b]) => a - b);
    }, [matches.data]);

    const resetTeamForm = () => {
        setEditingTeamId(null);
        teamForm.setData({ name: '', department: '', seed: '' });
        teamForm.clearErrors();
    };

    const submitTeam = (e: React.FormEvent) => {
        e.preventDefault();

        const payload = {
            name: teamForm.data.name,
            department: teamForm.data.department || null,
            seed: teamForm.data.seed ? Number(teamForm.data.seed) : null,
        };

        if (editingTeamId) {
            teamForm.transform(() => payload);
            teamForm.patch(updateTeam.url({ ...sportRoute, team: editingTeamId }), {
                preserveScroll: true,
                onSuccess: () => resetTeamForm(),
            });
            return;
        }

        teamForm.transform(() => payload);
        teamForm.post(storeTeam.url(sportRoute), {
            preserveScroll: true,
            onSuccess: () => resetTeamForm(),
        });
    };

    const startEditTeam = (team: SportTeamResource) => {
        setEditingTeamId(team.id);
        teamForm.setData({
            name: team.name,
            department: team.department ?? '',
            seed: team.seed != null ? String(team.seed) : '',
        });
    };

    const submitMatch = (e: React.FormEvent) => {
        e.preventDefault();

        matchForm.transform((data) => ({
            home_team_id: data.home_team_id ? Number(data.home_team_id) : null,
            away_team_id: data.away_team_id ? Number(data.away_team_id) : null,
            round: Number(data.round || 1),
            scheduled_at: data.scheduled_at || null,
            venue: data.venue || null,
            status: data.status,
        }));

        matchForm.post(storeMatch.url(sportRoute), {
            preserveScroll: true,
            onSuccess: () => {
                matchForm.reset();
                matchForm.setData('status', 'scheduled');
                matchForm.setData('round', '1');
            },
        });
    };

    const openScore = (match: SportMatchResource) => {
        setScoringMatchId(match.id);
        scoreForm.setData({
            home_score: match.home_score != null ? String(match.home_score) : '',
            away_score: match.away_score != null ? String(match.away_score) : '',
            status: match.status === 'completed' ? 'completed' : 'completed',
        });
    };

    const submitScore = (e: React.FormEvent) => {
        e.preventDefault();
        if (!scoringMatchId) {
            return;
        }

        scoreForm.transform((data) => ({
            home_score: data.home_score === '' ? null : Number(data.home_score),
            away_score: data.away_score === '' ? null : Number(data.away_score),
            status: data.status,
        }));

        scoreForm.patch(updateMatch.url({ ...sportRoute, match: scoringMatchId }), {
            preserveScroll: true,
            onSuccess: () => {
                setScoringMatchId(null);
                scoreForm.reset();
            },
        });
    };

    const runGenerateFixtures = (replace = false) => {
        router.post(
            generateFixtures.url(sportRoute),
            { replace },
            { preserveScroll: true },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.title} · ${sportEvent.sport_type}`} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                            <h3 className="text-lg font-semibold tracking-tight">
                                {sportEvent.sport_type} Tournament
                            </h3>
                            <p className="text-sm text-muted-foreground">
                                {sportEvent.format} ·{' '}
                                {(sportEvent.bracket_format || 'none').replaceAll('_', ' ')} · {teams.data.length}{' '}
                                teams · {matches.data.length} matches
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {sports.data.length > 1 && (
                                <Select
                                    value={String(sportEvent.id)}
                                    onValueChange={(value) =>
                                        router.visit(
                                            tournamentShow.url({
                                                event: event.id,
                                                sportEvent: Number(value),
                                            }),
                                        )
                                    }
                                >
                                    <SelectTrigger className="w-[180px]">
                                        <SelectValue placeholder="Switch sport" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {sports.data.map((sport) => (
                                            <SelectItem key={sport.id} value={String(sport.id)}>
                                                {sport.sport_type}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                            {canGenerateFixtures && (
                                <>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => runGenerateFixtures(false)}
                                    >
                                        Generate fixtures
                                    </Button>
                                    {matches.data.length > 0 && (
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => {
                                                if (confirm('Replace all existing matches?')) {
                                                    runGenerateFixtures(true);
                                                }
                                            }}
                                        >
                                            Regenerate
                                        </Button>
                                    )}
                                </>
                            )}
                        </div>
                    </div>

                    <Tabs defaultValue="teams" className="w-full">
                        <TabsList className="mb-6 grid h-auto w-full grid-cols-2 rounded-xl bg-muted/50 p-1 md:grid-cols-4">
                            <TabsTrigger value="teams" className="gap-2 rounded-lg py-2.5">
                                <Users className="h-4 w-4" /> Teams
                            </TabsTrigger>
                            <TabsTrigger value="scheduling" className="gap-2 rounded-lg py-2.5">
                                <Calendar className="h-4 w-4" /> Scheduling
                            </TabsTrigger>
                            <TabsTrigger value="brackets" className="gap-2 rounded-lg py-2.5">
                                <LayoutGrid className="h-4 w-4" /> Brackets
                            </TabsTrigger>
                            <TabsTrigger value="results" className="gap-2 rounded-lg py-2.5">
                                <Activity className="h-4 w-4" /> Results
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="teams" className="mt-0 space-y-6">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">
                                        {editingTeamId ? 'Edit team' : 'Add team'}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <form onSubmit={submitTeam} className="grid gap-4 md:grid-cols-4">
                                        <div className="space-y-2 md:col-span-2">
                                            <Label htmlFor="team-name">Name</Label>
                                            <Input
                                                id="team-name"
                                                value={teamForm.data.name}
                                                onChange={(e) => teamForm.setData('name', e.target.value)}
                                                placeholder="CCS Tech Titans"
                                            />
                                            <InputError message={teamForm.errors.name} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="team-dept">Department</Label>
                                            <Input
                                                id="team-dept"
                                                value={teamForm.data.department}
                                                onChange={(e) => teamForm.setData('department', e.target.value)}
                                                placeholder="CCS"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="team-seed">Seed</Label>
                                            <Input
                                                id="team-seed"
                                                type="number"
                                                min={1}
                                                value={teamForm.data.seed}
                                                onChange={(e) => teamForm.setData('seed', e.target.value)}
                                                placeholder="1"
                                            />
                                        </div>
                                        <div className="flex gap-2 md:col-span-4">
                                            <Button type="submit" disabled={teamForm.processing}>
                                                <Plus className="mr-1 h-4 w-4" />
                                                {editingTeamId ? 'Save team' : 'Add team'}
                                            </Button>
                                            {editingTeamId && (
                                                <Button type="button" variant="outline" onClick={resetTeamForm}>
                                                    Cancel
                                                </Button>
                                            )}
                                        </div>
                                    </form>
                                </CardContent>
                            </Card>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                                {teams.data.map((team) => (
                                    <Card key={team.id} className="border-sidebar-border/50">
                                        <CardContent className="space-y-3 p-5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <p className="font-semibold">{team.name}</p>
                                                    <p className="text-sm text-muted-foreground">
                                                        {team.department || 'No department'}
                                                        {team.seed != null ? ` · Seed ${team.seed}` : ''}
                                                    </p>
                                                </div>
                                                <Badge variant="outline">{team.members_count ?? 0} members</Badge>
                                            </div>
                                            <div className="flex gap-2">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => startEditTeam(team)}
                                                >
                                                    Edit
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    className="text-destructive"
                                                    onClick={() =>
                                                        router.delete(
                                                            destroyTeam.url({ ...sportRoute, team: team.id }),
                                                            { preserveScroll: true },
                                                        )
                                                    }
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                                {teams.data.length === 0 && (
                                    <p className="text-sm text-muted-foreground md:col-span-3">
                                        No teams yet. Add free-form team names to get started.
                                    </p>
                                )}
                            </div>
                        </TabsContent>

                        <TabsContent value="scheduling" className="mt-0 space-y-6">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">Schedule a match</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <form onSubmit={submitMatch} className="grid gap-4 md:grid-cols-2">
                                        <div className="space-y-2">
                                            <Label>Home team</Label>
                                            <Select
                                                value={matchForm.data.home_team_id}
                                                onValueChange={(value) => matchForm.setData('home_team_id', value)}
                                            >
                                                <SelectTrigger className="w-full">
                                                    <SelectValue placeholder="Select team" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {teams.data.map((team) => (
                                                        <SelectItem key={team.id} value={String(team.id)}>
                                                            {team.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError message={matchForm.errors.home_team_id} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Away team</Label>
                                            <Select
                                                value={matchForm.data.away_team_id}
                                                onValueChange={(value) => matchForm.setData('away_team_id', value)}
                                            >
                                                <SelectTrigger className="w-full">
                                                    <SelectValue placeholder="Select team" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {teams.data.map((team) => (
                                                        <SelectItem key={team.id} value={String(team.id)}>
                                                            {team.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError message={matchForm.errors.away_team_id} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Date & time</Label>
                                            <DateTimePicker
                                                value={matchForm.data.scheduled_at}
                                                onChange={(value) => matchForm.setData('scheduled_at', value)}
                                                placeholder="Select match date and time"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Venue</Label>
                                            <Input
                                                value={matchForm.data.venue}
                                                onChange={(e) => matchForm.setData('venue', e.target.value)}
                                                placeholder="Court A"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Round</Label>
                                            <Input
                                                type="number"
                                                min={1}
                                                value={matchForm.data.round}
                                                onChange={(e) => matchForm.setData('round', e.target.value)}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Status</Label>
                                            <Select
                                                value={matchForm.data.status}
                                                onValueChange={(value) => matchForm.setData('status', value)}
                                            >
                                                <SelectTrigger className="w-full">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {matchStatuses.map((status) => (
                                                        <SelectItem key={status} value={status}>
                                                            {status.replaceAll('_', ' ')}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="md:col-span-2">
                                            <Button type="submit" disabled={matchForm.processing}>
                                                Add match
                                            </Button>
                                        </div>
                                    </form>
                                </CardContent>
                            </Card>

                            <div className="overflow-hidden rounded-xl border border-sidebar-border/70">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Round</TableHead>
                                            <TableHead>Matchup</TableHead>
                                            <TableHead>When</TableHead>
                                            <TableHead>Venue</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead />
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {matches.data.map((match) => (
                                            <TableRow key={match.id}>
                                                <TableCell>{match.round}</TableCell>
                                                <TableCell>
                                                    {match.home_team?.name ?? 'TBD'} vs {match.away_team?.name ?? 'TBD'}
                                                </TableCell>
                                                <TableCell>{formatMatchWhen(match.scheduled_at)}</TableCell>
                                                <TableCell>{match.venue || '—'}</TableCell>
                                                <TableCell className="capitalize">
                                                    {match.status.replaceAll('_', ' ')}
                                                </TableCell>
                                                <TableCell>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        className="text-destructive"
                                                        onClick={() =>
                                                            router.delete(
                                                                destroyMatch.url({
                                                                    ...sportRoute,
                                                                    match: match.id,
                                                                }),
                                                                { preserveScroll: true },
                                                            )
                                                        }
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                        {matches.data.length === 0 && (
                                            <TableRow>
                                                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                                                    No matches scheduled yet.
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </TabsContent>

                        <TabsContent value="brackets" className="mt-0 space-y-6">
                            {sportEvent.bracket_format === 'round_robin' ? (
                                <div className="overflow-hidden rounded-xl border border-sidebar-border/70">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Team</TableHead>
                                                <TableHead>P</TableHead>
                                                <TableHead>W</TableHead>
                                                <TableHead>D</TableHead>
                                                <TableHead>L</TableHead>
                                                <TableHead>PF</TableHead>
                                                <TableHead>PA</TableHead>
                                                <TableHead>Diff</TableHead>
                                                <TableHead>Pts</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {standings.map((row) => (
                                                <TableRow key={row.team_id}>
                                                    <TableCell className="font-medium">{row.team_name}</TableCell>
                                                    <TableCell>{row.played}</TableCell>
                                                    <TableCell>{row.wins}</TableCell>
                                                    <TableCell>{row.draws}</TableCell>
                                                    <TableCell>{row.losses}</TableCell>
                                                    <TableCell>{row.points_for}</TableCell>
                                                    <TableCell>{row.points_against}</TableCell>
                                                    <TableCell>{row.point_diff}</TableCell>
                                                    <TableCell className="font-bold">{row.points}</TableCell>
                                                </TableRow>
                                            ))}
                                            {standings.length === 0 && (
                                                <TableRow>
                                                    <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">
                                                        Standings appear after completed matches.
                                                    </TableCell>
                                                </TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    {matchesByRound.map(([round, roundMatches]) => (
                                        <div key={round} className="space-y-3">
                                            <h4 className="font-semibold">Round {round}</h4>
                                            <div className="grid gap-3 md:grid-cols-2">
                                                {roundMatches.map((match) => (
                                                    <Card key={match.id} className="border-sidebar-border/50">
                                                        <CardContent className="flex items-center justify-between gap-3 p-4">
                                                            <div className="min-w-0 space-y-1">
                                                                <p className="truncate font-medium">
                                                                    {match.home_team?.name ?? 'TBD'}
                                                                    {match.winner_team_id === match.home_team_id && (
                                                                        <Badge className="ml-2" variant="default">
                                                                            W
                                                                        </Badge>
                                                                    )}
                                                                </p>
                                                                <p className="truncate font-medium">
                                                                    {match.away_team?.name ?? 'TBD'}
                                                                    {match.winner_team_id === match.away_team_id && (
                                                                        <Badge className="ml-2" variant="default">
                                                                            W
                                                                        </Badge>
                                                                    )}
                                                                </p>
                                                            </div>
                                                            <div className="text-right text-sm">
                                                                <p className="font-bold">
                                                                    {match.home_score ?? '—'} : {match.away_score ?? '—'}
                                                                </p>
                                                                <p className="capitalize text-muted-foreground">
                                                                    {match.status.replaceAll('_', ' ')}
                                                                </p>
                                                            </div>
                                                        </CardContent>
                                                    </Card>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                    {matchesByRound.length === 0 && (
                                        <p className="text-sm text-muted-foreground">
                                            Generate fixtures or schedule matches to see the bracket.
                                        </p>
                                    )}
                                </div>
                            )}
                        </TabsContent>

                        <TabsContent value="results" className="mt-0 space-y-6">
                            {scoringMatchId && (
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-base">Update score</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <form onSubmit={submitScore} className="grid gap-4 md:grid-cols-4">
                                            <div className="space-y-2">
                                                <Label>Home score</Label>
                                                <Input
                                                    type="number"
                                                    min={0}
                                                    value={scoreForm.data.home_score}
                                                    onChange={(e) => scoreForm.setData('home_score', e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label>Away score</Label>
                                                <Input
                                                    type="number"
                                                    min={0}
                                                    value={scoreForm.data.away_score}
                                                    onChange={(e) => scoreForm.setData('away_score', e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label>Status</Label>
                                                <Select
                                                    value={scoreForm.data.status}
                                                    onValueChange={(value) => scoreForm.setData('status', value)}
                                                >
                                                    <SelectTrigger className="w-full">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {matchStatuses.map((status) => (
                                                            <SelectItem key={status} value={status}>
                                                                {status.replaceAll('_', ' ')}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="flex items-end gap-2">
                                                <Button type="submit" disabled={scoreForm.processing}>
                                                    Save score
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => setScoringMatchId(null)}
                                                >
                                                    Cancel
                                                </Button>
                                            </div>
                                        </form>
                                    </CardContent>
                                </Card>
                            )}

                            <div className="space-y-3">
                                {matches.data.map((match) => (
                                    <Card key={match.id} className="border-sidebar-border/50">
                                        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                                            <div>
                                                <p className="font-medium">
                                                    {match.home_team?.name ?? 'TBD'} vs {match.away_team?.name ?? 'TBD'}
                                                </p>
                                                <p className="text-sm text-muted-foreground">
                                                    Round {match.round} · {formatMatchWhen(match.scheduled_at)}
                                                    {match.home_score != null && match.away_score != null
                                                        ? ` · ${match.home_score}-${match.away_score}`
                                                        : ''}
                                                </p>
                                            </div>
                                            <Button type="button" size="sm" variant="outline" onClick={() => openScore(match)}>
                                                Enter score
                                            </Button>
                                        </CardContent>
                                    </Card>
                                ))}
                                {matches.data.length === 0 && (
                                    <p className="text-sm text-muted-foreground">No matches to score yet.</p>
                                )}
                            </div>
                        </TabsContent>
                    </Tabs>
                </div>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
