import { CheckCircle2, Flag, Handshake, Info, Trophy, Users, User, ArrowRightLeft } from 'lucide-react';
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
import { cn } from '@/lib/utils';

export interface ChessBoardResult {
    board: number;
    result: '1-0' | '0.5-0.5' | '0-1' | 'pending';
    method: string;
    white_side: 'home' | 'away';
    moves_count?: number | null;
}

export interface ChessScoreDetails {
    scoring_mode?: 'boards' | 'single';
    result?: '1-0' | '0.5-0.5' | '0-1';
    method?: string;
    moves_count?: number | null;
    boards?: ChessBoardResult[];
    total_boards?: number;
    home_board_points?: number;
    away_board_points?: number;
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

const DEFAULT_BOARDS: ChessBoardResult[] = [
    { board: 1, result: 'pending', method: 'Checkmate', white_side: 'home' },
    { board: 2, result: 'pending', method: 'Checkmate', white_side: 'away' },
    { board: 3, result: 'pending', method: 'Checkmate', white_side: 'home' },
    { board: 4, result: 'pending', method: 'Checkmate', white_side: 'away' },
];

function formatBoardPoints(pts: number): string {
    const whole = Math.floor(pts);
    const hasHalf = pts % 1 !== 0;
    if (hasHalf) {
        return whole > 0 ? `${whole}½` : '½';
    }
    return String(whole);
}

export function ChessScorer({
    homeName,
    awayName,
    scoreDetails,
    onChange,
}: ChessScorerProps) {
    // Determine initial scoring mode: if boards exist, use 'boards', default to 'boards' for team intramurals
    const initialMode: 'boards' | 'single' =
        scoreDetails?.scoring_mode ?? (scoreDetails?.boards ? 'boards' : 'boards');

    const [mode, setMode] = useState<'boards' | 'single'>(initialMode);

    // Boards state
    const [boards, setBoards] = useState<ChessBoardResult[]>(() => {
        if (scoreDetails?.boards && scoreDetails.boards.length > 0) {
            return scoreDetails.boards;
        }
        return DEFAULT_BOARDS;
    });

    // Single game state
    const [singleResult, setSingleResult] = useState<'1-0' | '0.5-0.5' | '0-1'>(
        scoreDetails?.result ?? '1-0',
    );
    const [singleMethod, setSingleMethod] = useState<string>(
        scoreDetails?.method ?? 'Checkmate',
    );
    const [singleMoves, setSingleMoves] = useState<string>(
        scoreDetails?.moves_count ? String(scoreDetails.moves_count) : '',
    );

    // Calculate team boards tally
    const homeBoardWins = boards.filter((b) => b.result === '1-0').length;
    const awayBoardWins = boards.filter((b) => b.result === '0-1').length;
    const drawBoards = boards.filter((b) => b.result === '0.5-0.5').length;
    const homeBoardPoints = homeBoardWins + drawBoards * 0.5;
    const awayBoardPoints = awayBoardWins + drawBoards * 0.5;

    const emitBoardsChange = (updatedBoards: ChessBoardResult[]) => {
        const hWins = updatedBoards.filter((b) => b.result === '1-0').length;
        const aWins = updatedBoards.filter((b) => b.result === '0-1').length;
        const dCount = updatedBoards.filter((b) => b.result === '0.5-0.5').length;
        const hPoints = hWins + dCount * 0.5;
        const aPoints = aWins + dCount * 0.5;

        // Determine general result representation
        const matchResult: '1-0' | '0.5-0.5' | '0-1' =
            hPoints > aPoints ? '1-0' : aPoints > hPoints ? '0-1' : '0.5-0.5';

        const details: ChessScoreDetails = {
            scoring_mode: 'boards',
            result: matchResult,
            boards: updatedBoards,
            total_boards: updatedBoards.length,
            home_board_points: hPoints,
            away_board_points: aPoints,
        };

        // For match-level integer score columns, pass rounded board points
        onChange(details, Math.round(hPoints), Math.round(aPoints));
    };

    const handleBoardResultSelect = (boardNum: number, res: '1-0' | '0.5-0.5' | '0-1') => {
        const updated = boards.map((b) => {
            if (b.board !== boardNum) return b;
            let defaultMethod = b.method || 'Checkmate';
            if (res === '0.5-0.5' && ['Checkmate', 'Resignation', 'Time Out'].includes(defaultMethod)) {
                defaultMethod = 'Draw Agreement';
            } else if (res !== '0.5-0.5' && ['Stalemate', 'Draw Agreement', 'Threefold Repetition', '50-Move Rule'].includes(defaultMethod)) {
                defaultMethod = 'Checkmate';
            }
            return {
                ...b,
                result: b.result === res ? ('pending' as const) : res,
                method: defaultMethod,
            };
        });
        setBoards(updated);
        emitBoardsChange(updated);
    };

    const handleBoardMethodChange = (boardNum: number, newMethod: string) => {
        const updated = boards.map((b) =>
            b.board === boardNum ? { ...b, method: newMethod } : b,
        );
        setBoards(updated);
        emitBoardsChange(updated);
    };

    const handleFlipBoardColor = (boardNum: number) => {
        const updated = boards.map((b) =>
            b.board === boardNum
                ? { ...b, white_side: b.white_side === 'home' ? ('away' as const) : ('home' as const) }
                : b,
        );
        setBoards(updated);
        emitBoardsChange(updated);
    };

    const handleSingleResultSelect = (newResult: '1-0' | '0.5-0.5' | '0-1') => {
        setSingleResult(newResult);
        let defaultMethod = singleMethod;
        if (newResult === '0.5-0.5' && ['Checkmate', 'Resignation', 'Time Out'].includes(singleMethod)) {
            defaultMethod = 'Draw Agreement';
            setSingleMethod(defaultMethod);
        } else if (newResult !== '0.5-0.5' && ['Stalemate', 'Draw Agreement', 'Threefold Repetition', '50-Move Rule'].includes(singleMethod)) {
            defaultMethod = 'Checkmate';
            setSingleMethod(defaultMethod);
        }

        const homeScore = newResult === '1-0' ? 1 : 0;
        const awayScore = newResult === '0-1' ? 1 : 0;

        onChange(
            {
                scoring_mode: 'single',
                result: newResult,
                method: defaultMethod,
                moves_count: singleMoves ? Number(singleMoves) : null,
            },
            homeScore,
            awayScore,
        );
    };

    const handleSingleMethodChange = (newMethod: string) => {
        setSingleMethod(newMethod);
        const homeScore = singleResult === '1-0' ? 1 : 0;
        const awayScore = singleResult === '0-1' ? 1 : 0;

        onChange(
            {
                scoring_mode: 'single',
                result: singleResult,
                method: newMethod,
                moves_count: singleMoves ? Number(singleMoves) : null,
            },
            homeScore,
            awayScore,
        );
    };

    const handleSingleMovesChange = (val: string) => {
        setSingleMoves(val);
        const homeScore = singleResult === '1-0' ? 1 : 0;
        const awayScore = singleResult === '0-1' ? 1 : 0;

        onChange(
            {
                scoring_mode: 'single',
                result: singleResult,
                method: singleMethod,
                moves_count: val ? Number(val) : null,
            },
            homeScore,
            awayScore,
        );
    };

    return (
        <div className="space-y-6">
            {/* Mode Switcher */}
            <div className="flex items-center justify-between pb-1 border-b border-border/60">
                <div className="flex items-center gap-2">
                    <Trophy className="size-4 text-amber-500" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Chess Match Scoring
                    </span>
                </div>
                <div className="inline-flex rounded-lg border border-border/60 p-0.5 bg-muted/40">
                    <button
                        type="button"
                        onClick={() => {
                            setMode('boards');
                            emitBoardsChange(boards);
                        }}
                        className={cn(
                            'inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer',
                            mode === 'boards'
                                ? 'bg-background text-foreground shadow-xs font-semibold'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        <Users className="size-3.5 text-primary" />
                        Team Boards (1–4)
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setMode('single');
                            handleSingleResultSelect(singleResult);
                        }}
                        className={cn(
                            'inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer',
                            mode === 'single'
                                ? 'bg-background text-foreground shadow-xs font-semibold'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        <User className="size-3.5" />
                        Single Game
                    </button>
                </div>
            </div>

            {mode === 'boards' ? (
                <>
                    {/* Team Match Scoreboard Banner */}
                    <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white border border-slate-700/60 shadow-lg">
                        <div className="text-center space-y-1">
                            <p className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                                Department Dual Meet · Team Standings Score
                            </p>
                            <div className="flex items-center justify-center gap-4 py-2">
                                <div className="text-right flex-1 min-w-0">
                                    <p className="font-bold text-base md:text-lg truncate text-slate-100">{homeName}</p>
                                    <p className="text-xs text-slate-400">
                                        {homeBoardWins} Win{homeBoardWins !== 1 ? 's' : ''}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 bg-slate-950/80 px-4 py-2 rounded-xl border border-slate-700">
                                    <span className="text-3xl font-black font-mono text-amber-400">
                                        {formatBoardPoints(homeBoardPoints)}
                                    </span>
                                    <span className="text-xl font-bold text-slate-500">–</span>
                                    <span className="text-3xl font-black font-mono text-amber-400">
                                        {formatBoardPoints(awayBoardPoints)}
                                    </span>
                                </div>
                                <div className="text-left flex-1 min-w-0">
                                    <p className="font-bold text-base md:text-lg truncate text-slate-100">{awayName}</p>
                                    <p className="text-xs text-slate-400">
                                        {awayBoardWins} Win{awayBoardWins !== 1 ? 's' : ''}
                                    </p>
                                </div>
                            </div>
                            <p className="text-xs text-slate-300 font-medium">
                                {homeBoardPoints > awayBoardPoints ? (
                                    <span className="text-emerald-400 font-bold">{homeName} Leads / Wins Match</span>
                                ) : awayBoardPoints > homeBoardPoints ? (
                                    <span className="text-emerald-400 font-bold">{awayName} Leads / Wins Match</span>
                                ) : (
                                    <span className="text-amber-300 font-bold">Tied Match ({formatBoardPoints(homeBoardPoints)} – {formatBoardPoints(awayBoardPoints)})</span>
                                )}
                                {drawBoards > 0 && ` · ${drawBoards} Draw${drawBoards > 1 ? 's' : ''} (${formatBoardPoints(drawBoards * 0.5)} pts each)`}
                            </p>
                        </div>
                    </div>

                    {/* Boards 1 to 4 Inputs */}
                    <Card className="border-primary/20 bg-card shadow-sm">
                        <CardContent className="p-4 md:p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                    Board-by-Board Results (Boards 1–4)
                                </label>
                                <span className="text-[11px] text-muted-foreground">
                                    Click 1-0, ½-½, or 0-1 per board
                                </span>
                            </div>

                            <div className="space-y-3">
                                {boards.map((b) => {
                                    const isHomeWhite = b.white_side === 'home';
                                    return (
                                        <div
                                            key={b.board}
                                            className="p-3.5 rounded-xl border border-border/80 bg-muted/20 hover:bg-muted/30 transition-colors space-y-2.5"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                                <div className="flex items-center gap-2">
                                                    <Badge variant="outline" className="font-bold text-xs bg-background">
                                                        Board {b.board}
                                                    </Badge>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleFlipBoardColor(b.board)}
                                                        className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer bg-muted/60 px-2 py-0.5 rounded-md"
                                                        title="Click to flip White/Black pieces"
                                                    >
                                                        <span>
                                                            {isHomeWhite ? `⚪ ${homeName} (White)` : `⚪ ${awayName} (White)`}
                                                        </span>
                                                        <ArrowRightLeft className="size-2.5 opacity-70" />
                                                    </button>
                                                </div>

                                                <div className="w-48">
                                                    <Select
                                                        value={b.method}
                                                        onValueChange={(val) => handleBoardMethodChange(b.board, val)}
                                                    >
                                                        <SelectTrigger className="h-8 text-xs bg-background">
                                                            <SelectValue placeholder="Decision" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {METHODS.map((m) => (
                                                                <SelectItem key={m} value={m} className="text-xs">
                                                                    {m}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            </div>

                                            {/* Outcome Buttons for this board */}
                                            <div className="grid grid-cols-3 gap-2">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant={b.result === '1-0' ? 'default' : 'outline'}
                                                    onClick={() => handleBoardResultSelect(b.board, '1-0')}
                                                    className="h-10 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5"
                                                >
                                                    <span>1 – 0</span>
                                                    <span className="truncate hidden sm:inline text-[11px] font-normal opacity-90">
                                                        ({homeName})
                                                    </span>
                                                </Button>

                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant={b.result === '0.5-0.5' ? 'default' : 'outline'}
                                                    onClick={() => handleBoardResultSelect(b.board, '0.5-0.5')}
                                                    className="h-10 text-xs font-bold rounded-lg"
                                                >
                                                    ½ – ½ <span className="hidden sm:inline font-normal text-[11px] opacity-90">(Draw)</span>
                                                </Button>

                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant={b.result === '0-1' ? 'default' : 'outline'}
                                                    onClick={() => handleBoardResultSelect(b.board, '0-1')}
                                                    className="h-10 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5"
                                                >
                                                    <span>0 – 1</span>
                                                    <span className="truncate hidden sm:inline text-[11px] font-normal opacity-90">
                                                        ({awayName})
                                                    </span>
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </CardContent>
                    </Card>
                </>
            ) : (
                <>
                    {/* Single Game Result Banner */}
                    <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white border border-slate-700/60 shadow-lg text-center">
                        <p className="text-xs uppercase font-bold text-slate-400 tracking-wider">
                            Single Match Result
                        </p>
                        <div className="text-4xl font-black font-mono mt-2 text-amber-400">
                            {singleResult === '1-0' ? '1 – 0' : singleResult === '0-1' ? '0 – 1' : '½ – ½'}
                        </div>
                        <p className="text-xs text-slate-300 font-medium mt-1">
                            {singleResult === '1-0' ? (
                                <span className="text-emerald-400 font-bold">{homeName} Wins by {singleMethod}</span>
                            ) : singleResult === '0-1' ? (
                                <span className="text-emerald-400 font-bold">{awayName} Wins by {singleMethod}</span>
                            ) : (
                                <span className="text-amber-300 font-bold">Drawn by {singleMethod}</span>
                            )}
                        </p>
                    </div>

                    {/* Single Game Outcome Selector */}
                    <Card className="border-primary/20 bg-card shadow-sm">
                        <CardContent className="p-6 space-y-6">
                            <div className="space-y-2">
                                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                    Select Game Outcome
                                </label>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    <Button
                                        type="button"
                                        variant={singleResult === '1-0' ? 'default' : 'outline'}
                                        onClick={() => handleSingleResultSelect('1-0')}
                                        className="h-16 flex flex-col items-center justify-center gap-1 rounded-2xl font-bold"
                                    >
                                        <span className="text-lg">1 – 0</span>
                                        <span className="text-xs opacity-80 truncate max-w-full">
                                            {homeName} Wins
                                        </span>
                                    </Button>

                                    <Button
                                        type="button"
                                        variant={singleResult === '0.5-0.5' ? 'default' : 'outline'}
                                        onClick={() => handleSingleResultSelect('0.5-0.5')}
                                        className="h-16 flex flex-col items-center justify-center gap-1 rounded-2xl font-bold"
                                    >
                                        <span className="text-lg">½ – ½</span>
                                        <span className="text-xs opacity-80">Draw / Stalemate</span>
                                    </Button>

                                    <Button
                                        type="button"
                                        variant={singleResult === '0-1' ? 'default' : 'outline'}
                                        onClick={() => handleSingleResultSelect('0-1')}
                                        className="h-16 flex flex-col items-center justify-center gap-1 rounded-2xl font-bold"
                                    >
                                        <span className="text-lg">0 – 1</span>
                                        <span className="text-xs opacity-80 truncate max-w-full">
                                            {awayName} Wins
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
                                    <Select value={singleMethod} onValueChange={handleSingleMethodChange}>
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
                                        value={singleMoves}
                                        onChange={(e) => handleSingleMovesChange(e.target.value)}
                                        className="h-11 rounded-xl"
                                    />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </>
            )}
        </div>
    );
}
