import {
    Award,
    CheckCircle2,
    ChevronRight,
    Minus,
    Plus,
    Trophy,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export interface VolleyballSet {
    set_number: number;
    home: number;
    away: number;
    is_completed: boolean;
}

export interface VolleyballScoreDetails {
    sets: VolleyballSet[];
    target_sets?: number;
}

interface VolleyballScorerProps {
    homeName: string;
    awayName: string;
    scoreDetails?: VolleyballScoreDetails | null;
    onChange: (
        details: VolleyballScoreDetails,
        homeSummary: number,
        awaySummary: number,
    ) => void;
}

export function VolleyballScorer({
    homeName,
    awayName,
    scoreDetails,
    onChange,
}: VolleyballScorerProps) {
    const targetSets = scoreDetails?.target_sets ?? 2; // Best of 3
    const maxSets = targetSets === 2 ? 3 : 5;

    // Initialize sets if empty
    const sets: VolleyballSet[] = useMemo(() => {
        if (scoreDetails?.sets && scoreDetails.sets.length > 0) {
            return scoreDetails.sets;
        }
        return [
            { set_number: 1, home: 0, away: 0, is_completed: false },
            { set_number: 2, home: 0, away: 0, is_completed: false },
            { set_number: 3, home: 0, away: 0, is_completed: false },
        ];
    }, [scoreDetails]);

    const [activeSetIndex, setActiveSetIndex] = useState<number>(() => {
        const uncompletedIdx = sets.findIndex((s) => !s.is_completed);
        return uncompletedIdx >= 0
            ? uncompletedIdx
            : Math.max(0, sets.length - 1);
    });

    const activeSet = sets[activeSetIndex] ?? sets[0];
    const isDecidingSet = activeSet.set_number === maxSets;
    const targetPoints = isDecidingSet ? 15 : 20;

    // Calculate sets won
    const homeSetsWon = sets.filter(
        (s) => s.is_completed && s.home > s.away,
    ).length;
    const awaySetsWon = sets.filter(
        (s) => s.is_completed && s.away > s.home,
    ).length;
    const matchWinner =
        homeSetsWon >= targetSets
            ? 'home'
            : awaySetsWon >= targetSets
              ? 'away'
              : null;

    // Check if current set has a valid winner
    const homePoints = activeSet.home;
    const awayPoints = activeSet.away;
    const isDeuce =
        homePoints >= targetPoints - 1 && awayPoints >= targetPoints - 1;
    const pointDiff = Math.abs(homePoints - awayPoints);
    const canCompleteActiveSet =
        (homePoints >= targetPoints || awayPoints >= targetPoints) &&
        pointDiff >= 2;
    const setLeader =
        homePoints > awayPoints
            ? 'home'
            : awayPoints > homePoints
              ? 'away'
              : null;

    const updateSet = (
        index: number,
        newHome: number,
        newAway: number,
        completed?: boolean,
    ) => {
        const nextSets = sets.map((s, idx) => {
            if (idx === index) {
                return {
                    ...s,
                    home: Math.max(0, newHome),
                    away: Math.max(0, newAway),
                    is_completed:
                        completed !== undefined ? completed : s.is_completed,
                };
            }
            return s;
        });

        const newHomeWon = nextSets.filter(
            (s) => s.is_completed && s.home > s.away,
        ).length;
        const newAwayWon = nextSets.filter(
            (s) => s.is_completed && s.away > s.home,
        ).length;

        onChange(
            { sets: nextSets, target_sets: targetSets },
            newHomeWon,
            newAwayWon,
        );
    };

    const toggleSetCompletion = () => {
        const nextStatus = !activeSet.is_completed;
        updateSet(activeSetIndex, activeSet.home, activeSet.away, nextStatus);
        if (nextStatus && activeSetIndex < maxSets - 1 && !matchWinner) {
            setActiveSetIndex(activeSetIndex + 1);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header / Sets Won Display */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/40 p-4">
                <div>
                    <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                        Volleyball Match Status (Best of {maxSets})
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                        <span className="text-xl font-black">
                            {homeSetsWon} – {awaySetsWon}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            sets won
                        </span>
                    </div>
                </div>

                {matchWinner ? (
                    <Badge className="gap-1.5 bg-emerald-600 px-3 py-1 font-bold text-white">
                        <Trophy className="size-3.5" />
                        {matchWinner === 'home' ? homeName : awayName} Wins
                        Match!
                    </Badge>
                ) : (
                    <Badge
                        variant="outline"
                        className="border-primary/30 bg-primary/5 text-primary"
                    >
                        First to {targetSets} sets wins
                    </Badge>
                )}
            </div>

            {/* Set Selection Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {sets.slice(0, maxSets).map((set, idx) => {
                    const isSelected = activeSetIndex === idx;
                    const isDone = set.is_completed;
                    const leader =
                        set.home > set.away
                            ? homeName
                            : set.away > set.home
                              ? awayName
                              : null;

                    return (
                        <Button
                            key={set.set_number}
                            type="button"
                            size="sm"
                            variant={isSelected ? 'default' : 'outline'}
                            onClick={() => setActiveSetIndex(idx)}
                            className="shrink-0 gap-1.5 rounded-xl text-xs"
                        >
                            <span>Set {set.set_number}</span>
                            <span className="font-mono font-bold">
                                ({set.home}–{set.away})
                            </span>
                            {isDone && (
                                <CheckCircle2 className="size-3 text-emerald-400" />
                            )}
                        </Button>
                    );
                })}
            </div>

            {/* Active Set Live Scorer Card */}
            <Card className="border-primary/20 bg-card shadow-sm">
                <CardContent className="space-y-6 p-6">
                    <div className="flex items-center justify-between border-b border-border/60 pb-3">
                        <div>
                            <h4 className="flex items-center gap-2 text-base font-black">
                                Set {activeSet.set_number} Scoring
                                {isDecidingSet && (
                                    <Badge
                                        variant="secondary"
                                        className="bg-amber-500/10 text-[10px] text-amber-500"
                                    >
                                        Deciding Set (First to 15)
                                    </Badge>
                                )}
                            </h4>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                First to {targetPoints} points, must win by 2
                                points.
                            </p>
                        </div>
                        {isDeuce && (
                            <Badge
                                variant="destructive"
                                className="animate-pulse"
                            >
                                DEUCE: 2-Point Margin Required
                            </Badge>
                        )}
                    </div>

                    {/* Scores Grid */}
                    <div className="grid grid-cols-2 items-center gap-6">
                        {/* Home Team */}
                        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border/50 bg-muted/20 p-4">
                            <span className="max-w-full truncate text-center text-sm font-bold">
                                {homeName}
                            </span>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="h-10 w-10 rounded-xl"
                                    onClick={() =>
                                        updateSet(
                                            activeSetIndex,
                                            activeSet.home - 1,
                                            activeSet.away,
                                        )
                                    }
                                    disabled={activeSet.home <= 0}
                                >
                                    <Minus className="size-4" />
                                </Button>
                                <Input
                                    type="number"
                                    min={0}
                                    value={activeSet.home}
                                    onChange={(e) =>
                                        updateSet(
                                            activeSetIndex,
                                            Number(e.target.value),
                                            activeSet.away,
                                        )
                                    }
                                    className="h-16 w-20 rounded-xl text-center text-3xl font-black"
                                />
                                <Button
                                    type="button"
                                    variant="default"
                                    size="icon"
                                    className="h-10 w-10 rounded-xl shadow-sm"
                                    onClick={() =>
                                        updateSet(
                                            activeSetIndex,
                                            activeSet.home + 1,
                                            activeSet.away,
                                        )
                                    }
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </div>
                            <span className="text-[11px] font-medium text-muted-foreground">
                                {activeSet.home >= targetPoints - 1 &&
                                activeSet.home > activeSet.away
                                    ? 'Set Point'
                                    : ''}
                            </span>
                        </div>

                        {/* Away Team */}
                        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border/50 bg-muted/20 p-4">
                            <span className="max-w-full truncate text-center text-sm font-bold">
                                {awayName}
                            </span>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="h-10 w-10 rounded-xl"
                                    onClick={() =>
                                        updateSet(
                                            activeSetIndex,
                                            activeSet.home,
                                            activeSet.away - 1,
                                        )
                                    }
                                    disabled={activeSet.away <= 0}
                                >
                                    <Minus className="size-4" />
                                </Button>
                                <Input
                                    type="number"
                                    min={0}
                                    value={activeSet.away}
                                    onChange={(e) =>
                                        updateSet(
                                            activeSetIndex,
                                            activeSet.home,
                                            Number(e.target.value),
                                        )
                                    }
                                    className="h-16 w-20 rounded-xl text-center text-3xl font-black"
                                />
                                <Button
                                    type="button"
                                    variant="default"
                                    size="icon"
                                    className="h-10 w-10 rounded-xl shadow-sm"
                                    onClick={() =>
                                        updateSet(
                                            activeSetIndex,
                                            activeSet.home,
                                            activeSet.away + 1,
                                        )
                                    }
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </div>
                            <span className="text-[11px] font-medium text-muted-foreground">
                                {activeSet.away >= targetPoints - 1 &&
                                activeSet.away > activeSet.home
                                    ? 'Set Point'
                                    : ''}
                            </span>
                        </div>
                    </div>

                    {/* Set Complete Action */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 pt-4">
                        <div className="text-xs text-muted-foreground">
                            {canCompleteActiveSet ? (
                                <span className="flex items-center gap-1 font-semibold text-emerald-600">
                                    <CheckCircle2 className="size-3.5" />
                                    {setLeader === 'home'
                                        ? homeName
                                        : awayName}{' '}
                                    reached winning score!
                                </span>
                            ) : (
                                <span>
                                    Need at least {targetPoints} pts with a 2-pt
                                    margin to finish set.
                                </span>
                            )}
                        </div>

                        <Button
                            type="button"
                            variant={
                                activeSet.is_completed ? 'secondary' : 'default'
                            }
                            onClick={toggleSetCompletion}
                            disabled={
                                !canCompleteActiveSet && !activeSet.is_completed
                            }
                            className="gap-2 rounded-xl font-bold"
                        >
                            {activeSet.is_completed ? (
                                <>
                                    <CheckCircle2 className="size-4 text-emerald-500" />
                                    Set Finished (Click to Re-open)
                                </>
                            ) : (
                                <>
                                    <Award className="size-4" />
                                    Confirm Set {activeSet.set_number} Winner
                                </>
                            )}
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
