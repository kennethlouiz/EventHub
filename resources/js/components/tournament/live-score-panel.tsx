import { router, useForm } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Flame, Layers, MapPin, Pencil, Play, Radio, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { publishLiveScore, update } from '@/actions/App/Http/Controllers/Organization/SportMatchController';
import { useCompetitionEditor } from '@/components/competition/competition-live-region';
import { CompetitionTeamAvatar } from '@/components/competition/competition-team-avatar';
import InputError from '@/components/input-error';
import { isSdsTeamTie, isTeamTieDecided } from '@/components/tournament/scoring/badminton-team-tie-scorer';
import type { TeamTieScoreDetails } from '@/components/tournament/scoring/badminton-team-tie-scorer';
import { isMatchDecided } from '@/components/tournament/scoring/combat-rules';
import type { CombatScoreDetails } from '@/components/tournament/scoring/combat-rules';
import { DirectScoreInputs, SportScorer } from '@/components/tournament/scoring/sport-scorer';
import type { DirectScoreDraft } from '@/components/tournament/scoring/sport-scorer';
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
import { competitionCsrfHeaders } from '@/lib/competition-refresh';
import type { SportEventFormat, SportMatchResource } from '@/types';

interface LiveScorePanelProps {
    eventId: number;
    sportEventId: number;
    matches: SportMatchResource[];
    sportType?: string | null;
    format?: SportEventFormat;
    readOnly?: boolean;
    qualificationFinalized?: boolean;
}

type ScoreMode = 'direct' | 'detailed';

function hasDetailedScore(details: Record<string, unknown> | null | undefined): boolean {
    return Object.keys(details ?? {}).some((key) => !['division', 'discipline', 'mode', 'entry_mode', 'target_sets'].includes(key));
}

function expectedParticipants(match: SportMatchResource) {
    return {
        ...(match.home_team_id !== null ? { expected_home_team_id: match.home_team_id } : {}),
        ...(match.away_team_id !== null ? { expected_away_team_id: match.away_team_id } : {}),
    };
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
    home: number | string | null,
    away: number | string | null,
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

/**
 * Coordinate local score entry, transient live publication and committed results.
 *
 * Profile-specific controls use server scoring rules. Dirty local state blocks
 * automatic competition reloads; realtime draft scores are not finalized match
 * results. Explicit submission remains subject to server revision/state checks.
 */
export function LiveScorePanel({
    eventId,
    sportEventId,
    matches,
    sportType,
    format = 'team',
    readOnly = false,
    qualificationFinalized = false,
}: LiveScorePanelProps) {
    const route = { event: eventId, sportEvent: sportEventId };
    const [editingMatch, setEditingMatch] = useState<SportMatchResource | null>(null);
    const [mode, setMode] = useState<ScoreMode>('detailed');
    const [directDraft, setDirectDraft] = useState<DirectScoreDraft>({ home: '0', away: '0', target: null });
    const directVisited = useRef(false);
    const editorRef = useRef<HTMLDivElement>(null);
    const returnFocusId = useRef<number | null>(null);
    const [selectedRoundKey, setSelectedRoundKey] = useState<string>('all');
    const [confirmForfeit, setConfirmForfeit] = useState<{ match: SportMatchResource; winnerId: number } | null>(null);
    const [isSubmittingForfeit, setIsSubmittingForfeit] = useState(false);
    const [confirmFinish, setConfirmFinish] = useState(false);
    const [livePublishStatus, setLivePublishStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
    const [retryNonce, setRetryNonce] = useState(0);
    const editingId = editingMatch?.id ?? null;
    const correcting = editingMatch?.status === 'completed';

    const form = useForm<{
        home_score: string | number | null;
        away_score: string | number | null;
        score_details: Record<string, any> | null;
        status: string;
        score_mode?: ScoreMode;
        series_wins?: number;
        correct_completed?: boolean;
        result_revision?: string;
        expected_home_team_id?: number;
        expected_away_team_id?: number;
        match?: string;
    }>({
        home_score: '0',
        away_score: '0',
        score_details: null,
        status: 'in_progress',
    });

    useCompetitionEditor(editingId !== null || form.processing);

    const lastPublishedStateRef = useRef<string>('');
    const publishQueueRef = useRef<Promise<void>>(Promise.resolve());

    useEffect(() => {
        if (editingId !== null) {
            editorRef.current?.scrollIntoView({ block: 'start' });
            editorRef.current?.focus({ preventScroll: true });
        } else if (returnFocusId.current !== null) {
            document.getElementById(`score-match-${returnFocusId.current}`)?.focus();
            returnFocusId.current = null;
        }
    }, [editingId]);

    useEffect(() => {
        if (!editingId || !editingMatch || form.processing || correcting || mode === 'direct' || readOnly || confirmFinish) {
            return;
        }

        const currentState = serializeScoreState(
            form.data.home_score,
            form.data.away_score,
            form.data.score_details,
        );

        if (currentState === lastPublishedStateRef.current) {
            return;
        }

        const timer = setTimeout(() => {
            if (form.processing) {
                return;
            }

            const stateToPublish = serializeScoreState(
                form.data.home_score,
                form.data.away_score,
                form.data.score_details,
            );
            const payload = {
                home_score: Math.round(Number(form.data.home_score) || 0),
                away_score: Math.round(Number(form.data.away_score) || 0),
                score_details: form.data.score_details,
                ...expectedParticipants(editingMatch),
            };
            const url = publishLiveScore.url({ event: eventId, sportEvent: sportEventId, match: editingId });
            setLivePublishStatus('sending');
            publishQueueRef.current = publishQueueRef.current.then(async () => {
                const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
                const response = await fetch(url, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        ...competitionCsrfHeaders(document.cookie, csrf),
                    },
                    body: JSON.stringify(payload),
                });
                if (!response.ok) {
                    throw new Error('Live score could not be sent.');
                }
                lastPublishedStateRef.current = stateToPublish;
                setLivePublishStatus('sent');
            }).catch(() => {
                setLivePublishStatus('error');
            });
        }, 200);

        return () => clearTimeout(timer);
    }, [form.data.home_score, form.data.away_score, form.data.score_details, editingId, editingMatch, eventId, sportEventId, form.processing, correcting, mode, readOnly, confirmFinish, retryNonce]);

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
            { status: 'in_progress', ...expectedParticipants(match) },
            {
                preserveScroll: true,
                onSuccess: () => openEditor(match, true),
            },
        );
    };

    const openEditor = (match: SportMatchResource, justStarted = false) => {
        setEditingMatch(match);
        returnFocusId.current = match.id;
        const initHome = justStarted ? 0 : (match.home_score ?? 0);
        const initAway = justStarted ? 0 : (match.away_score ?? 0);
        const matchDiv =
            match.division ??
            match.score_details?.division ??
            match.score_details?.discipline ??
            null;
        const storedDirect = match.score_details?.entry_mode === 'direct';
        const useDirect = Boolean(match.direct_score_rules && (
            storedDirect || (match.status === 'completed' && !hasDetailedScore(match.score_details))
        ));
        const initDetails: Record<string, any> = { ...match.score_details };
        delete initDetails.entry_mode;
        if (matchDiv && !initDetails.division && !initDetails.discipline) {
            initDetails.division = matchDiv;
        }

        const details = Object.keys(initDetails).length ? initDetails : null;
        const resetDetailedTotals = useDirect && match.scoring_profile !== 'simple';
        const detailedHome = resetDetailedTotals ? 0 : initHome;
        const detailedAway = resetDetailedTotals ? 0 : initAway;
        lastPublishedStateRef.current = serializeScoreState(detailedHome, detailedAway, details);
        setLivePublishStatus('idle');
        directVisited.current = useDirect;
        setMode(useDirect ? 'direct' : 'detailed');
        setDirectDraft({ home: String(initHome), away: String(initAway), target: match.direct_score_rules?.target ?? null });

        form.setData({
            home_score: detailedHome,
            away_score: detailedAway,
            score_details: details,
            status: 'in_progress',
        });
        form.clearErrors();
    };

    const changeMode = (nextMode: ScoreMode) => {
        if (nextMode === 'direct' && !directVisited.current) {
            directVisited.current = true;
            setDirectDraft({
                home: String(form.data.home_score ?? ''),
                away: String(form.data.away_score ?? ''),
                target: editingMatch?.direct_score_rules?.series
                    ? (form.data.score_details?.target_sets ?? directDraft.target)
                    : directDraft.target,
            });
        }
        form.clearErrors();
        setMode(nextMode);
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
                ...expectedParticipants(match),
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

    const submit = () => {
        if (!editingMatch || readOnly || form.processing) {
            return;
        }

        form.transform((data) => ({
            home_score: mode === 'direct' ? directDraft.home : Math.round(Number(data.home_score) || 0),
            away_score: mode === 'direct' ? directDraft.away : Math.round(Number(data.away_score) || 0),
            score_details: mode === 'detailed' ? data.score_details : null,
            status: 'completed',
            score_mode: mode,
            ...(mode === 'direct' && editingMatch.direct_score_rules?.series && directDraft.target !== null
                ? { series_wins: directDraft.target } : {}),
            ...(correcting ? { correct_completed: true, result_revision: editingMatch.result_revision } : {}),
            ...expectedParticipants(editingMatch),
        }));
        form.patch(update.url({ ...route, match: editingMatch.id }), {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmFinish(false);
                setEditingMatch(null);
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
        const directRules = editingMatch.direct_score_rules;
        const directHome = Number(directDraft.home);
        const directAway = Number(directDraft.away);
        const directTarget = directDraft.target;
        const invalidDirectScore = directDraft.home === '' || directDraft.away === ''
            ? 'Enter both final scores.'
            : directTarget !== null && (Math.max(directHome, directAway) !== directTarget || Math.min(directHome, directAway) >= directTarget)
              ? `One side must win exactly ${directTarget} ${directRules?.unit}.`
              : directHome === directAway && !directRules?.allow_draw
                ? 'This game must have a winner.'
                : null;
        const replacesBreakdown = mode === 'direct' && hasDetailedScore(
            matches.find((match) => match.id === editingId)?.score_details ?? editingMatch.score_details,
        );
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
        const detailedTarget = directRules?.series
            ? Number(form.data.score_details?.target_sets ?? directRules.target)
            : directRules?.target;
        const awaitingDetailedTarget = detailedTarget != null
            && (Math.max(Number(form.data.home_score), Number(form.data.away_score)) !== detailedTarget
                || Math.min(Number(form.data.home_score), Number(form.data.away_score)) >= detailedTarget);
        const detailedBlocker = awaitingChessBoards
            ? (isTeamEvent ? 'Score all four boards before finishing.' : 'Select a game outcome before finishing.')
            : awaitingTeamTie
              ? 'One side must win two rubbers before finishing.'
              : awaitingDetailedTarget
                ? `One side must win ${detailedTarget} ${directRules?.unit} before finishing.`
                : editingMatch.scoring_profile === 'combat' && !isMatchDecided(form.data.score_details as CombatScoreDetails | null)
                  ? 'Record the deciding rounds or match-ending result.'
                  : null;
        const finishBlocker = mode === 'direct' ? invalidDirectScore : detailedBlocker;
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
            mode === 'direct' ? directHome : homeChessPts !== null
                ? formatChessPoints(homeChessPts)
                : Number(form.data.home_score) || 0;
        const finishAwayDisplay =
            mode === 'direct' ? directAway : awayChessPts !== null
                ? formatChessPoints(awayChessPts)
                : Number(form.data.away_score) || 0;

        return (
            <div
                ref={editorRef}
                tabIndex={-1}
                className="mx-auto w-full max-w-3xl scroll-mt-2"
            >
                <Card className="max-h-[calc(100dvh-1rem)] min-w-0 gap-0 overflow-hidden border-border bg-card py-0 shadow-md">
                    <CardHeader className="shrink-0 gap-1 border-b px-3 py-3 sm:px-5">
                        <div className="min-w-0 flex-1">
                            <p className="mb-1 text-xs font-medium text-muted-foreground">
                                {correcting
                                    ? 'Edit final score'
                                    : getRoundTitle(
                                          editingMatch.phase,
                                          editingMatch.round,
                                      )}
                            </p>
                            <CardTitle className="text-lg leading-snug break-words">
                                {editingMatch.home_team?.name}{' '}
                                <span className="font-normal text-muted-foreground">
                                    vs
                                </span>{' '}
                                {editingMatch.away_team?.name}
                            </CardTitle>
                            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                                <MapPin className="size-3.5 shrink-0" />
                                <span className="truncate">
                                    {editingMatch.venue ?? 'Venue TBA'}
                                </span>
                            </p>
                        </div>
                    </CardHeader>
                    <CardContent
                        className="min-h-0 min-w-0 overflow-y-auto px-3 py-3 sm:px-5"
                        role="region"
                        aria-label="Match score inputs"
                        tabIndex={0}
                    >
                        <ErrorBoundary fallbackTitle="Scoring Interface Error">
                            <SportScorer
                                homeName={
                                    editingMatch.home_team?.name ?? 'Home'
                                }
                                awayName={
                                    editingMatch.away_team?.name ?? 'Away'
                                }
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
                                    editingMatch.home_team?.name?.match(
                                        /\(([^)]+)\)/,
                                    )?.[1] ??
                                    editingMatch.away_team?.name?.match(
                                        /\(([^)]+)\)/,
                                    )?.[1] ??
                                    null
                                }
                                scoreDetails={form.data.score_details}
                                homeScore={Number(form.data.home_score)}
                                awayScore={Number(form.data.away_score)}
                                mode={mode}
                                onModeChange={changeMode}
                                directScorer={
                                    directRules ? (
                                        <DirectScoreInputs
                                            homeName={
                                                editingMatch.home_team?.name ??
                                                'Home'
                                            }
                                            awayName={
                                                editingMatch.away_team?.name ??
                                                'Away'
                                            }
                                            rules={directRules}
                                            draft={directDraft}
                                            onChange={(draft) => {
                                                setDirectDraft(draft);
                                                form.clearErrors();
                                            }}
                                        />
                                    ) : null
                                }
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
                    </CardContent>
                    <div className="flex shrink-0 flex-col gap-2 border-t bg-card px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
                        <div className="text-xs" aria-live="polite">
                            <InputError
                                message={
                                    form.errors.match ||
                                    form.errors.result_revision ||
                                    form.errors.home_score ||
                                    form.errors.away_score ||
                                    form.errors.score_details ||
                                    form.errors.score_mode ||
                                    form.errors.series_wins ||
                                    form.errors.status
                                }
                            />
                            {form.processing ? (
                                <span className="text-muted-foreground">
                                    Saving score…
                                </span>
                            ) : livePublishStatus === 'error' ? (
                                <button
                                    type="button"
                                    className="font-medium text-destructive underline underline-offset-2"
                                    onClick={() => setRetryNonce((current) => current + 1)}
                                >
                                    Live score not sent. Retry
                                </button>
                            ) : livePublishStatus === 'sending' ? (
                                <span className="text-muted-foreground">Sending live score…</span>
                            ) : finishBlocker ? (
                                <span className="text-muted-foreground">
                                    {finishBlocker}
                                </span>
                            ) : livePublishStatus === 'sent' ? (
                                <span className="flex items-center gap-1 font-medium text-green-600">
                                    <CheckCircle2 className="size-3.5" />{' '}
                                    Live score sent
                                </span>
                            ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                variant="default"
                                onClick={() => setConfirmFinish(true)}
                                disabled={
                                    form.processing ||
                                    readOnly ||
                                    finishBlocker !== null
                                }
                                className="h-11 flex-1 gap-2 rounded-xl shadow-sm sm:flex-none"
                            >
                                <Trophy className="size-4" />{' '}
                                {correcting ? 'Save correction' : 'Finish Game'}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={form.processing}
                                onClick={() => setEditingMatch(null)}
                                className="h-11 flex-1 rounded-xl sm:flex-none"
                            >
                                {correcting || mode === 'direct'
                                    ? 'Cancel'
                                    : 'Back to matches'}
                            </Button>
                        </div>
                    </div>
                </Card>

                <Dialog
                    open={confirmFinish}
                    onOpenChange={(open) =>
                        !open && !form.processing && setConfirmFinish(false)
                    }
                >
                    <DialogContent className="rounded-2xl sm:max-w-md">
                        <DialogHeader>
                            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <Trophy className="h-6 w-6" />
                            </div>
                            <DialogTitle className="text-center text-lg">
                                {correcting
                                    ? 'Save the corrected result?'
                                    : 'Finish this game?'}
                            </DialogTitle>
                            <DialogDescription className="text-center text-sm break-words">
                                <span className="font-semibold text-foreground">
                                    {editingMatch.home_team?.name}{' '}
                                    {finishHomeDisplay} – {finishAwayDisplay}{' '}
                                    {editingMatch.away_team?.name}
                                </span>
                                <br />
                                {correcting
                                    ? 'A change of winner may update later matches that have yet to start.'
                                    : 'This will record the final result and advance the bracket when applicable.'}
                                {replacesBreakdown && (
                                    <span className="mt-2 block">
                                        The final totals will replace the saved
                                        score breakdown.
                                    </span>
                                )}
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter className="mt-4 gap-2 sm:justify-center">
                            <Button
                                variant="outline"
                                disabled={form.processing}
                                onClick={() => setConfirmFinish(false)}
                                className="rounded-xl"
                            >
                                {correcting ? 'Keep editing' : 'Keep scoring'}
                            </Button>
                            <Button
                                onClick={submit}
                                disabled={form.processing}
                                className="gap-2 rounded-xl"
                            >
                                <Trophy className="size-4" />{' '}
                                {form.processing
                                    ? 'Saving…'
                                    : correcting
                                      ? 'Save correction'
                                      : 'Finish Game'}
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
                                                            {match.result_type === 'normal' && !(qualificationFinalized && match.phase === 'round_robin') && (
                                                                <Button
                                                                    id={`score-match-${match.id}`}
                                                                    type="button"
                                                                    variant="outline"
                                                                    className="h-11 gap-1.5 rounded-lg"
                                                                    onClick={() => openEditor(match)}
                                                                >
                                                                    <Pencil className="size-3.5" /> Edit final score
                                                                </Button>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-3">
                                                            <Button
                                                                id={`score-match-${match.id}`}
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
