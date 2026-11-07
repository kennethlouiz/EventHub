import { ArrowRightLeft, CheckCircle2, Clock, Trophy, User, Users } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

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
import { formatChessPoints } from '@/lib/chess-scoring';
import { cn } from '@/lib/utils';

export interface ChessBoardPlayerOption {
    id?: number | null;
    name: string;
    is_tbd?: boolean;
    lineup_role?: string | null;
}

export interface ChessBoardResult {
    board: number;
    result: '1-0' | '0.5-0.5' | '0-1' | 'pending';
    method: string;
    white_side: 'home' | 'away';
    home_color?: 'white' | 'black';
    home_player?: string | null;
    away_player?: string | null;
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
    isTeamEvent?: boolean;
    homePlayers?: ChessBoardPlayerOption[];
    awayPlayers?: ChessBoardPlayerOption[];
    scoreDetails?: ChessScoreDetails | null;
    onChange: (details: ChessScoreDetails, homeScore: number, awayScore: number) => void;
}

const WIN_METHODS = [
    'Checkmate',
    'Resignation',
    'Time Out',
    'Illegal Move',
    'Default / Walkover',
];

const DRAW_METHODS = [
    'Stalemate',
    'Draw Agreement',
    '50-Move Rule',
    'Threefold Repetition',
    'Insufficient Material',
];

const ALL_METHODS = [...WIN_METHODS, ...DRAW_METHODS];

function resolveBoardPlayerName(
    players: ChessBoardPlayerOption[] | undefined,
    boardNum: number,
    savedName?: string | null,
): string | null {
    if (players && players.length > 0) {
        const byRole = players.find((p) => p.lineup_role === `board_${boardNum}`);
        if (byRole && byRole.name) {
            return byRole.name;
        }
        const byIndex = players[boardNum - 1];
        if (byIndex && byIndex.name) {
            return byIndex.name;
        }
    }

    return savedName ?? null;
}

function buildInitialBoards(
    existing: ChessBoardResult[] | undefined,
    homePlayers?: ChessBoardPlayerOption[],
    awayPlayers?: ChessBoardPlayerOption[],
): ChessBoardResult[] {
    return [1, 2, 3, 4].map((boardNum) => {
        const found = existing?.find((b) => b.board === boardNum) ?? existing?.[boardNum - 1];
        const defaultWhiteSide: 'home' | 'away' = boardNum % 2 === 1 ? 'home' : 'away';
        const whiteSide =
            found?.white_side === 'home' || found?.white_side === 'away'
                ? found.white_side
                : found?.home_color === 'black'
                  ? 'away'
                  : found?.home_color === 'white'
                    ? 'home'
                    : defaultWhiteSide;

        return {
            board: boardNum,
            result: found?.result ?? 'pending',
            method: found?.method || 'Checkmate',
            white_side: whiteSide,
            home_color: whiteSide === 'home' ? 'white' : 'black',
            home_player: resolveBoardPlayerName(homePlayers, boardNum, found?.home_player),
            away_player: resolveBoardPlayerName(awayPlayers, boardNum, found?.away_player),
            moves_count: found?.moves_count ?? null,
        };
    });
}

export function ChessScorer({
    homeName,
    awayName,
    isTeamEvent = true,
    homePlayers,
    awayPlayers,
    scoreDetails,
    onChange,
}: ChessScorerProps) {
    const initialMode: 'boards' | 'single' = isTeamEvent
        ? 'boards'
        : (scoreDetails?.scoring_mode ?? (scoreDetails?.boards ? 'boards' : 'single'));

    const [mode, setMode] = useState<'boards' | 'single'>(initialMode);

    const [boards, setBoards] = useState<ChessBoardResult[]>(() =>
        buildInitialBoards(scoreDetails?.boards, homePlayers, awayPlayers),
    );

    const [singleResult, setSingleResult] = useState<'1-0' | '0.5-0.5' | '0-1'>(
        scoreDetails?.result ?? '1-0',
    );
    const [singleMethod, setSingleMethod] = useState<string>(
        scoreDetails?.method ?? 'Checkmate',
    );
    const [singleMoves, setSingleMoves] = useState<string>(
        scoreDetails?.moves_count ? String(scoreDetails.moves_count) : '',
    );

    const hydratedBoards = useMemo(
        () =>
            boards.map((b) => ({
                ...b,
                home_color: (b.white_side === 'home' ? 'white' : 'black') as 'white' | 'black',
                home_player: resolveBoardPlayerName(homePlayers, b.board, b.home_player),
                away_player: resolveBoardPlayerName(awayPlayers, b.board, b.away_player),
            })),
        [boards, homePlayers, awayPlayers],
    );

    useEffect(() => {
        if (isTeamEvent && (!scoreDetails?.boards || scoreDetails.boards.length !== 4)) {
            emitBoardsChange(hydratedBoards);
        }
        // Seed initial 4-board structure once on mount if score_details had no boards yet.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const homeBoardWins = hydratedBoards.filter((b) => b.result === '1-0').length;
    const awayBoardWins = hydratedBoards.filter((b) => b.result === '0-1').length;
    const drawBoards = hydratedBoards.filter((b) => b.result === '0.5-0.5').length;
    const pendingBoards = hydratedBoards.filter((b) => b.result === 'pending').length;
    const completedBoards = 4 - pendingBoards;
    const homeBoardPoints = homeBoardWins + drawBoards * 0.5;
    const awayBoardPoints = awayBoardWins + drawBoards * 0.5;

    function emitBoardsChange(updatedBoards: ChessBoardResult[]) {
        const normalized = updatedBoards.map((b) => ({
            ...b,
            home_color: (b.white_side === 'home' ? 'white' : 'black') as 'white' | 'black',
            home_player: resolveBoardPlayerName(homePlayers, b.board, b.home_player),
            away_player: resolveBoardPlayerName(awayPlayers, b.board, b.away_player),
        }));
        const hWins = normalized.filter((b) => b.result === '1-0').length;
        const aWins = normalized.filter((b) => b.result === '0-1').length;
        const dCount = normalized.filter((b) => b.result === '0.5-0.5').length;
        const hPoints = hWins + dCount * 0.5;
        const aPoints = aWins + dCount * 0.5;

        const matchResult: '1-0' | '0.5-0.5' | '0-1' =
            hPoints > aPoints ? '1-0' : aPoints > hPoints ? '0-1' : '0.5-0.5';

        const details: ChessScoreDetails = {
            scoring_mode: 'boards',
            result: matchResult,
            boards: normalized,
            total_boards: normalized.length,
            home_board_points: hPoints,
            away_board_points: aPoints,
        };

        onChange(details, Math.round(hPoints), Math.round(aPoints));
    }

    const handleBoardResultSelect = (boardNum: number, res: '1-0' | '0.5-0.5' | '0-1') => {
        const updated = hydratedBoards.map((b) => {
            if (b.board !== boardNum) return b;
            const nextResult = b.result === res ? ('pending' as const) : res;
            let defaultMethod = b.method || 'Checkmate';
            if (nextResult === '0.5-0.5' && WIN_METHODS.includes(defaultMethod)) {
                defaultMethod = 'Draw Agreement';
            } else if (nextResult !== '0.5-0.5' && DRAW_METHODS.includes(defaultMethod)) {
                defaultMethod = 'Checkmate';
            }
            return {
                ...b,
                result: nextResult,
                method: defaultMethod,
            };
        });
        setBoards(updated);
        emitBoardsChange(updated);
    };

    const handleBoardMethodChange = (boardNum: number, newMethod: string) => {
        const updated = hydratedBoards.map((b) =>
            b.board === boardNum ? { ...b, method: newMethod } : b,
        );
        setBoards(updated);
        emitBoardsChange(updated);
    };

    const handleFlipBoardColor = (boardNum: number) => {
        const updated = hydratedBoards.map((b) => {
            if (b.board !== boardNum) return b;
            const nextWhiteSide: 'home' | 'away' = b.white_side === 'home' ? 'away' : 'home';
            return {
                ...b,
                white_side: nextWhiteSide,
                home_color: (nextWhiteSide === 'home' ? 'white' : 'black') as 'white' | 'black',
            };
        });
        setBoards(updated);
        emitBoardsChange(updated);
    };

    const handleSingleResultSelect = (newResult: '1-0' | '0.5-0.5' | '0-1') => {
        setSingleResult(newResult);
        let defaultMethod = singleMethod;
        if (newResult === '0.5-0.5' && WIN_METHODS.includes(singleMethod)) {
            defaultMethod = 'Draw Agreement';
            setSingleMethod(defaultMethod);
        } else if (newResult !== '0.5-0.5' && DRAW_METHODS.includes(singleMethod)) {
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
            {/* Header / Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-border/60">
                <div className="flex items-center gap-2">
                    <Trophy className="size-4 text-amber-500" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {isTeamEvent ? '4-Board Team Chess Match' : 'Chess Match Scoring'}
                    </span>
                </div>

                {isTeamEvent ? (
                    <Badge
                        variant="outline"
                        className={cn(
                            'gap-1.5 text-[11px] font-semibold',
                            pendingBoards === 0
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400',
                        )}
                    >
                        {pendingBoards === 0 ? (
                            <CheckCircle2 className="size-3.5" />
                        ) : (
                            <Clock className="size-3.5" />
                        )}
                        {completedBoards} / 4 Boards Scored
                    </Badge>
                ) : (
                    <div className="inline-flex rounded-lg border border-border/60 p-0.5 bg-muted/40">
                        <button
                            type="button"
                            onClick={() => {
                                setMode('boards');
                                emitBoardsChange(hydratedBoards);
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
                )}
            </div>

            {mode === 'boards' ? (
                <>
                    {/* Team Match Scoreboard Banner */}
                    <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white border border-slate-700/60 shadow-lg">
                        <div className="text-center space-y-1">
                            <p className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                                4-Board Round Match · Win = 2 MP · 2–2 Tie = 1 MP · Loss = 0 MP
                            </p>
                            <div className="flex items-center justify-center gap-4 py-2">
                                <div className="text-right flex-1 min-w-0">
                                    <p className="font-bold text-base md:text-lg truncate text-slate-100">
                                        {homeName}
                                    </p>
                                    <p className="text-xs text-slate-400">
                                        {homeBoardWins}W · {drawBoards}D · {awayBoardWins}L
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 bg-slate-950/80 px-4 py-2 rounded-xl border border-slate-700">
                                    <span className="text-3xl font-black font-mono text-amber-400 tabular-nums">
                                        {formatChessPoints(homeBoardPoints)}
                                    </span>
                                    <span className="text-xl font-bold text-slate-500">–</span>
                                    <span className="text-3xl font-black font-mono text-amber-400 tabular-nums">
                                        {formatChessPoints(awayBoardPoints)}
                                    </span>
                                </div>
                                <div className="text-left flex-1 min-w-0">
                                    <p className="font-bold text-base md:text-lg truncate text-slate-100">
                                        {awayName}
                                    </p>
                                    <p className="text-xs text-slate-400">
                                        {awayBoardWins}W · {drawBoards}D · {homeBoardWins}L
                                    </p>
                                </div>
                            </div>
                            <p className="text-xs text-slate-300 font-medium">
                                {completedBoards === 0 ? (
                                    <span className="text-slate-400">
                                        Select 1–0, ½–½, or 0–1 on each of the 4 boards below
                                    </span>
                                ) : homeBoardPoints > awayBoardPoints ? (
                                    <span className="text-emerald-400 font-bold">
                                        {homeName} {pendingBoards === 0 ? 'Wins Match (+2 MP)' : 'Leads'}
                                    </span>
                                ) : awayBoardPoints > homeBoardPoints ? (
                                    <span className="text-emerald-400 font-bold">
                                        {awayName} {pendingBoards === 0 ? 'Wins Match (+2 MP)' : 'Leads'}
                                    </span>
                                ) : (
                                    <span className="text-amber-300 font-bold">
                                        Tied ({formatChessPoints(homeBoardPoints)} – {formatChessPoints(awayBoardPoints)})
                                        {pendingBoards === 0 ? ' · +1 MP each' : ''}
                                    </span>
                                )}
                            </p>
                        </div>
                    </div>

                    {/* Boards 1 to 4 Inputs */}
                    <Card className="border-primary/20 bg-card shadow-sm">
                        <CardContent className="p-4 md:p-6 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                    Board-by-Board Results (Boards 1–4)
                                </label>
                                <span className="text-[11px] text-muted-foreground">
                                    Odd boards: {homeName} White · Even boards: {awayName} White
                                </span>
                            </div>

                            <div className="space-y-3">
                                {hydratedBoards.map((b) => {
                                    const isHomeWhite = b.white_side === 'home';
                                    const methodChoices =
                                        b.result === '0.5-0.5'
                                            ? DRAW_METHODS
                                            : b.result === '1-0' || b.result === '0-1'
                                              ? WIN_METHODS
                                              : ALL_METHODS;
                                    const homePlayerLabel = b.home_player || 'TBD';
                                    const awayPlayerLabel = b.away_player || 'TBD';

                                    return (
                                        <div
                                            key={b.board}
                                            className={cn(
                                                'p-3.5 rounded-xl border transition-colors space-y-3',
                                                b.result === 'pending'
                                                    ? 'border-border/80 bg-muted/20 hover:bg-muted/30'
                                                    : 'border-primary/30 bg-primary/5',
                                            )}
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                                <div className="flex items-center gap-2">
                                                    <Badge
                                                        variant="outline"
                                                        className="font-bold text-xs bg-background"
                                                    >
                                                        Board {b.board}
                                                    </Badge>
                                                    <Badge
                                                        variant="secondary"
                                                        className={cn(
                                                            'text-[10px] font-semibold',
                                                            b.result === 'pending'
                                                                ? 'text-muted-foreground'
                                                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
                                                        )}
                                                    >
                                                        {b.result === 'pending'
                                                            ? 'Pending'
                                                            : b.result === '0.5-0.5'
                                                              ? '½ – ½'
                                                              : b.result.replace('-', ' – ')}
                                                    </Badge>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleFlipBoardColor(b.board)}
                                                        className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer bg-muted/60 px-2 py-0.5 rounded-md"
                                                        title="Flip White/Black color assignment on this board"
                                                    >
                                                        <ArrowRightLeft className="size-2.5 opacity-70" />
                                                        <span>Swap colors</span>
                                                    </button>
                                                </div>

                                                <div className="w-full sm:w-52">
                                                    <Select
                                                        value={b.method}
                                                        onValueChange={(val) =>
                                                            handleBoardMethodChange(b.board, val)
                                                        }
                                                    >
                                                        <SelectTrigger className="h-8 text-xs bg-background">
                                                            <SelectValue placeholder="Decision" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {methodChoices.map((m) => (
                                                                <SelectItem
                                                                    key={m}
                                                                    value={m}
                                                                    className="text-xs"
                                                                >
                                                                    {m}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            </div>

                                            {/* Player & Piece Color Pairing Row */}
                                            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-lg border border-border/60 bg-background/80 px-3 py-2 text-xs">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span
                                                        className={cn(
                                                            'inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold border',
                                                            isHomeWhite
                                                                ? 'bg-white text-slate-900 border-slate-300 shadow-2xs'
                                                                : 'bg-slate-900 text-white border-slate-700',
                                                        )}
                                                    >
                                                        {isHomeWhite ? '♔ White' : '♚ Black'}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <p
                                                            className={cn(
                                                                'truncate font-semibold',
                                                                homePlayerLabel.toUpperCase() === 'TBD' &&
                                                                    'text-muted-foreground font-mono',
                                                            )}
                                                            title={homePlayerLabel}
                                                        >
                                                            {homePlayerLabel}
                                                        </p>
                                                        <p className="truncate text-[10px] text-muted-foreground">
                                                            {homeName}
                                                        </p>
                                                    </div>
                                                </div>

                                                <span className="text-[10px] font-bold uppercase text-muted-foreground px-1">
                                                    vs
                                                </span>

                                                <div className="flex items-center justify-end gap-2 min-w-0 text-right">
                                                    <div className="min-w-0">
                                                        <p
                                                            className={cn(
                                                                'truncate font-semibold',
                                                                awayPlayerLabel.toUpperCase() === 'TBD' &&
                                                                    'text-muted-foreground font-mono',
                                                            )}
                                                            title={awayPlayerLabel}
                                                        >
                                                            {awayPlayerLabel}
                                                        </p>
                                                        <p className="truncate text-[10px] text-muted-foreground">
                                                            {awayName}
                                                        </p>
                                                    </div>
                                                    <span
                                                        className={cn(
                                                            'inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold border',
                                                            !isHomeWhite
                                                                ? 'bg-white text-slate-900 border-slate-300 shadow-2xs'
                                                                : 'bg-slate-900 text-white border-slate-700',
                                                        )}
                                                    >
                                                        {!isHomeWhite ? '♔ White' : '♚ Black'}
                                                    </span>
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
                                                    onClick={() =>
                                                        handleBoardResultSelect(b.board, '0.5-0.5')
                                                    }
                                                    className="h-10 text-xs font-bold rounded-lg"
                                                >
                                                    ½ – ½{' '}
                                                    <span className="hidden sm:inline font-normal text-[11px] opacity-90">
                                                        (Draw)
                                                    </span>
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
                            {singleResult === '1-0'
                                ? '1 – 0'
                                : singleResult === '0-1'
                                  ? '0 – 1'
                                  : '½ – ½'}
                        </div>
                        <p className="text-xs text-slate-300 font-medium mt-1">
                            {singleResult === '1-0' ? (
                                <span className="text-emerald-400 font-bold">
                                    {homeName} Wins by {singleMethod}
                                </span>
                            ) : singleResult === '0-1' ? (
                                <span className="text-emerald-400 font-bold">
                                    {awayName} Wins by {singleMethod}
                                </span>
                            ) : (
                                <span className="text-amber-300 font-bold">
                                    Drawn by {singleMethod}
                                </span>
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
                                    <Select
                                        value={singleMethod}
                                        onValueChange={handleSingleMethodChange}
                                    >
                                        <SelectTrigger className="h-11 rounded-xl">
                                            <SelectValue placeholder="Select decision" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {ALL_METHODS.map((m) => (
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
