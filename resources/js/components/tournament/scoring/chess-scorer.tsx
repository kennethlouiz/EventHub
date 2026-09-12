import { CheckCircle2, Flag, Handshake, Info, Trophy } from 'lucide-react';
import React, { useState } from 'react';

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

export interface ChessScoreDetails {
    result: '1-0' | '0.5-0.5' | '0-1';
    method: string;
    moves_count?: number | null;
    notes?: string | null;
}

interface ChessScorerProps {
    homeName: string;
    awayName: string;
    scoreDetails?: ChessScoreDetails | null;
    onChange: (details: ChessScoreDetails, homeScore: number, awayScore: number) => void;
}

const METHODS = [
    'Checkmate',
    'Resignation',
    'Time Out',
    'Stalemate',
    'Draw Agreement',
    'Threefold Repetition',
    '50-Move Rule',
    'Insufficient Material',
];

export function ChessScorer({
    homeName,
    awayName,
    scoreDetails,
    onChange,
}: ChessScorerProps) {
    const [result, setResult] = useState<'1-0' | '0.5-0.5' | '0-1'>(
        scoreDetails?.result ?? '1-0',
    );
    const [method, setMethod] = useState<string>(
        scoreDetails?.method ?? 'Checkmate',
    );
    const [movesCount, setMovesCount] = useState<string>(
        scoreDetails?.moves_count ? String(scoreDetails.moves_count) : '',
    );

    const handleResultSelect = (newResult: '1-0' | '0.5-0.5' | '0-1') => {
        setResult(newResult);
        let defaultMethod = method;
        if (newResult === '0.5-0.5' && ['Checkmate', 'Resignation', 'Time Out'].includes(method)) {
            defaultMethod = 'Draw Agreement';
            setMethod(defaultMethod);
        } else if (newResult !== '0.5-0.5' && ['Stalemate', 'Draw Agreement', 'Threefold Repetition', '50-Move Rule'].includes(method)) {
            defaultMethod = 'Checkmate';
            setMethod(defaultMethod);
        }

        const homeScore = newResult === '1-0' ? 1 : 0;
        const awayScore = newResult === '0-1' ? 1 : 0;

        onChange(
            {
                result: newResult,
                method: defaultMethod,
                moves_count: movesCount ? Number(movesCount) : null,
            },
            homeScore,
            awayScore,
        );
    };

    const handleMethodChange = (newMethod: string) => {
        setMethod(newMethod);
        const homeScore = result === '1-0' ? 1 : 0;
        const awayScore = result === '0-1' ? 1 : 0;

        onChange(
            {
                result,
                method: newMethod,
                moves_count: movesCount ? Number(movesCount) : null,
            },
            homeScore,
            awayScore,
        );
    };

    const handleMovesChange = (val: string) => {
        setMovesCount(val);
        const homeScore = result === '1-0' ? 1 : 0;
        const awayScore = result === '0-1' ? 1 : 0;

        onChange(
            {
                result,
                method,
                moves_count: val ? Number(val) : null,
            },
            homeScore,
            awayScore,
        );
    };

    return (
        <div className="space-y-6">
            {/* Chess Result Banner */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white border border-slate-700/60 shadow-lg text-center">
                <p className="text-xs uppercase font-bold text-slate-400 tracking-wider">
                    Official Match Result
                </p>
                <div className="text-4xl font-black font-mono mt-2 text-amber-400">
                    {result === '1-0' ? '1 – 0' : result === '0-1' ? '0 – 1' : '½ – ½'}
                </div>
                <p className="text-xs text-slate-300 font-medium mt-1">
                    {result === '1-0' ? (
                        <span className="text-emerald-400 font-bold">{homeName} Wins by {method}</span>
                    ) : result === '0-1' ? (
                        <span className="text-emerald-400 font-bold">{awayName} Wins by {method}</span>
                    ) : (
                        <span className="text-amber-300 font-bold">Drawn by {method}</span>
                    )}
                </p>
            </div>

            {/* Quick Result Selector */}
            <Card className="border-primary/20 bg-card shadow-sm">
                <CardContent className="p-6 space-y-6">
                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            Select Game Outcome
                        </label>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <Button
                                type="button"
                                variant={result === '1-0' ? 'default' : 'outline'}
                                onClick={() => handleResultSelect('1-0')}
                                className="h-16 flex flex-col items-center justify-center gap-1 rounded-2xl font-bold"
                            >
                                <span className="text-lg">1 – 0</span>
                                <span className="text-xs opacity-80 truncate max-w-full">
                                    {homeName} (White) Wins
                                </span>
                            </Button>

                            <Button
                                type="button"
                                variant={result === '0.5-0.5' ? 'default' : 'outline'}
                                onClick={() => handleResultSelect('0.5-0.5')}
                                className="h-16 flex flex-col items-center justify-center gap-1 rounded-2xl font-bold"
                            >
                                <span className="text-lg">½ – ½</span>
                                <span className="text-xs opacity-80">Draw / Stalemate</span>
                            </Button>

                            <Button
                                type="button"
                                variant={result === '0-1' ? 'default' : 'outline'}
                                onClick={() => handleResultSelect('0-1')}
                                className="h-16 flex flex-col items-center justify-center gap-1 rounded-2xl font-bold"
                            >
                                <span className="text-lg">0 – 1</span>
                                <span className="text-xs opacity-80 truncate max-w-full">
                                    {awayName} (Black) Wins
                                </span>
                            </Button>
                        </div>
                    </div>

                    {/* Method of Victory/Draw */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground">
                                Decision Method
                            </label>
                            <Select value={method} onValueChange={handleMethodChange}>
                                <SelectTrigger className="h-11 rounded-xl">
                                    <SelectValue placeholder="Select decision" />
                                </SelectTrigger>
                                <SelectContent>
                                    {METHODS.map((m) => (
                                        <SelectItem key={m} value={m}>
                                            {m}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground">
                                Number of Moves (Optional)
                            </label>
                            <Input
                                type="number"
                                min={1}
                                max={500}
                                placeholder="e.g. 42 moves"
                                value={movesCount}
                                onChange={(e) => handleMovesChange(e.target.value)}
                                className="h-11 rounded-xl"
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
