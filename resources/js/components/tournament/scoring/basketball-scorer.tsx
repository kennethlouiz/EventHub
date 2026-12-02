import { AlertTriangle, Clock, Flame, Minus, Plus, Trophy } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export interface BasketballPeriod {
    name: string;
    home: number;
    away: number;
}

export interface BasketballScoreDetails {
    periods: BasketballPeriod[];
    overtimes?: BasketballPeriod[];
}

interface BasketballScorerProps {
    homeName: string;
    awayName: string;
    scoreDetails?: BasketballScoreDetails | null;
    onChange: (details: BasketballScoreDetails, homeTotal: number, awayTotal: number) => void;
}

export function BasketballScorer({
    homeName,
    awayName,
    scoreDetails,
    onChange,
}: BasketballScorerProps) {
    const periods: BasketballPeriod[] = useMemo(() => {
        if (scoreDetails?.periods && scoreDetails.periods.length > 0) {
            return scoreDetails.periods;
        }
        return [
            { name: 'Q1', home: 0, away: 0 },
            { name: 'Q2', home: 0, away: 0 },
            { name: 'Q3', home: 0, away: 0 },
            { name: 'Q4', home: 0, away: 0 },
        ];
    }, [scoreDetails]);

    const overtimes: BasketballPeriod[] = useMemo(() => {
        return scoreDetails?.overtimes ?? [];
    }, [scoreDetails]);

    const allPeriods = [...periods, ...overtimes];
    const [activePeriodIndex, setActivePeriodIndex] = useState<number>(0);

    const activePeriod = allPeriods[activePeriodIndex] ?? allPeriods[0];

    // Compute totals
    const homeTotal = allPeriods.reduce((sum, p) => sum + (p.home || 0), 0);
    const awayTotal = allPeriods.reduce((sum, p) => sum + (p.away || 0), 0);
    const isTied = homeTotal === awayTotal && (homeTotal > 0 || awayTotal > 0);
    const isFinalPeriodActive = activePeriodIndex >= 3;

    const updateScore = (periodIdx: number, homeDelta: number, awayDelta: number) => {
        const isOt = periodIdx >= periods.length;

        let nextPeriods = [...periods];
        let nextOvertimes = [...overtimes];

        if (!isOt) {
            nextPeriods = periods.map((p, idx) => {
                if (idx === periodIdx) {
                    return {
                        ...p,
                        home: Math.max(0, p.home + homeDelta),
                        away: Math.max(0, p.away + awayDelta),
                    };
                }
                return p;
            });
        } else {
            const otIdx = periodIdx - periods.length;
            nextOvertimes = overtimes.map((p, idx) => {
                if (idx === otIdx) {
                    return {
                        ...p,
                        home: Math.max(0, p.home + homeDelta),
                        away: Math.max(0, p.away + awayDelta),
                    };
                }
                return p;
            });
        }

        const newHomeTotal =
            nextPeriods.reduce((sum, p) => sum + (p.home || 0), 0) +
            nextOvertimes.reduce((sum, p) => sum + (p.home || 0), 0);
        const newAwayTotal =
            nextPeriods.reduce((sum, p) => sum + (p.away || 0), 0) +
            nextOvertimes.reduce((sum, p) => sum + (p.away || 0), 0);

        onChange(
            { periods: nextPeriods, overtimes: nextOvertimes },
            newHomeTotal,
            newAwayTotal,
        );
    };

    const addOvertime = () => {
        const otNumber = overtimes.length + 1;
        const newOt: BasketballPeriod = { name: `OT${otNumber}`, home: 0, away: 0 };
        const nextOvertimes = [...overtimes, newOt];

        onChange(
            { periods, overtimes: nextOvertimes },
            homeTotal,
            awayTotal,
        );
        setActivePeriodIndex(periods.length + nextOvertimes.length - 1);
    };

    return (
        <div className="space-y-6">
            {/* Main Scoreboard Banner */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white border border-slate-700/60 shadow-lg">
                <div className="grid grid-cols-7 items-center gap-2">
                    <div className="col-span-3 text-center">
                        <p className="text-xs uppercase font-bold text-slate-400 tracking-wider">Home</p>
                        <h3 className="text-base font-black truncate mt-0.5">{homeName}</h3>
                        <div className="text-4xl md:text-5xl font-black mt-2 text-amber-400 tracking-tight font-mono">
                            {homeTotal}
                        </div>
                    </div>

                    <div className="col-span-1 flex flex-col items-center justify-center">
                        <span className="text-slate-500 font-bold text-xl">–</span>
                        <Badge variant="outline" className="text-[10px] text-slate-300 border-slate-600 uppercase mt-1">
                            {activePeriod.name}
                        </Badge>
                    </div>

                    <div className="col-span-3 text-center">
                        <p className="text-xs uppercase font-bold text-slate-400 tracking-wider">Away</p>
                        <h3 className="text-base font-black truncate mt-0.5">{awayName}</h3>
                        <div className="text-4xl md:text-5xl font-black mt-2 text-amber-400 tracking-tight font-mono">
                            {awayTotal}
                        </div>
                    </div>
                </div>

                {isTied && isFinalPeriodActive && (
                    <div className="mt-4 pt-3 border-t border-slate-700/60 flex items-center justify-between text-xs text-amber-300">
                        <span className="flex items-center gap-1.5">
                            <AlertTriangle className="size-3.5" />
                            Game is currently tied at regulation. Overtime required to determine winner.
                        </span>
                        <Button
                            type="button"
                            size="sm"
                            onClick={addOvertime}
                            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs h-7 rounded-lg"
                        >
                            + Add Overtime
                        </Button>
                    </div>
                )}
            </div>

            {/* Quarter Selector Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {allPeriods.map((period, idx) => {
                    const isSelected = activePeriodIndex === idx;
                    return (
                        <Button
                            key={period.name}
                            type="button"
                            size="sm"
                            variant={isSelected ? 'default' : 'outline'}
                            onClick={() => setActivePeriodIndex(idx)}
                            className="rounded-xl gap-1.5 text-xs shrink-0"
                        >
                            <Clock className="size-3" />
                            <span>{period.name}</span>
                            <span className="font-mono font-bold">
                                ({period.home}–{period.away})
                            </span>
                        </Button>
                    );
                })}

                <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={addOvertime}
                    className="rounded-xl text-xs text-muted-foreground hover:text-foreground shrink-0"
                >
                    + Add OT
                </Button>
            </div>

            {/* Active Quarter Live Increment Controls */}
            <Card className="border-primary/20 bg-card shadow-sm">
                <CardContent className="p-6 space-y-6">
                    <div className="flex items-center justify-between pb-3 border-b border-border/60">
                        <div>
                            <h4 className="font-black text-base flex items-center gap-2">
                                {activePeriod.name} Live Scoring Controls
                            </h4>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Tap points to update the live score. The result saves when you finish the game.
                            </p>
                        </div>
                        <Badge variant="secondary" className="font-mono font-bold">
                            {activePeriod.home} – {activePeriod.away}
                        </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-6 items-start">
                        {/* Home Controls */}
                        <div className="space-y-3 p-4 rounded-2xl bg-muted/20 border border-border/50 text-center">
                            <span className="text-sm font-bold truncate block">{homeName}</span>
                            <div className="text-3xl font-black font-mono text-primary">
                                {activePeriod.home}
                            </div>
                            <div className="grid grid-cols-3 gap-1.5 pt-1">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => updateScore(activePeriodIndex, 1, 0)}
                                    className="font-bold text-xs rounded-xl"
                                >
                                    +1 <span className="text-[10px] text-muted-foreground ml-0.5">FT</span>
                                </Button>
                                <Button
                                    type="button"
                                    variant="default"
                                    size="sm"
                                    onClick={() => updateScore(activePeriodIndex, 2, 0)}
                                    className="font-bold text-xs rounded-xl shadow-xs"
                                >
                                    +2 <span className="text-[10px] opacity-80 ml-0.5">FG</span>
                                </Button>
                                <Button
                                    type="button"
                                    variant="default"
                                    size="sm"
                                    onClick={() => updateScore(activePeriodIndex, 3, 0)}
                                    className="font-black text-xs rounded-xl bg-orange-600 hover:bg-orange-700 text-white shadow-xs"
                                >
                                    +3 <span className="text-[10px] opacity-80 ml-0.5">3PT</span>
                                </Button>
                            </div>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => updateScore(activePeriodIndex, -1, 0)}
                                disabled={activePeriod.home <= 0}
                                className="w-full text-xs text-muted-foreground hover:text-destructive h-7"
                            >
                                <Minus className="size-3 mr-1" /> Undo 1 Pt
                            </Button>
                        </div>

                        {/* Away Controls */}
                        <div className="space-y-3 p-4 rounded-2xl bg-muted/20 border border-border/50 text-center">
                            <span className="text-sm font-bold truncate block">{awayName}</span>
                            <div className="text-3xl font-black font-mono text-primary">
                                {activePeriod.away}
                            </div>
                            <div className="grid grid-cols-3 gap-1.5 pt-1">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => updateScore(activePeriodIndex, 0, 1)}
                                    className="font-bold text-xs rounded-xl"
                                >
                                    +1 <span className="text-[10px] text-muted-foreground ml-0.5">FT</span>
                                </Button>
                                <Button
                                    type="button"
                                    variant="default"
                                    size="sm"
                                    onClick={() => updateScore(activePeriodIndex, 0, 2)}
                                    className="font-bold text-xs rounded-xl shadow-xs"
                                >
                                    +2 <span className="text-[10px] opacity-80 ml-0.5">FG</span>
                                </Button>
                                <Button
                                    type="button"
                                    variant="default"
                                    size="sm"
                                    onClick={() => updateScore(activePeriodIndex, 0, 3)}
                                    className="font-black text-xs rounded-xl bg-orange-600 hover:bg-orange-700 text-white shadow-xs"
                                >
                                    +3 <span className="text-[10px] opacity-80 ml-0.5">3PT</span>
                                </Button>
                            </div>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => updateScore(activePeriodIndex, 0, -1)}
                                disabled={activePeriod.away <= 0}
                                className="w-full text-xs text-muted-foreground hover:text-destructive h-7"
                            >
                                <Minus className="size-3 mr-1" /> Undo 1 Pt
                            </Button>
                        </div>
                    </div>

                    {/* Quarter Summary Box */}
                    <div className="overflow-x-auto rounded-xl border border-border/50">
                        <table className="w-full text-xs">
                            <thead className="bg-muted/40 font-semibold border-b border-border/50">
                                <tr>
                                    <th className="p-2.5 text-left">Team</th>
                                    {allPeriods.map((p) => (
                                        <th key={p.name} className="p-2.5 text-center font-bold">
                                            {p.name}
                                        </th>
                                    ))}
                                    <th className="p-2.5 text-center font-black bg-primary/10 text-primary">
                                        Total
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/40 font-mono">
                                <tr>
                                    <td className="p-2.5 font-sans font-semibold truncate max-w-[120px]">
                                        {homeName}
                                    </td>
                                    {allPeriods.map((p) => (
                                        <td key={p.name} className="p-2.5 text-center">
                                            {p.home}
                                        </td>
                                    ))}
                                    <td className="p-2.5 text-center font-black bg-primary/10 text-primary text-sm">
                                        {homeTotal}
                                    </td>
                                </tr>
                                <tr>
                                    <td className="p-2.5 font-sans font-semibold truncate max-w-[120px]">
                                        {awayName}
                                    </td>
                                    {allPeriods.map((p) => (
                                        <td key={p.name} className="p-2.5 text-center">
                                            {p.away}
                                        </td>
                                    ))}
                                    <td className="p-2.5 text-center font-black bg-primary/10 text-primary text-sm">
                                        {awayTotal}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
