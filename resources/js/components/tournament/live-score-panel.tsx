import { useCompetitionEditor } from '@/components/competition/competition-live-region';
import { router, useForm } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Flame, Layers, MapPin, Play, Radio, RotateCcw, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { update } from '@/actions/App/Http/Controllers/Organization/SportMatchController';
import { CompetitionTeamAvatar } from '@/components/competition/competition-team-avatar';
import InputError from '@/components/input-error';
import { isSdsTeamTie, isTeamTieDecided } from '@/components/tournament/scoring/badminton-team-tie-scorer';
import type { TeamTieScoreDetails } from '@/components/tournament/scoring/badminton-team-tie-scorer';
import { isMatchDecided } from '@/components/tournament/scoring/combat-rules';
import type { CombatScoreDetails } from '@/components/tournament/scoring/combat-rules';
import { SportScorer } from '@/components/tournament/scoring/sport-scorer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
    extractChessSidePoints,
    formatChessPoints,
    formatMatchSideScore,
    hasPendingChessBoards,
    isChessSport,
} from '@/lib/chess-scoring';
import type { SportEventFormat, SportMatchResource } from '@/types';

interface LiveScorePanelProps {
    eventId: number;
    sportEventId: number;
    matches: SportMatchResource[];
    sportType?: string | null;
    format?: SportEventFormat;
    readOnly?: boolean;
}

interface RoundGroup {
    key: string;
    phase: string;
    round: number;
    title: string;
    matches: SportMatchResource[];
    completedCount: number;
    liveCount: number;
    totalCount: number;
}

const PHASE_ORDER: Record<string, number> = {
    round_robin: 1,
    main: 1,
    winners_bracket: 2,
    losers_bracket: 3,
    third_place: 4,
    grand_final: 5,
    grand_final_reset: 6,
};

function serializeScoreState(
    home: number | string,
    away: number | string,
    details: any,
): string {
    const clean = (obj: any): any => {
        if (obj === null || obj === undefined) return null;
        if (typeof obj !== 'object') return obj;
        if (Array.isArray(obj)) return obj.map(clean);
        const sorted: Record<string, any> = {};
        Object.keys(obj)
            .sort()
            .forEach((key) => {
                if (obj[key] !== undefined) {
                    sorted[key] = clean(obj[key]);
                }
            });
        return sorted;
    };

    return JSON.stringify({
        h: Math.round(Number(home) || 0),
        a: Math.round(Number(away) || 0),
        d: clean(details),
    });
}

function getPhaseLabel(phase: string): string {
    switch (phase) {
        case 'main':
        case 'round_robin':
            return 'Round-Robin';
        case 'winners_bracket':
            return 'Upper Bracket';
        case 'losers_bracket':
            return 'Lower Bracket';
        case 'third_place':
            return 'Third Place';
        case 'grand_final':
            return 'Grand Final';
        case 'grand_final_reset':
            return 'Grand Final Reset';
        default:
            return phase.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    }
}

function getRoundTitle(phase: string, round: number, isFinal?: boolean): string {
    if (phase === 'third_place') {
        return 'Third Place Match';
    }
    if (phase === 'grand_final') {
        return 'Grand Final';
    }
    if (phase === 'grand_final_reset') {
        return 'Grand Final (Reset)';
    }
    if (phase === 'main') {
        if (isFinal) {
            return 'Final';
        }
        return `Round ${round}`;
    }
    if (phase === 'round_robin') {
        return `Round ${round}`;
    }
    const phaseName = getPhaseLabel(phase);
    return `${phaseName} · Round ${round}`;
}

export function LiveScorePanel({
    eventId,
    sportEventId,
    matches,
    sportType,
    format = 'team',
    readOnly = false,
}: LiveScorePanelProps) {
    const route = { event: eventId, sportEvent: sportEventId };
    const [editingId, setEditingId] = useState<number | null>(null);
    const [selectedRoundKey, setSelectedRoundKey] = useState<string>('all');
    const [confirmReopenMatch, setConfirmReopenMatch] = useState<SportMatchResource | null>(null);
    const [confirmForfeit, setConfirmForfeit] = useState<{ match: SportMatchResource; winnerId: number } | null>(null);
    const [isSubmittingForfeit, setIsSubmittingForfeit] = useState(false);
    const [confirmFinish, setConfirmFinish] = useState(false);

    const form = useForm<{
        home_score: string | number;
        away_score: string | number;
        score_details: Record<string, any> | null;
        status: string;
    }>({
        home_score: '0',
        away_score: '0',
        score_details: null,
        status: 'in_progress',
    });

    useCompetitionEditor(editingId !== null || form.processing);

    const lastSavedStateRef = useRef<string>('');

    const editingMatch = matches.find((m) => m.id === editingId);

    useEffect(() => {
        if (!editingId || !editingMatch || form.processing) {
            return;
        }

        const currentState = serializeScoreState(
            form.data.home_score,
            form.data.away_score,
            form.data.score_details,
        );

        if (currentState === lastSavedStateRef.current) {
            return;
        }

        const timer = setTimeout(() => {
            if (form.processing) {
                return;
            }

            const stateToSave = serializeScoreState(
                form.data.home_score,
                form.data.away_score,
                form.data.score_details,
            );

            form.transform((data) => ({
                home_score: Math.round(Number(data.home_score) || 0),
                away_score: Math.round(Number(data.away_score) || 0),
                score_details: data.score_details,
                status: 'in_progress',
            }));
            form.patch(update.url({ event: eventId, sportEvent: sportEventId, match: editingId }), {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    lastSavedStateRef.current = stateToSave;
                },
                onError: () => {
                    lastSavedStateRef.current = stateToSave;
                },
            });
        }, 600);

        return () => clearTimeout(timer);
    }, [form.data.home_score, form.data.away_score, form.data.score_details, editingId, eventId, sportEventId, form.processing]);

    const playableMatches = useMemo(() => {
        return matches.filter(
            (match) =>
                match.home_team_id !== null &&
                match.away_team_id !== null &&
                match.status !== 'cancelled',
        );
    }, [matches]);

    const maxMainRound = useMemo(() => {
        const rounds = playableMatches
            .filter((m) => m.phase === 'main' || m.phase === 'winners_bracket')
            .map((m) => m.round);
        return rounds.length > 0 ? Math.max(...rounds) : 0;
    }, [playableMatches]);

    const roundGroups = useMemo<RoundGroup[]>(() => {
        const groupMap = new Map<string, SportMatchResource[]>();

        playableMatches.forEach((match) => {
            const key = `${match.phase}_${match.round}`;
            if (!groupMap.has(key)) {
                groupMap.set(key, []);
            }
            groupMap.get(key)!.push(match);
        });

        const groups: RoundGroup[] = [];

        groupMap.forEach((groupMatches, key) => {
            const first = groupMatches[0];
            const phase = first.phase;
            const round = first.round;
            const completedCount = groupMatches.filter((m) => m.status === 'completed').length;
            const liveCount = groupMatches.filter((m) => m.status === 'in_progress').length;
            const isFinal = (phase === 'main' || phase === 'winners_bracket') && round === maxMainRound;

            groups.push({
                key,
                phase,
                round,
                title: getRoundTitle(phase, round, isFinal),
                matches: groupMatches,
                completedCount,
                liveCount,
                totalCount: groupMatches.length,
            });
        });

        // Sort groups: third place match before final, otherwise by phase order and round
        groups.sort((a, b) => {
            const aIsFinal = (a.phase === 'main' || a.phase === 'winners_bracket') && a.round === maxMainRound;
            const bIsFinal = (b.phase === 'main' || b.phase === 'winners_bracket') && b.round === maxMainRound;

            if (a.phase === 'third_place' && bIsFinal) return -1;
            if (b.phase === 'third_place' && aIsFinal) return 1;

            const phaseDiff = (PHASE_ORDER[a.phase] ?? 99) - (PHASE_ORDER[b.phase] ?? 99);
            if (phaseDiff !== 0) return phaseDiff;
            return a.round - b.round;
        });

        return groups;
    }, [playableMatches, maxMainRound]);

    const displayedGroups = useMemo(() => {
        if (selectedRoundKey === 'all') {
            return roundGroups;
        }
        return roundGroups.filter((g) => g.key === selectedRoundKey);
    }, [roundGroups, selectedRoundKey]);

    const startGame = (match: SportMatchResource) => {
        router.patch(
            update.url({ ...route, match: match.id }),
            { status: 'in_progress' },
            {
                preserveScroll: true,
                onSuccess: () => openEditor(match, true),
            },
        );
    };

    const openEditor = (match: SportMatchResource, justStarted = false) => {
        setEditingId(match.id);
        const initHome = justStarted ? 0 : (match.home_score ?? 0);
        const initAway = justStarted ? 0 : (match.away_score ?? 0);
        const matchDiv =
            match.division ??
            match.score_details?.division ??
            match.score_details?.discipline ??
            match.bracket_key?.split('-')[0] ??
            match.home_team?.name?.match(/\(([^)]+)\)/)?.[1] ??
            match.away_team?.name?.match(/\(([^)]+)\)/)?.[1] ??
            null;
        const initDetails = match.score_details
            ? {
                  ...match.score_details,
                  ...(matchDiv &&
                  !match.score_details.division &&
                  !match.score_details.discipline
                      ? { division: matchDiv }
                      : {}),
              }
            : matchDiv
              ? { division: matchDiv }
              : null;

        lastSavedStateRef.current = serializeScoreState(initHome, initAway, initDetails);

        form.setData({
            home_score: initHome,
            away_score: initAway,
            score_details: initDetails,
            status: 'in_progress',
        });
        form.clearErrors();
    };

    const handleConfirmReopen = () => {
        if (!confirmReopenMatch) return;
        const match = confirmReopenMatch;
        setConfirmReopenMatch(null);
        openEditor(match);
    };

    const handleConfirmForfeit = () => {
        if (!confirmForfeit || isSubmittingForfeit) return;
        const { match, winnerId } = confirmForfeit;
        setIsSubmittingForfeit(true);

        router.patch(
            update.url({ ...route, match: match.id }),
            {
                status: 'completed',
                result_type: 'forfeit',
                awarded_winner_team_id: winnerId,
                home_score: null,
                away_score: null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setConfirmForfeit(null);
                },
                onError: (errors) => {
                    console.error('Failed to award forfeit:', errors);
                },
                onFinish: () => {
                    setIsSubmittingForfeit(false);
                },
            },
        );
    };

    const submit = (finish: boolean) => {
        if (!editingId) {
            return;
        }

        const stateToSave = serializeScoreState(
            form.data.home_score,
            form.data.away_score,
            form.data.score_details,
        );

        form.transform((data) => ({
            home_score: Math.round(Number(data.home_score) || 0),
            away_score: Math.round(Number(data.away_score) || 0),
            score_details: data.score_details,
            status: finish ? 'completed' : 'in_progress',
        }));
        form.patch(update.url({ ...route, match: editingId }), {
            preserveScroll: true,
            onSuccess: () => {
                lastSavedStateRef.current = stateToSave;
                if (finish) {
                    setConfirmFinish(false);
                    setEditingId(null);
                }
            },
            onError: () => {
                setConfirmFinish(false);
            },
        });
    };

    if (playableMatches.length === 0) {
        return (
            <Card>
                <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                    <Radio className="size-10 text-muted-foreground/40" />
                    <div>
                        <p className="font-semibold">No playable games yet</p>
                        <p className="text-sm text-muted-foreground">
                            Generate fixtures and wait for both participant
                            slots to be filled.
                        </p>
                    </div>
                </CardContent>
            </Card>
        );
    }

    // If an individual match is actively being edited
    if (editingId !== null && editingMatch) {
        const teamTieSport = editingMatch.sport_type || sportType;
        const isTeamEvent = format !== 'individual';
        const isChessEditing = isChessSport(
            editingMatch.sport_type || sportType,
            editingMatch.scoring_profile,
        );
        const awaitingChessBoards =
            isChessEditing &&
            hasPendingChessBoards(
                form.data.score_details as Record<string, unknown> | null,
                isTeamEvent,
            );
        const awaitingTeamTie =
            (editingMatch.scoring_profile === 'team_tie' || isSdsTeamTie(teamTieSport)) &&
            !isTeamTieDecided(
                teamTieSport,
                form.data.score_details as TeamTieScoreDetails | null,
            );
        const homeChessPts = isChessEditing
            ? extractChessSidePoints(
                  form.data.score_details as Record<string, unknown> | null,
                  'home',
                  true,
              )
            : null;
        const awayChessPts = isChessEditing
            ? extractChessSidePoints(
                  form.data.score_details as Record<string, unknown> | null,
                  'away',
                  true,
              )
            : null;
        const finishHomeDisplay =
            homeChessPts !== null
                ? formatChessPoints(homeChessPts)
                : Number(form.data.home_score) || 0;
        const finishAwayDisplay =
            awayChessPts !== null
                ? formatChessPoints(awayChessPts)
                : Number(form.data.away_score) || 0;

        return (
            <div className="max-w-2xl mx-auto w-full space-y-4">
                <div className="flex items-center justify-between">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingId(null)}
                        className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                        &larr; Back to all matches
                    </Button>
                    <Badge variant="destructive" className="animate-pulse gap-1">
                        <Radio className="size-3" /> Live Scoring Mode
                    </Badge>
                </div>

                <Card className="border-red-500/50 bg-red-500/5 shadow-md">
                    <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
                        <div className="min-w-0 flex-1">
                            <CardTitle className="text-lg leading-snug break-words">
                                {getRoundTitle(editingMatch.phase, editingMatch.round)} · {editingMatch.home_team?.name} <span className="font-normal text-muted-foreground">vs</span> {editingMatch.away_team?.name}
                            </CardTitle>
                            <p className="mt-1 text-sm text-muted-foreground flex items-center gap-1.5">
                                <MapPin className="size-3.5 shrink-0" />
                                <span className="truncate">{editingMatch.venue ?? 'Venue TBA'}</span>
                            </p>
                        </div>
                    </CardHeader>
                    <CardContent className="min-w-0 space-y-6 pt-2">
                        <div className="min-w-0 space-y-6">
                            <ErrorBoundary fallbackTitle="Scoring Interface Error">
                                <SportScorer
                                    homeName={editingMatch.home_team?.name ?? 'Home'}
                                    awayName={editingMatch.away_team?.name ?? 'Away'}
                                    sportType={editingMatch.sport_type || sportType}
                                    scoringProfile={editingMatch.scoring_profile}
                                    isTeamEvent={isTeamEvent}
                                    homePlayers={editingMatch.home_team?.players}
                                    awayPlayers={editingMatch.away_team?.players}
                                    division={
                                        editingMatch.division ??
                                        editingMatch.score_details?.division ??
                                        editingMatch.score_details?.discipline ??
                                        editingMatch.bracket_key?.split('-')[0] ??
                                        (editingMatch.home_team?.name?.match(/\(([^)]+)\)/)?.[1]) ??
                                        (editingMatch.away_team?.name?.match(/\(([^)]+)\)/)?.[1]) ??
                                        null
                                    }
                                    scoreDetails={form.data.score_details}
                                    homeScore={Number(form.data.home_score)}
                                    awayScore={Number(form.data.away_score)}
                                    onChange={(newHome, newAway, newDetails) => {
                                        form.setData({
                                            ...form.data,
                                            home_score: newHome,
                                            away_score: newAway,
                                            score_details: newDetails ?? null,
                                        });
                                    }}
                                />
                            </ErrorBoundary>
                            <InputError message={form.errors.home_score || form.errors.away_score || form.errors.score_details} />
                        </div>
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/50">
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="default"
                                        onClick={() => setConfirmFinish(true)}
                                        disabled={
                                            form.processing ||
                                            awaitingTeamTie ||
                                            awaitingChessBoards ||
                                            (editingMatch.scoring_profile === 'combat' &&
                                                !isMatchDecided(form.data.score_details as CombatScoreDetails | null))
                                        }
                                        className="gap-2 shadow-sm rounded-xl"
                                    >
                                        <Trophy className="size-4" /> Finish Game
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setEditingId(null)}
                                        className="rounded-xl"
                                    >
                                        Close Editor
                                    </Button>
                                </div>
                                <div className="min-w-0 text-xs">
                                    {form.processing ? (
                                        <span className="text-muted-foreground animate-pulse">Saving score...</span>
                                    ) : form.recentlySuccessful ? (
                                        <span className="text-green-600 font-medium flex items-center gap-1">
                                            <CheckCircle2 className="size-3.5" /> Auto-saved
                                        </span>
                                    ) : awaitingChessBoards ? (
                                        <span className="text-amber-600 dark:text-amber-400 font-medium">
                                            {isTeamEvent
                                                ? 'Score all 4 boards before finishing this match.'
                                                : 'Select a game outcome before finishing this match.'}
                                        </span>
                                    ) : awaitingTeamTie ? (
                                        <span className="text-muted-foreground">
                                            Finish is available once one department wins 2 rubbers.
                                        </span>
                                    ) : (
                                        <span className="text-muted-foreground/70">Auto-saves as you type</span>
                                    )}
                                </div>
                            </div>
                    </CardContent>
                </Card>

                <Dialog open={confirmFinish} onOpenChange={(open) => !open && !form.processing && setConfirmFinish(false)}>
                    <DialogContent className="sm:max-w-md rounded-2xl">
                        <DialogHeader>
                            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <Trophy className="h-6 w-6" />
                            </div>
                            <DialogTitle className="text-center text-lg">Finish this game?</DialogTitle>
                            <DialogDescription className="text-center text-sm break-words">
                                <span className="font-semibold text-foreground">
                                    {editingMatch.home_team?.name} {finishHomeDisplay} – {finishAwayDisplay}{' '}
                                    {editingMatch.away_team?.name}
                                </span>
                                <br />
                                The result will be final and the winner will advance. You can re-open scoring later to correct mistakes.
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter className="mt-4 gap-2 sm:justify-center">
                            <Button variant="outline" disabled={form.processing} onClick={() => setConfirmFinish(false)} className="rounded-xl">
                                Keep Scoring
                            </Button>
                            <Button onClick={() => submit(true)} disabled={form.processing} className="gap-2 rounded-xl">
                                <Trophy className="size-4" /> {form.processing ? 'Saving...' : 'Finish Game'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            {/* Quick Round Navigation Tabs (when multiple rounds exist) */}
            {roundGroups.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
                    <Button
                        type="button"
                        size="sm"
                        variant={selectedRoundKey === 'all' ? 'default' : 'outline'}
                        onClick={() => setSelectedRoundKey('all')}
                        className="rounded-xl text-xs shrink-0"
                    >
                        <Layers className="size-3.5" /> All Rounds ({playableMatches.length})
                    </Button>
                    {roundGroups.map((group) => {
                        const isSelected = selectedRoundKey === group.key;
                        const isDone = group.completedCount === group.totalCount && group.totalCount > 0;
                        const hasLive = group.liveCount > 0;

                        return (
                            <Button
                                key={group.key}
                                type="button"
                                size="sm"
                                variant={isSelected ? 'default' : 'outline'}
                                onClick={() => setSelectedRoundKey(group.key)}
                                className={`rounded-xl text-xs shrink-0 gap-1.5 ${
                                    hasLive && !isSelected ? 'border-red-500/50 text-red-500 bg-red-500/5' : ''
                                }`}
                            >
                                {hasLive && <Flame className="size-3 text-red-500 animate-pulse" />}
                                {group.title}
                                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                                    isSelected 
                                        ? 'bg-primary-foreground/20 text-primary-foreground' 
                                        : isDone 
                                            ? 'bg-green-500/10 text-green-600 dark:text-green-400' 
                                            : 'bg-muted text-muted-foreground'
                                }`}>
                                    {group.completedCount}/{group.totalCount}
                                </span>
                            </Button>
                        );
                    })}
                </div>
            )}

            {/* Round Sections */}
            {displayedGroups.map((group) => {
                const isGroupCompleted = group.completedCount === group.totalCount && group.totalCount > 0;

                return (
                    <div key={group.key} className="space-y-4">
                        {/* Section Header */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/60">
                            <div className="flex items-center gap-3">
                                <div className="flex items-center justify-center px-3 py-1 rounded-xl bg-primary/10 text-primary font-black text-sm uppercase tracking-wide border border-primary/20">
                                    {group.title}
                                </div>
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <span className="font-medium">
                                        {group.completedCount} of {group.totalCount} matches finished
                                    </span>
                                    {isGroupCompleted && (
                                        <Badge variant="outline" className="text-green-600 border-green-500/30 bg-green-500/5 text-[11px] h-5 gap-1">
                                            <CheckCircle2 className="size-3" /> Round Finished
                                        </Badge>
                                    )}
                                </div>
                            </div>

                            {group.liveCount > 0 && (
                                <Badge variant="destructive" className="animate-pulse gap-1 text-xs">
                                    <Radio className="size-3" /> {group.liveCount} Live Now
                                </Badge>
                            )}
                        </div>

                        {/* Matches Grid for this Round */}
                        <div className="grid gap-4 xl:grid-cols-2">
                            {group.matches.map((match) => {
                                const isLive = match.status === 'in_progress';
                                const isCompleted = match.status === 'completed';

                                return (
                                    <Card
                                        key={match.id}
                                        className={
                                            isLive
                                                ? 'border-red-500/50 bg-red-500/5 shadow-md transition-all'
                                                : 'transition-all hover:border-border/80'
                                        }
                                    >
                                        <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
                                            <div className="min-w-0 flex-1">
                                                <CardTitle className="text-base font-bold leading-snug line-clamp-2" title={`${match.home_team?.name} vs ${match.away_team?.name}`}>
                                                    {match.home_team?.name} <span className="font-normal text-muted-foreground">vs</span> {match.away_team?.name}
                                                </CardTitle>
                                                <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1.5">
                                                    <MapPin className="size-3 shrink-0" />
                                                    <span className="truncate">{match.venue ?? 'Venue TBA'}</span>
                                                </p>
                                            </div>
                                            <div className="shrink-0 flex flex-wrap items-center justify-end gap-1.5">
                                                {isLive ? (
                                                    <Badge
                                                        variant="destructive"
                                                        className="animate-pulse"
                                                    >
                                                        <Radio className="size-3" /> Live
                                                    </Badge>
                                                ) : isCompleted ? (
                                                    <>
                                                        <Badge className="bg-green-600 text-white">
                                                            <CheckCircle2 className="size-3" /> Final
                                                        </Badge>
                                                        {match.result_type === 'forfeit' && (
                                                            <Badge variant="secondary">
                                                                Won by forfeit
                                                            </Badge>
                                                        )}
                                                    </>
                                                ) : (
                                                    <Badge variant="outline">Scheduled</Badge>
                                                )}
                                            </div>
                                        </CardHeader>
                                        <CardContent className="space-y-4">
                                            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4 py-3 px-3 sm:px-4 bg-muted/20 border border-border/40 rounded-xl">
                                                <div className="flex flex-col items-center text-center min-w-0 w-full px-1">
                                                    {match.home_team && <CompetitionTeamAvatar name={match.home_team.name} code={match.home_team.competition_team?.code} color={match.home_team.competition_team?.color} logoUrl={match.home_team.logo_url} />}
                                                    <div className="h-10 flex items-center justify-center w-full">
                                                        <p className={`line-clamp-2 text-xs sm:text-sm font-semibold leading-tight text-center ${
                                                            isCompleted && match.winner_team_id === match.home_team_id ? 'text-primary font-bold' : 'text-foreground/90'
                                                        }`} title={match.home_team?.name}>
                                                            {match.home_team?.name}
                                                        </p>
                                                    </div>
                                                    <p className="text-3xl md:text-4xl font-black mt-1 tracking-tight tabular-nums">
                                                        {formatMatchSideScore(
                                                            { ...match, sport_type: match.sport_type || sportType },
                                                            'home',
                                                            0,
                                                        )}
                                                    </p>
                                                </div>
                                                <div className="flex flex-col items-center justify-center shrink-0 px-1 sm:px-2">
                                                    <span className="text-muted-foreground/50 font-bold text-lg select-none">
                                                        –
                                                    </span>
                                                </div>
                                                <div className="flex flex-col items-center text-center min-w-0 w-full px-1">
                                                    {match.away_team && <CompetitionTeamAvatar name={match.away_team.name} code={match.away_team.competition_team?.code} color={match.away_team.competition_team?.color} logoUrl={match.away_team.logo_url} />}
                                                    <div className="h-10 flex items-center justify-center w-full">
                                                        <p className={`line-clamp-2 text-xs sm:text-sm font-semibold leading-tight text-center ${
                                                            isCompleted && match.winner_team_id === match.away_team_id ? 'text-primary font-bold' : 'text-foreground/90'
                                                        }`} title={match.away_team?.name}>
                                                            {match.away_team?.name}
                                                        </p>
                                                    </div>
                                                    <p className="text-3xl md:text-4xl font-black mt-1 tracking-tight tabular-nums">
                                                        {formatMatchSideScore(
                                                            { ...match, sport_type: match.sport_type || sportType },
                                                            'away',
                                                            0,
                                                        )}
                                                    </p>
                                                </div>
                                            </div>

                                            {match.score_display && match.result_type !== 'forfeit' && (
                                                <div className="flex justify-center pt-0.5">
                                                    <Badge variant="outline" className="text-[11px] font-mono border-primary/20 bg-primary/5 text-primary max-w-full truncate">
                                                        {match.score_display}
                                                    </Badge>
                                                </div>
                                            )}

                                            {!readOnly && (
                                                <div className="space-y-3 pt-1">
                                                    {isCompleted ? (
                                                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3">
                                                            <span className="text-xs text-muted-foreground">Match finished.</span>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                className="gap-1.5 text-xs text-amber-600 border-amber-500/30 hover:bg-amber-500/10 dark:text-amber-400 rounded-lg"
                                                                onClick={() => setConfirmReopenMatch(match)}
                                                            >
                                                                <RotateCcw className="size-3.5" /> Re-open / Edit Live Score
                                                            </Button>
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-3">
                                                            <Button
                                                                type="button"
                                                                className="w-full rounded-xl gap-2 shadow-xs"
                                                                onClick={() =>
                                                                    isLive
                                                                        ? openEditor(match)
                                                                        : startGame(match)
                                                                }
                                                            >
                                                                {isLive ? (
                                                                    <>
                                                                        <Radio className="size-4" /> Update live score
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <Play className="size-4" /> Start game
                                                                    </>
                                                                )}
                                                            </Button>
                                                            <div className="rounded-xl border border-dashed border-border/70 p-3 bg-muted/10">
                                                                <p className="mb-2 text-xs font-medium text-muted-foreground">
                                                                    Opponent did not show
                                                                </p>
                                                                <div className="flex flex-wrap gap-2">
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="rounded-lg text-xs max-w-full"
                                                                        onClick={() =>
                                                                            setConfirmForfeit({
                                                                                match,
                                                                                winnerId: match.home_team_id!,
                                                                            })
                                                                        }
                                                                        title={`Award forfeit win to ${match.home_team?.name}`}
                                                                    >
                                                                        <span className="truncate">Award {match.home_team?.name}</span>
                                                                    </Button>
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="rounded-lg text-xs max-w-full"
                                                                        onClick={() =>
                                                                            setConfirmForfeit({
                                                                                match,
                                                                                winnerId: match.away_team_id!,
                                                                            })
                                                                        }
                                                                        title={`Award forfeit win to ${match.away_team?.name}`}
                                                                    >
                                                                        <span className="truncate">Award {match.away_team?.name}</span>
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    </div>
                );
            })}

            {/* Modal: Confirm Re-open Live Scoring */}
            <Dialog open={Boolean(confirmReopenMatch)} onOpenChange={(open) => !open && setConfirmReopenMatch(null)}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-500 mb-2">
                            <RotateCcw className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">Re-open Live Scoring?</DialogTitle>
                        <DialogDescription className="text-center text-sm break-words">
                            Re-opening live scoring for{' '}
                            <span className="font-semibold text-foreground">
                                {confirmReopenMatch?.home_team?.name} vs {confirmReopenMatch?.away_team?.name}
                            </span>{' '}
                            will allow you to correct mistakes in scores and match results.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="sm:justify-center gap-2 mt-4">
                        <Button variant="outline" onClick={() => setConfirmReopenMatch(null)} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button onClick={handleConfirmReopen} className="bg-amber-600 hover:bg-amber-700 text-white rounded-xl gap-2">
                            <RotateCcw className="h-4 w-4" /> Re-open Live Scoring
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal: Confirm Forfeit */}
            <Dialog open={Boolean(confirmForfeit)} onOpenChange={(open) => !open && !isSubmittingForfeit && setConfirmForfeit(null)}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-500 mb-2">
                            <AlertTriangle className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">Award Forfeit Win?</DialogTitle>
                        <DialogDescription className="text-center text-sm break-words">
                            Award win to{' '}
                            <span className="font-semibold text-foreground">
                                {confirmForfeit?.winnerId === confirmForfeit?.match.home_team_id
                                    ? confirmForfeit?.match.home_team?.name
                                    : confirmForfeit?.match.away_team?.name}
                            </span>{' '}
                            because the opponent did not show?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="sm:justify-center gap-2 mt-4">
                        <Button variant="outline" disabled={isSubmittingForfeit} onClick={() => setConfirmForfeit(null)} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button onClick={handleConfirmForfeit} disabled={isSubmittingForfeit} className="rounded-xl">
                            {isSubmittingForfeit ? 'Processing...' : 'Confirm Forfeit'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
