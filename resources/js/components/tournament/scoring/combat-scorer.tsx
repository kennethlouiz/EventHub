import {
    Award,
    CheckCircle2,
    Flame,
    Minus,
    Plus,
    Shield,
    Swords,
    Trophy,
} from 'lucide-react';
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
    division?: string;
}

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

const COMBAT_METHODS = [
    'Points (PTF)',
    'Point Gap (PTG)',
    'Knockout (KO)',
    'Referee Stops Contest (RSC)',
    'Disqualification (DSQ)',
    'Superiority (SUP)',
    'Withdrawal (WDR)',
];

const TAEKWONDO_WEIGHTS = {
    men: ['63kg', '68kg', '73kg', '79kg', '85kg', '86kg & above'],
    women: ['53kg', '57kg', '62kg', '67kg', '73kg', '74kg & above'],
};

const ARNIS_WEIGHTS = {
    men: ['65kg', '72kg', '80kg', '89kg', '99kg', '100kg & above'],
    women: ['56kg', '62kg', '69kg', '77kg', '86kg', '87kg & above'],
};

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

    const isWomen = sportType?.toLowerCase().includes('women');
    const weightOptions = sportType?.toLowerCase().includes('arnis')
        ? ARNIS_WEIGHTS[isWomen ? 'women' : 'men']
        : TAEKWONDO_WEIGHTS[isWomen ? 'women' : 'men'];

    const [activeRoundIndex, setActiveRoundIndex] = useState<number>(0);
    const activeRound = rounds[activeRoundIndex] ?? rounds[0];

    const homeRoundsWon = rounds.filter(
        (r) => r.is_completed && (r.home ?? 0) > (r.away ?? 0),
    ).length;
    const awayRoundsWon = rounds.filter(
        (r) => r.is_completed && (r.away ?? 0) > (r.home ?? 0),
    ).length;
    const homeTotal = rounds.reduce((sum, r) => sum + (r.home ?? 0), 0);
    const awayTotal = rounds.reduce((sum, r) => sum + (r.away ?? 0), 0);

    const updateRound = (
        index: number,
        newHome: number,
        newAway: number,
        completed?: boolean,
    ) => {
        const nextRounds = rounds.map((r, idx) => {
            if (idx === index) {
                return {
                    ...r,
                    home: Math.max(0, newHome),
                    away: Math.max(0, newAway),
                    is_completed:
                        completed !== undefined ? completed : r.is_completed,
                };
            }
            return r;
        });

        const newHomeRounds = nextRounds.filter(
            (r) => r.is_completed && r.home > r.away,
        ).length;
        const newAwayRounds = nextRounds.filter(
            (r) => r.is_completed && r.away > r.home,
        ).length;
        const newHomeTotal = nextRounds.reduce((sum, r) => sum + r.home, 0);
        const newAwayTotal = nextRounds.reduce((sum, r) => sum + r.away, 0);

        onChange(
            { rounds: nextRounds, method, division: currentDivision },
            newHomeRounds > 0 || newAwayRounds > 0
                ? newHomeRounds
                : newHomeTotal,
            newHomeRounds > 0 || newAwayRounds > 0
                ? newAwayRounds
                : newAwayTotal,
        );
    };

    const handleMethodChange = (newMethod: string) => {
        setMethod(newMethod);
        onChange(
            { rounds, method: newMethod, division: currentDivision },
            homeRoundsWon > 0 || awayRoundsWon > 0 ? homeRoundsWon : homeTotal,
            homeRoundsWon > 0 || awayRoundsWon > 0 ? awayRoundsWon : awayTotal,
        );
    };

    return (
        <div className="space-y-6">
            {/* Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/40 p-4">
                <div>
                    <span className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                        <Swords className="size-3.5 text-primary" />{' '}
                        {sportType ?? 'Combat'} Match (3 Rounds)
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                        <span className="text-xl font-black">
                            {homeTotal} – {awayTotal}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            total points
                        </span>
                        {homeRoundsWon > 0 || awayRoundsWon > 0 ? (
                            <Badge variant="secondary" className="ml-2 text-xs">
                                {homeRoundsWon}–{awayRoundsWon} rounds
                            </Badge>
                        ) : null}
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
                        <span className="text-xs text-muted-foreground">
                            Tap + / - to score strikes, kicks & penalties.
                        </span>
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
                                        updateRound(
                                            activeRoundIndex,
                                            activeRound.home - 1,
                                            activeRound.away,
                                        )
                                    }
                                    disabled={activeRound.home <= 0}
                                >
                                    <Minus className="size-4" />
                                </Button>
                                <Input
                                    type="number"
                                    min={0}
                                    value={activeRound.home}
                                    onChange={(e) =>
                                        updateRound(
                                            activeRoundIndex,
                                            Number(e.target.value),
                                            activeRound.away,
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
                                        updateRound(
                                            activeRoundIndex,
                                            activeRound.home + 1,
                                            activeRound.away,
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
                                        updateRound(
                                            activeRoundIndex,
                                            activeRound.home,
                                            activeRound.away - 1,
                                        )
                                    }
                                    disabled={activeRound.away <= 0}
                                >
                                    <Minus className="size-4" />
                                </Button>
                                <Input
                                    type="number"
                                    min={0}
                                    value={activeRound.away}
                                    onChange={(e) =>
                                        updateRound(
                                            activeRoundIndex,
                                            activeRound.home,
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
                                        updateRound(
                                            activeRoundIndex,
                                            activeRound.home,
                                            activeRound.away + 1,
                                        )
                                    }
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </div>
                        </div>
                    </div>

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
                                        onChange(
                                            {
                                                rounds,
                                                method,
                                                division: newDivision,
                                            },
                                            homeRoundsWon > 0 || awayRoundsWon > 0
                                                ? homeRoundsWon
                                                : homeTotal,
                                            homeRoundsWon > 0 || awayRoundsWon > 0
                                                ? awayRoundsWon
                                                : awayTotal,
                                        );
                                    }}
                                >
                                    <SelectTrigger className="h-11 rounded-xl">
                                        <SelectValue placeholder="Select division" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {weightOptions.map((weight) => (
                                            <SelectItem key={weight} value={weight}>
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
                                variant={
                                    activeRound.is_completed
                                        ? 'secondary'
                                        : 'outline'
                                }
                                onClick={() =>
                                    updateRound(
                                        activeRoundIndex,
                                        activeRound.home,
                                        activeRound.away,
                                        !activeRound.is_completed,
                                    )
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
        </div>
    );
}
