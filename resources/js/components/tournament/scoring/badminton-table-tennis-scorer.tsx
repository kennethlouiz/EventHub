import { Award, CheckCircle2, Minus, Plus, Trophy } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    BadmintonTeamTieScorer,
    isSdsTeamTie,
} from './badminton-team-tie-scorer';

export interface RacketGame {
    set_number: number;
    home: number;
    away: number;
    is_completed: boolean;
}

export interface RacketScoreDetails {
    sets: RacketGame[];
    target_sets?: number;
}

interface RacketScorerProps {
    homeName: string;
    awayName: string;
    sportType?: string | null;
    scoreDetails?: RacketScoreDetails | null;
    onChange: (
        details: RacketScoreDetails,
        homeSummary: number,
        awaySummary: number,
    ) => void;
}

export function BadmintonTableTennisScorer({
    homeName,
    awayName,
    sportType,
    scoreDetails,
    onChange,
}: RacketScorerProps) {
    if (isSdsTeamTie(sportType)) {
        return (
            <BadmintonTeamTieScorer
                homeName={homeName}
                awayName={awayName}
                sportType={sportType}
                scoreDetails={scoreDetails as never}
                onChange={(details, homeSummary, awaySummary) =>
                    onChange(details as never, homeSummary, awaySummary)
                }
            />
        );
    }

    return (
        <RacketSetScorer
            homeName={homeName}
            awayName={awayName}
            sportType={sportType}
            scoreDetails={scoreDetails}
            onChange={onChange}
        />
    );
}

function RacketSetScorer({
    homeName,
    awayName,
    sportType,
    scoreDetails,
    onChange,
}: RacketScorerProps) {
    const isTableTennis = sportType?.toLowerCase().includes('table tennis');
    const isSepakTakraw = sportType?.toLowerCase().includes('sepak takraw');

    const targetSets = 2;
    const maxGames = 3;
    const targetPoints = isTableTennis ? 11 : isSepakTakraw ? 15 : 21;
    const suddenDeathCap = isTableTennis ? null : isSepakTakraw ? 17 : 30;

    const sets: RacketGame[] = useMemo(() => {
        if (scoreDetails?.sets && scoreDetails.sets.length > 0) {
            return scoreDetails.sets;
        }
        const initial: RacketGame[] = [];
        for (let i = 1; i <= maxGames; i++) {
            initial.push({
                set_number: i,
                home: 0,
                away: 0,
                is_completed: false,
            });
        }
        return initial;
    }, [scoreDetails, maxGames]);

    const [activeGameIndex, setActiveGameIndex] = useState<number>(() => {
        const uncompletedIdx = sets.findIndex((s) => !s.is_completed);
        return uncompletedIdx >= 0
            ? uncompletedIdx
            : Math.max(0, sets.length - 1);
    });

    const activeGame = sets[activeGameIndex] ?? sets[0];

    // Summary calculation
    const homeGamesWon = sets.filter(
        (s) => s.is_completed && s.home > s.away,
    ).length;
    const awayGamesWon = sets.filter(
        (s) => s.is_completed && s.away > s.home,
    ).length;
    const matchWinner =
        homeGamesWon >= targetSets
            ? 'home'
            : awayGamesWon >= targetSets
              ? 'away'
              : null;

    const homePoints = activeGame.home;
    const awayPoints = activeGame.away;
    const isDeuce =
        homePoints >= targetPoints - 1 && awayPoints >= targetPoints - 1;
    const pointDiff = Math.abs(homePoints - awayPoints);

    // Winning conditions: reached cap OR (reached targetPoints AND 2-pt margin)
    const reachedCap =
        suddenDeathCap !== null &&
        (homePoints >= suddenDeathCap || awayPoints >= suddenDeathCap);
    const canCompleteActiveGame =
        reachedCap ||
        ((homePoints >= targetPoints || awayPoints >= targetPoints) &&
            pointDiff >= 2);
    const gameLeader =
        homePoints > awayPoints
            ? 'home'
            : awayPoints > homePoints
              ? 'away'
              : null;

    const updateGame = (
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

    const toggleGameCompletion = () => {
        const nextStatus = !activeGame.is_completed;
        updateGame(
            activeGameIndex,
            activeGame.home,
            activeGame.away,
            nextStatus,
        );
        if (nextStatus && activeGameIndex < maxGames - 1 && !matchWinner) {
            setActiveGameIndex(activeGameIndex + 1);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/40 p-4">
                <div>
                    <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                        {isTableTennis
                            ? 'Table Tennis'
                            : isSepakTakraw
                              ? 'Sepak Takraw'
                              : 'Badminton'}{' '}
                        Match (Best of {maxGames})
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                        <span className="text-xl font-black">
                            {homeGamesWon} – {awayGamesWon}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            games won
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
                        First to {targetSets} games wins
                    </Badge>
                )}
            </div>

            {/* Games Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {sets.slice(0, maxGames).map((g, idx) => {
                    const isSelected = activeGameIndex === idx;
                    return (
                        <Button
                            key={g.set_number}
                            type="button"
                            size="sm"
                            variant={isSelected ? 'default' : 'outline'}
                            onClick={() => setActiveGameIndex(idx)}
                            className="shrink-0 gap-1.5 rounded-xl text-xs"
                        >
                            <span>Game {g.set_number}</span>
                            <span className="font-mono font-bold">
                                ({g.home}–{g.away})
                            </span>
                            {g.is_completed && (
                                <CheckCircle2 className="size-3 text-emerald-400" />
                            )}
                        </Button>
                    );
                })}
            </div>

            {/* Active Game Card */}
            <Card className="border-primary/20 bg-card shadow-sm">
                <CardContent className="space-y-6 p-6">
                    <div className="flex items-center justify-between border-b border-border/60 pb-3">
                        <div>
                            <h4 className="text-base font-black">
                                Game {activeGame.set_number} Scoring
                            </h4>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                First to {targetPoints} pts (win by 2)
                                {suddenDeathCap
                                    ? `, sudden-death cap at ${suddenDeathCap} pts`
                                    : ''}
                                .
                            </p>
                        </div>
                        {isDeuce && (
                            <Badge
                                variant="destructive"
                                className="animate-pulse"
                            >
                                DEUCE: 2-Point Lead Needed
                            </Badge>
                        )}
                    </div>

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
                                        updateGame(
                                            activeGameIndex,
                                            activeGame.home - 1,
                                            activeGame.away,
                                        )
                                    }
                                    disabled={activeGame.home <= 0}
                                >
                                    <Minus className="size-4" />
                                </Button>
                                <Input
                                    type="number"
                                    min={0}
                                    value={activeGame.home}
                                    onChange={(e) =>
                                        updateGame(
                                            activeGameIndex,
                                            Number(e.target.value),
                                            activeGame.away,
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
                                        updateGame(
                                            activeGameIndex,
                                            activeGame.home + 1,
                                            activeGame.away,
                                        )
                                    }
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </div>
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
                                        updateGame(
                                            activeGameIndex,
                                            activeGame.home,
                                            activeGame.away - 1,
                                        )
                                    }
                                    disabled={activeGame.away <= 0}
                                >
                                    <Minus className="size-4" />
                                </Button>
                                <Input
                                    type="number"
                                    min={0}
                                    value={activeGame.away}
                                    onChange={(e) =>
                                        updateGame(
                                            activeGameIndex,
                                            activeGame.home,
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
                                        updateGame(
                                            activeGameIndex,
                                            activeGame.home,
                                            activeGame.away + 1,
                                        )
                                    }
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 pt-4">
                        <div className="text-xs text-muted-foreground">
                            {canCompleteActiveGame ? (
                                <span className="flex items-center gap-1 font-semibold text-emerald-600">
                                    <CheckCircle2 className="size-3.5" />
                                    {gameLeader === 'home'
                                        ? homeName
                                        : awayName}{' '}
                                    reached winning score!
                                </span>
                            ) : (
                                <span>
                                    Need at least {targetPoints} points with a
                                    2-pt margin.
                                </span>
                            )}
                        </div>

                        <Button
                            type="button"
                            variant={
                                activeGame.is_completed
                                    ? 'secondary'
                                    : 'default'
                            }
                            onClick={toggleGameCompletion}
                            disabled={
                                !canCompleteActiveGame &&
                                !activeGame.is_completed
                            }
                            className="gap-2 rounded-xl font-bold"
                        >
                            {activeGame.is_completed ? (
                                <>
                                    <CheckCircle2 className="size-4 text-emerald-500" />
                                    Game Finished (Re-open)
                                </>
                            ) : (
                                <>
                                    <Award className="size-4" />
                                    Confirm Game {activeGame.set_number} Winner
                                </>
                            )}
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
