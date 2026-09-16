import { CheckCircle2, Clock, Gamepad2, Trophy } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export interface EsportsGame {
    game_number: number;
    winner: 'home' | 'away' | null;
    home_stat?: number;
    away_stat?: number;
    duration?: string;
}

export interface EsportsScoreDetails {
    games: EsportsGame[];
    target_sets?: number;
}

interface EsportsScorerProps {
    homeName: string;
    awayName: string;
    sportType?: string | null;
    scoreDetails?: EsportsScoreDetails | null;
    onChange: (
        details: EsportsScoreDetails,
        homeMapsWon: number,
        awayMapsWon: number,
    ) => void;
}

export function EsportsScorer({
    homeName,
    awayName,
    sportType,
    scoreDetails,
    onChange,
}: EsportsScorerProps) {
    const isValorant = sportType?.toLowerCase().includes('valorant');
    const statLabel = isValorant ? 'Rounds Won' : 'Kills';
    const targetSets = scoreDetails?.target_sets ?? 2; // Best of 3
    const maxGames = targetSets * 2 - 1;

    const games: EsportsGame[] = useMemo(() => {
        if (scoreDetails?.games && scoreDetails.games.length > 0) {
            return scoreDetails.games;
        }
        const initial: EsportsGame[] = [];
        for (let i = 1; i <= maxGames; i++) {
            initial.push({
                game_number: i,
                winner: null,
                home_stat: 0,
                away_stat: 0,
            });
        }
        return initial;
    }, [scoreDetails, maxGames]);

    const [activeGameIndex, setActiveGameIndex] = useState<number>(0);
    const activeGame = games[activeGameIndex] ?? games[0];

    const homeMapsWon = games.filter((g) => g.winner === 'home').length;
    const awayMapsWon = games.filter((g) => g.winner === 'away').length;
    const seriesWinner =
        homeMapsWon >= targetSets
            ? 'home'
            : awayMapsWon >= targetSets
              ? 'away'
              : null;

    const updateGame = (index: number, updates: Partial<EsportsGame>) => {
        const nextGames = games.map((g, idx) => {
            if (idx === index) {
                return { ...g, ...updates };
            }
            return g;
        });

        const newHomeWon = nextGames.filter((g) => g.winner === 'home').length;
        const newAwayWon = nextGames.filter((g) => g.winner === 'away').length;

        onChange(
            { games: nextGames, target_sets: targetSets },
            newHomeWon,
            newAwayWon,
        );
    };

    const changeSeriesLength = (nextTarget: number) => {
        const nextMaxGames = nextTarget * 2 - 1;
        const nextGames = Array.from(
            { length: nextMaxGames },
            (_, index) =>
                games[index] ?? {
                    game_number: index + 1,
                    winner: null,
                    home_stat: 0,
                    away_stat: 0,
                },
        );
        onChange(
            { games: nextGames, target_sets: nextTarget },
            nextGames.filter((game) => game.winner === 'home').length,
            nextGames.filter((game) => game.winner === 'away').length,
        );
        setActiveGameIndex(0);
    };

    return (
        <div className="space-y-6">
            {/* Series Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/40 p-4">
                <div>
                    <span className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                        <Gamepad2 className="size-3.5 text-primary" />{' '}
                        {sportType ?? 'Esports'} Series (Best of {maxGames})
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                        <span className="text-xl font-black">
                            {homeMapsWon} – {awayMapsWon}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            maps won
                        </span>
                    </div>
                </div>

                {seriesWinner ? (
                    <Badge className="gap-1.5 bg-emerald-600 px-3 py-1 font-bold text-white">
                        <Trophy className="size-3.5" />
                        {seriesWinner === 'home' ? homeName : awayName} Wins
                        Series!
                    </Badge>
                ) : (
                    <Badge
                        variant="outline"
                        className="border-primary/30 bg-primary/5 text-primary"
                    >
                        First to {targetSets} maps wins
                    </Badge>
                )}
            </div>

            {/* Games Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {games.slice(0, maxGames).map((g, idx) => {
                    const isSelected = activeGameIndex === idx;
                    const winnerName =
                        g.winner === 'home'
                            ? homeName
                            : g.winner === 'away'
                              ? awayName
                              : null;

                    return (
                        <Button
                            key={g.game_number}
                            type="button"
                            size="sm"
                            variant={isSelected ? 'default' : 'outline'}
                            onClick={() => setActiveGameIndex(idx)}
                            className="shrink-0 gap-1.5 rounded-xl text-xs"
                        >
                            <span>Game {g.game_number}</span>
                            {winnerName && (
                                <span className="text-[10px] font-bold text-emerald-400">
                                    ({winnerName.slice(0, 4)} W)
                                </span>
                            )}
                        </Button>
                    );
                })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                    Series format:
                </span>
                {[1, 2, 3, 4].map((target) => (
                    <Button
                        key={target}
                        type="button"
                        size="sm"
                        variant={targetSets === target ? 'default' : 'outline'}
                        onClick={() => changeSeriesLength(target)}
                    >
                        Best of {target * 2 - 1}
                    </Button>
                ))}
            </div>

            {/* Active Game Card */}
            <Card className="border-primary/20 bg-card shadow-sm">
                <CardContent className="space-y-6 p-6">
                    <div className="flex items-center justify-between border-b border-border/60 pb-3">
                        <div>
                            <h4 className="text-base font-black">
                                Game {activeGame.game_number} Result
                            </h4>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Select the game winner and optionally enter{' '}
                                {statLabel.toLowerCase()} and match duration.
                            </p>
                        </div>
                    </div>

                    {/* Winner Selection Buttons */}
                    <div className="grid grid-cols-2 gap-4">
                        <Button
                            type="button"
                            variant={
                                activeGame.winner === 'home'
                                    ? 'default'
                                    : 'outline'
                            }
                            onClick={() =>
                                updateGame(activeGameIndex, { winner: 'home' })
                            }
                            className="flex h-16 flex-col items-center justify-center gap-1 rounded-2xl font-bold"
                        >
                            <span className="max-w-full truncate">
                                {homeName}
                            </span>
                            <span className="text-xs opacity-80">
                                Wins Game {activeGame.game_number}
                            </span>
                        </Button>

                        <Button
                            type="button"
                            variant={
                                activeGame.winner === 'away'
                                    ? 'default'
                                    : 'outline'
                            }
                            onClick={() =>
                                updateGame(activeGameIndex, { winner: 'away' })
                            }
                            className="flex h-16 flex-col items-center justify-center gap-1 rounded-2xl font-bold"
                        >
                            <span className="max-w-full truncate">
                                {awayName}
                            </span>
                            <span className="text-xs opacity-80">
                                Wins Game {activeGame.game_number}
                            </span>
                        </Button>
                    </div>

                    {/* Game Stats inputs */}
                    <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-3">
                        <div className="space-y-1.5">
                            <label className="block truncate text-xs font-semibold text-foreground">
                                {homeName} {statLabel}
                            </label>
                            <Input
                                type="number"
                                min={0}
                                value={activeGame.home_stat ?? ''}
                                onChange={(e) =>
                                    updateGame(activeGameIndex, {
                                        home_stat: Number(e.target.value),
                                    })
                                }
                                placeholder="0"
                                className="h-11 rounded-xl"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="block truncate text-xs font-semibold text-foreground">
                                {awayName} {statLabel}
                            </label>
                            <Input
                                type="number"
                                min={0}
                                value={activeGame.away_stat ?? ''}
                                onChange={(e) =>
                                    updateGame(activeGameIndex, {
                                        away_stat: Number(e.target.value),
                                    })
                                }
                                placeholder="0"
                                className="h-11 rounded-xl"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground">
                                Duration (mm:ss)
                            </label>
                            <Input
                                type="text"
                                placeholder="e.g. 16:45"
                                value={activeGame.duration ?? ''}
                                onChange={(e) =>
                                    updateGame(activeGameIndex, {
                                        duration: e.target.value,
                                    })
                                }
                                className="h-11 rounded-xl"
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
