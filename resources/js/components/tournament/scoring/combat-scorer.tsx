import {
    AlertTriangle,
    CheckCircle2,
    Minus,
    Plus,
    Swords,
    Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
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

import {
    ARNIS_MAX_POINTS_PER_TAP,
    EARLY_END_METHODS,
    GAM_JEOM_LIMIT,
    HANDA_KEY,
    ROUNDS_TO_WIN,
    TAEKWONDO_POINT_GAP,
    applyRoundPatch,
    combatMethods,
    handaOffenses,
    handaStatus,
    isArnis,
    matchWinner,
    penaltyCount,
    penaltyKinds,
    pointsLeader,
    roundNeedsDecision,
    roundWinner,
    roundsWon,
    scoreButtons,
    summarize,
    tiebreakOptions,
} from './combat-rules';
import type {
    CombatRound,
    CombatScoreDetails,
    CombatSide,
} from './combat-rules';

export type { CombatRound, CombatScoreDetails } from './combat-rules';

interface CombatScorerProps {
    homeName: string;
    awayName: string;
    sportType?: string | null;
    division?: string | null;
    scoreDetails?: CombatScoreDetails | null;
    onChange: (
        details: CombatScoreDetails,
        homeScore: number,
        awayScore: number,
    ) => void;
}

const TAEKWONDO_WEIGHTS = {
    men: ['63kg', '68kg', '73kg', '79kg', '85kg', '86kg & above'],
    women: ['53kg', '57kg', '62kg', '67kg', '73kg', '74kg & above'],
};

const ARNIS_WEIGHTS = {
    men: ['65kg', '72kg', '80kg', '89kg', '99kg', '100kg & above'],
    women: ['56kg', '62kg', '69kg', '77kg', '86kg', '87kg & above'],
};

const SIDES: CombatSide[] = ['home', 'away'];

export function CombatScorer({
    homeName,
    awayName,
    sportType,
    division,
    scoreDetails,
    onChange,
}: CombatScorerProps) {
    const rounds: CombatRound[] = useMemo(() => {
        if (scoreDetails?.rounds && scoreDetails.rounds.length > 0) {
            return scoreDetails.rounds;
        }
        return [
            { round: 1, home: 0, away: 0, is_completed: false },
            { round: 2, home: 0, away: 0, is_completed: false },
            { round: 3, home: 0, away: 0, is_completed: false },
        ];
    }, [scoreDetails]);

    const [method, setMethod] = useState<string>(
        scoreDetails?.method ?? 'Points (PTF)',
    );

    const extractDivisionFromName = (name?: string | null): string | null => {
        if (!name) return null;
        const match = name.match(/\(([^)]+)\)/);
        return match ? match[1].trim() : null;
    };

    const resolvedDivision =
        division ||
        scoreDetails?.division ||
        extractDivisionFromName(homeName) ||
        extractDivisionFromName(awayName) ||
        '';

    const isFixedDivision = Boolean(resolvedDivision);
    const [selectedDivision, setSelectedDivision] = useState<string>(
        resolvedDivision || (scoreDetails?.division ?? ''),
    );
    const currentDivision = resolvedDivision || selectedDivision;

    const arnis = isArnis(sportType);
    const isWomen = sportType?.toLowerCase().includes('women');
    const weightOptions = arnis
        ? ARNIS_WEIGHTS[isWomen ? 'women' : 'men']
        : TAEKWONDO_WEIGHTS[isWomen ? 'women' : 'men'];
    const quickScores = scoreButtons(sportType);
    const penalties = penaltyKinds(sportType);
    const tiebreaks = tiebreakOptions(sportType);
    const methodOptions = useMemo(() => {
        const options = combatMethods(sportType);
        return options.includes(method) ? options : [...options, method];
    }, [sportType, method]);
    const names: Record<CombatSide, string> = {
        home: homeName,
        away: awayName,
    };

    const [activeRoundIndex, setActiveRoundIndex] = useState<number>(0);
    const [confirmRoundIndex, setConfirmRoundIndex] = useState<number | null>(
        null,
    );
    const activeRound = rounds[activeRoundIndex] ?? rounds[0];

    const won = roundsWon(rounds);
    const homeTotal = rounds.reduce((sum, r) => sum + (r.home ?? 0), 0);
    const awayTotal = rounds.reduce((sum, r) => sum + (r.away ?? 0), 0);

    const details = (
        nextRounds: CombatRound[],
        nextMethod: string = method,
        nextDivision: string = currentDivision,
    ): CombatScoreDetails => ({
        rounds: nextRounds,
        method: nextMethod,
        division: nextDivision,
    });

    const commit = (
        nextRounds: CombatRound[],
        nextMethod: string = method,
        nextDivision: string = currentDivision,
    ) => {
        const { homeScore, awayScore } = summarize(nextRounds);
        onChange(
            details(nextRounds, nextMethod, nextDivision),
            homeScore,
            awayScore,
        );
    };

    const patchRound = (index: number, patch: Partial<CombatRound>) => {
        commit(
            rounds.map((r, idx) =>
                idx === index ? applyRoundPatch(r, patch, sportType) : r,
            ),
        );
    };

    const addPoints = (side: CombatSide, amount: number) => {
        patchRound(activeRoundIndex, {
            [side]: Math.max(0, (activeRound[side] ?? 0) + amount),
        });
    };

    const changePenalty = (side: CombatSide, kind: string, delta: number) => {
        const current = penaltyCount(activeRound, side, kind);
        const next = Math.max(0, current + delta);

        patchRound(activeRoundIndex, {
            penalties: {
                ...activeRound.penalties,
                [side]: { ...activeRound.penalties?.[side], [kind]: next },
            },
        });
    };

    const handleMethodChange = (newMethod: string) => {
        setMethod(newMethod);
        commit(rounds, newMethod);
    };

    const confirmRound =
        confirmRoundIndex !== null ? (rounds[confirmRoundIndex] ?? null) : null;
    const confirmRoundWinner = confirmRound ? roundWinner(confirmRound) : null;
    const winnerSide = matchWinner(details(rounds));
    const isEarlyEnd = EARLY_END_METHODS.includes(method);
    const roundIsTied = pointsLeader(activeRound) === null;
    const activeRoundNeedsDecision =
        roundIsTied && roundNeedsDecision(activeRound);
    const showDecisionPanel =
        (roundIsTied &&
            (activeRound.home > 0 ||
                activeRound.is_completed ||
                activeRound.winner != null)) ||
        (activeRound.winner != null &&
            activeRound.winner !== pointsLeader(activeRound));

    return (
        <div className="space-y-6">
            {/* Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/40 p-4">
                <div>
                    <span className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                        <Swords className="size-3.5 text-primary" />{' '}
                        {sportType ?? 'Combat'} Match (Best of 3)
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                        <span className="text-xl font-black">
                            {won.home} – {won.away}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            rounds won
                        </span>
                        <Badge variant="secondary" className="ml-2 text-xs">
                            {homeTotal}–{awayTotal} pts
                        </Badge>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {currentDivision ? (
                        <Badge
                            variant="outline"
                            className="border-primary/40 bg-primary/10 text-xs font-bold text-primary"
                        >
                            {currentDivision}
                        </Badge>
                    ) : null}
                    <Badge
                        variant="outline"
                        className="border-primary/30 bg-primary/5 text-primary"
                    >
                        {method}
                    </Badge>
                </div>
            </div>

            {/* Match status */}
            {winnerSide ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                    <Trophy className="size-4" />
                    {names[winnerSide]} wins the match. Press Finish Game to
                    save the result.
                </div>
            ) : (
                <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
                    <AlertTriangle className="size-3.5" />
                    {isEarlyEnd
                        ? `${method} ends the match early: the athlete ahead wins.`
                        : `First to win ${ROUNDS_TO_WIN} rounds takes the match. Complete each round as it ends.`}
                </div>
            )}

            {/* Rounds Selector */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {rounds.map((r, idx) => {
                    const isSelected = activeRoundIndex === idx;
                    return (
                        <Button
                            key={r.round}
                            type="button"
                            size="sm"
                            variant={isSelected ? 'default' : 'outline'}
                            onClick={() => setActiveRoundIndex(idx)}
                            className="shrink-0 gap-1.5 rounded-xl text-xs"
                        >
                            <span>Round {r.round}</span>
                            <span className="font-mono font-bold">
                                ({r.home}–{r.away})
                            </span>
                            {r.is_completed && (
                                <CheckCircle2 className="size-3 text-emerald-400" />
                            )}
                        </Button>
                    );
                })}
            </div>

            {/* Active Round Card */}
            <Card className="border-primary/20 bg-card shadow-sm">
                <CardContent className="space-y-6 p-6">
                    <div className="flex items-center justify-between border-b border-border/60 pb-3">
                        <h4 className="text-base font-black">
                            Round {activeRound.round} Scoring
                        </h4>
                        <span className="text-right text-xs text-muted-foreground">
                            {arnis
                                ? `Max ${ARNIS_MAX_POINTS_PER_TAP} points per scoring action.`
                                : `A ${TAEKWONDO_POINT_GAP}-point gap or ${GAM_JEOM_LIMIT} gam-jeom ends the round.`}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                        {SIDES.map((side) => (
                            <div
                                key={side}
                                className="flex flex-col items-center gap-3 rounded-2xl border border-border/50 bg-muted/20 p-4"
                            >
                                <span className="max-w-full truncate text-center text-sm font-bold">
                                    {names[side]}
                                </span>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        className="h-10 w-10 rounded-xl"
                                        onClick={() => addPoints(side, -1)}
                                        disabled={activeRound[side] <= 0}
                                    >
                                        <Minus className="size-4" />
                                    </Button>
                                    <Input
                                        type="number"
                                        min={0}
                                        value={activeRound[side]}
                                        onChange={(e) =>
                                            patchRound(activeRoundIndex, {
                                                [side]: Number(e.target.value),
                                            })
                                        }
                                        className="h-16 w-20 rounded-xl text-center text-3xl font-black"
                                    />
                                    <Button
                                        type="button"
                                        variant="default"
                                        size="icon"
                                        className="h-10 w-10 rounded-xl shadow-sm"
                                        onClick={() => addPoints(side, 1)}
                                    >
                                        <Plus className="size-4" />
                                    </Button>
                                </div>

                                <div className="flex flex-wrap justify-center gap-1.5">
                                    {quickScores.map((quick) => (
                                        <Button
                                            key={quick.label}
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            className="rounded-lg text-xs"
                                            onClick={() =>
                                                addPoints(side, quick.value)
                                            }
                                        >
                                            +{quick.value}
                                            {quick.label
                                                ? ` ${quick.label}`
                                                : ''}
                                        </Button>
                                    ))}
                                </div>

                                <div className="w-full space-y-1.5 border-t border-border/50 pt-3">
                                    {penalties.map((kind) => {
                                        const count = penaltyCount(
                                            activeRound,
                                            side,
                                            kind.key,
                                        );
                                        return (
                                            <div
                                                key={kind.key}
                                                className="flex items-center justify-between gap-2 text-xs"
                                            >
                                                <span className="flex flex-col">
                                                    <span className="font-semibold text-muted-foreground">
                                                        {kind.label}
                                                    </span>
                                                    {kind.key === HANDA_KEY ? (
                                                        <span className="text-[10px] text-amber-600 dark:text-amber-400">
                                                            Match:{' '}
                                                            {handaStatus(
                                                                handaOffenses(
                                                                    rounds,
                                                                    side,
                                                                ),
                                                            )}
                                                        </span>
                                                    ) : null}
                                                </span>
                                                <div className="flex items-center gap-1.5">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="icon"
                                                        className="h-7 w-7 rounded-lg"
                                                        disabled={count <= 0}
                                                        onClick={() =>
                                                            changePenalty(
                                                                side,
                                                                kind.key,
                                                                -1,
                                                            )
                                                        }
                                                    >
                                                        <Minus className="size-3" />
                                                    </Button>
                                                    <span className="w-6 text-center font-mono text-sm font-bold">
                                                        {count}
                                                    </span>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="icon"
                                                        className="h-7 w-7 rounded-lg"
                                                        onClick={() =>
                                                            changePenalty(
                                                                side,
                                                                kind.key,
                                                                1,
                                                            )
                                                        }
                                                    >
                                                        <Plus className="size-3" />
                                                    </Button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>

                    {showDecisionPanel ? (
                        <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-4">
                            <p className="text-xs font-semibold text-foreground">
                                {roundIsTied
                                    ? 'This round is level on points. Pick the round winner and how it was decided.'
                                    : 'This round was decided other than on points.'}
                            </p>
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                                {SIDES.map((side) => (
                                    <Button
                                        key={side}
                                        type="button"
                                        variant={
                                            activeRound.winner === side
                                                ? 'default'
                                                : 'outline'
                                        }
                                        className="h-11 min-w-0 rounded-xl"
                                        onClick={() =>
                                            patchRound(activeRoundIndex, {
                                                winner: side,
                                            })
                                        }
                                    >
                                        <span className="truncate">
                                            {names[side]} wins
                                        </span>
                                    </Button>
                                ))}
                                <Select
                                    value={activeRound.decided_by ?? ''}
                                    onValueChange={(value) =>
                                        patchRound(activeRoundIndex, {
                                            decided_by: value,
                                        })
                                    }
                                >
                                    <SelectTrigger className="h-11 rounded-xl">
                                        <SelectValue placeholder="Decided by…" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {tiebreaks.map((option) => (
                                            <SelectItem
                                                key={option}
                                                value={option}
                                            >
                                                {option}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    ) : null}

                    <div className="grid grid-cols-1 gap-4 border-t border-border/50 pt-2 md:grid-cols-3">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground">
                                Official weight division
                            </label>
                            {isFixedDivision ? (
                                <div className="flex h-11 items-center justify-between rounded-xl border border-border/60 bg-muted/40 px-3.5">
                                    <span className="text-sm font-bold text-foreground">
                                        {currentDivision}
                                    </span>
                                    <Badge
                                        variant="outline"
                                        className="border-primary/40 bg-primary/10 text-[10px] font-bold text-primary"
                                    >
                                        Fixed
                                    </Badge>
                                </div>
                            ) : (
                                <Select
                                    value={selectedDivision}
                                    onValueChange={(newDivision) => {
                                        setSelectedDivision(newDivision);
                                        commit(rounds, method, newDivision);
                                    }}
                                >
                                    <SelectTrigger className="h-11 rounded-xl">
                                        <SelectValue placeholder="Select division" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {weightOptions.map((weight) => (
                                            <SelectItem
                                                key={weight}
                                                value={weight}
                                            >
                                                {weight}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground">
                                Decision / Victory Method
                            </label>
                            <Select
                                value={method}
                                onValueChange={handleMethodChange}
                            >
                                <SelectTrigger className="h-11 rounded-xl">
                                    <SelectValue placeholder="Select method" />
                                </SelectTrigger>
                                <SelectContent>
                                    {methodOptions.map((m) => (
                                        <SelectItem key={m} value={m}>
                                            {m}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="flex items-end justify-end">
                            <Button
                                type="button"
                                variant={
                                    activeRound.is_completed
                                        ? 'secondary'
                                        : 'outline'
                                }
                                disabled={
                                    !activeRound.is_completed &&
                                    activeRoundNeedsDecision
                                }
                                onClick={() =>
                                    activeRound.is_completed
                                        ? patchRound(activeRoundIndex, {
                                              is_completed: false,
                                          })
                                        : setConfirmRoundIndex(activeRoundIndex)
                                }
                                className="h-11 w-full gap-2 rounded-xl font-bold md:w-auto"
                            >
                                <CheckCircle2 className="size-4 text-emerald-500" />
                                {activeRound.is_completed
                                    ? 'Round Completed'
                                    : 'Mark Round Completed'}
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Dialog
                open={confirmRound !== null}
                onOpenChange={(open) => !open && setConfirmRoundIndex(null)}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    <DialogHeader>
                        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                            <CheckCircle2 className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">
                            Complete Round {confirmRound?.round}?
                        </DialogTitle>
                        <DialogDescription className="text-center text-sm break-words">
                            <span className="font-semibold text-foreground">
                                {homeName} {confirmRound?.home ?? 0} –{' '}
                                {confirmRound?.away ?? 0} {awayName}
                            </span>
                            <br />
                            {confirmRoundWinner
                                ? `${names[confirmRoundWinner]} wins this round${
                                      confirmRound?.decided_by
                                          ? ` (${confirmRound.decided_by})`
                                          : ''
                                  }.`
                                : 'No winner has been recorded for this round.'}{' '}
                            You can reopen the round afterwards if you need to
                            correct it.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 gap-2 sm:justify-center">
                        <Button
                            variant="outline"
                            className="rounded-xl"
                            onClick={() => setConfirmRoundIndex(null)}
                        >
                            Keep Scoring
                        </Button>
                        <Button
                            className="gap-2 rounded-xl"
                            onClick={() => {
                                if (confirmRoundIndex !== null) {
                                    patchRound(confirmRoundIndex, {
                                        is_completed: true,
                                    });
                                }
                                setConfirmRoundIndex(null);
                            }}
                        >
                            <CheckCircle2 className="size-4" /> Complete Round
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
