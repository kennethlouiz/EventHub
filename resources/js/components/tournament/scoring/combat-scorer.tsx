import { Award, CheckCircle2, Flame, Minus, Plus, Shield, Swords, Trophy } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export interface CombatRound {
    round: number;
    home: number;
    away: number;
    is_completed?: boolean;
}

export interface CombatScoreDetails {
    rounds: CombatRound[];
    method: string;
}

interface CombatScorerProps {
    homeName: string;
    awayName: string;
    sportType?: string | null;
    scoreDetails?: CombatScoreDetails | null;
    onChange: (details: CombatScoreDetails, homeScore: number, awayScore: number) => void;
}

const COMBAT_METHODS = [
    'Points (PTF)',
    'Point Gap (PTG)',
    'Knockout (KO)',
    'Referee Stops Contest (RSC)',
    'Disqualification (DSQ)',
    'Superiority (SUP)',
    'Withdrawal (WDR)',
];

export function CombatScorer({
    homeName,
    awayName,
    sportType,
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

    const [activeRoundIndex, setActiveRoundIndex] = useState<number>(0);
    const activeRound = rounds[activeRoundIndex] ?? rounds[0];

    const homeRoundsWon = rounds.filter((r) => r.is_completed && r.home > r.away).length;
    const awayRoundsWon = rounds.filter((r) => r.is_completed && r.away > r.home).length;
    const homeTotal = rounds.reduce((sum, r) => sum + r.home, 0);
    const awayTotal = rounds.reduce((sum, r) => sum + r.away, 0);

    const updateRound = (index: number, newHome: number, newAway: number, completed?: boolean) => {
        const nextRounds = rounds.map((r, idx) => {
            if (idx === index) {
                return {
                    ...r,
                    home: Math.max(0, newHome),
                    away: Math.max(0, newAway),
                    is_completed: completed !== undefined ? completed : r.is_completed,
                };
            }
            return r;
        });

        const newHomeRounds = nextRounds.filter((r) => r.is_completed && r.home > r.away).length;
        const newAwayRounds = nextRounds.filter((r) => r.is_completed && r.away > r.home).length;
        const newHomeTotal = nextRounds.reduce((sum, r) => sum + r.home, 0);
        const newAwayTotal = nextRounds.reduce((sum, r) => sum + r.away, 0);

        onChange(
            { rounds: nextRounds, method },
            newHomeRounds > 0 || newAwayRounds > 0 ? newHomeRounds : newHomeTotal,
            newHomeRounds > 0 || newAwayRounds > 0 ? newAwayRounds : newAwayTotal,
        );
    };

    const handleMethodChange = (newMethod: string) => {
        setMethod(newMethod);
        onChange(
            { rounds, method: newMethod },
            homeRoundsWon > 0 || awayRoundsWon > 0 ? homeRoundsWon : homeTotal,
            homeRoundsWon > 0 || awayRoundsWon > 0 ? awayRoundsWon : awayTotal,
        );
    };

    return (
        <div className="space-y-6">
            {/* Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-muted/40 border border-border/70">
                <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Swords className="size-3.5 text-primary" /> {sportType ?? 'Combat'} Match (3 Rounds)
                    </span>
                    <div className="flex items-center gap-2 mt-1">
                        <span className="text-xl font-black">
                            {homeTotal} – {awayTotal}
                        </span>
                        <span className="text-xs text-muted-foreground">total points</span>
                        {homeRoundsWon > 0 || awayRoundsWon > 0 ? (
                            <Badge variant="secondary" className="text-xs ml-2">
                                {homeRoundsWon}–{awayRoundsWon} rounds
                            </Badge>
                        ) : null}
                    </div>
                </div>

                <Badge variant="outline" className="border-primary/30 text-primary bg-primary/5">
                    {method}
                </Badge>
            </div>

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
                            className="rounded-xl gap-1.5 text-xs shrink-0"
                        >
                            <span>Round {r.round}</span>
                            <span className="font-mono font-bold">
                                ({r.home}–{r.away})
                            </span>
                            {r.is_completed && <CheckCircle2 className="size-3 text-emerald-400" />}
                        </Button>
                    );
                })}
            </div>

            {/* Active Round Card */}
            <Card className="border-primary/20 bg-card shadow-sm">
                <CardContent className="p-6 space-y-6">
                    <div className="flex items-center justify-between pb-3 border-b border-border/60">
                        <h4 className="font-black text-base">
                            Round {activeRound.round} Scoring
                        </h4>
                        <span className="text-xs text-muted-foreground">
                            Tap + / - to score strikes, kicks & penalties.
                        </span>
                    </div>

                    <div className="grid grid-cols-2 gap-6 items-center">
                        {/* Home Team */}
                        <div className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-muted/20 border border-border/50">
                            <span className="text-sm font-bold text-center truncate max-w-full">
                                {homeName}
                            </span>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="h-10 w-10 rounded-xl"
                                    onClick={() => updateRound(activeRoundIndex, activeRound.home - 1, activeRound.away)}
                                    disabled={activeRound.home <= 0}
                                >
                                    <Minus className="size-4" />
                                </Button>
                                <Input
                                    type="number"
                                    min={0}
                                    value={activeRound.home}
                                    onChange={(e) => updateRound(activeRoundIndex, Number(e.target.value), activeRound.away)}
                                    className="w-20 h-16 text-center text-3xl font-black rounded-xl"
                                />
                                <Button
                                    type="button"
                                    variant="default"
                                    size="icon"
                                    className="h-10 w-10 rounded-xl shadow-sm"
                                    onClick={() => updateRound(activeRoundIndex, activeRound.home + 1, activeRound.away)}
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </div>
                        </div>

                        {/* Away Team */}
                        <div className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-muted/20 border border-border/50">
                            <span className="text-sm font-bold text-center truncate max-w-full">
                                {awayName}
                            </span>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="h-10 w-10 rounded-xl"
                                    onClick={() => updateRound(activeRoundIndex, activeRound.home, activeRound.away - 1)}
                                    disabled={activeRound.away <= 0}
                                >
                                    <Minus className="size-4" />
                                </Button>
                                <Input
                                    type="number"
                                    min={0}
                                    value={activeRound.away}
                                    onChange={(e) => updateRound(activeRoundIndex, activeRound.home, Number(e.target.value))}
                                    className="w-20 h-16 text-center text-3xl font-black rounded-xl"
                                />
                                <Button
                                    type="button"
                                    variant="default"
                                    size="icon"
                                    className="h-10 w-10 rounded-xl shadow-sm"
                                    onClick={() => updateRound(activeRoundIndex, activeRound.home, activeRound.away + 1)}
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border/50">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground">
                                Decision / Victory Method
                            </label>
                            <Select value={method} onValueChange={handleMethodChange}>
                                <SelectTrigger className="h-11 rounded-xl">
                                    <SelectValue placeholder="Select method" />
                                </SelectTrigger>
                                <SelectContent>
                                    {COMBAT_METHODS.map((m) => (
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
                                variant={activeRound.is_completed ? 'secondary' : 'outline'}
                                onClick={() => updateRound(activeRoundIndex, activeRound.home, activeRound.away, !activeRound.is_completed)}
                                className="rounded-xl gap-2 font-bold w-full md:w-auto h-11"
                            >
                                <CheckCircle2 className="size-4 text-emerald-500" />
                                {activeRound.is_completed ? 'Round Completed' : 'Mark Round Completed'}
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
