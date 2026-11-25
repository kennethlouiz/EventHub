import { useMemo } from 'react';

import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface TeamTieGame {
    set_number: number;
    home: number;
    away: number;
    is_completed: boolean;
}

export interface TeamTieRubber {
    role: 'singles_a' | 'doubles' | 'singles_b';
    status: 'played' | 'not_played';
    games: TeamTieGame[];
}

export interface TeamTieScoreDetails {
    rubbers: TeamTieRubber[];
}

const RUBBERS: Array<{ role: TeamTieRubber['role']; label: string }> = [
    { role: 'singles_a', label: 'Singles A' },
    { role: 'doubles', label: 'Doubles' },
    { role: 'singles_b', label: 'Singles B' },
];

export function isSdsTeamTie(sportType?: string | null): boolean {
    const lower = sportType?.toLowerCase() ?? '';
    const family =
        lower.includes('badminton') ||
        lower.includes('table tennis') ||
        lower.includes('lawn tennis');

    return family && !lower.includes('singles') && !lower.includes('doubles');
}

function gamesToWin(sportType?: string | null): number {
    return sportType?.toLowerCase().includes('lawn tennis') ? 1 : 2;
}

function rubberHint(sportType?: string | null): string {
    const lower = sportType?.toLowerCase() ?? '';

    if (lower.includes('lawn tennis')) {
        return 'First to 8';
    }

    if (lower.includes('table tennis')) {
        return 'Best of 3 to 11';
    }

    return 'Best of 3 to 21';
}

function sportRule(sportType?: string | null): string {
    const lower = sportType?.toLowerCase() ?? '';

    if (lower.includes('lawn tennis')) {
        return 'A rubber is one set. The first department to 8 games wins it.';
    }

    if (lower.includes('table tennis')) {
        return 'A set is finished at 11 or more, only with a lead of 2.';
    }

    return 'A game is finished at 21 or more, only with a lead of 2. At 29-all, the next point ends it at 30.';
}

function unfinishedReason(
    sportType: string | null | undefined,
    home: number,
    away: number,
): string | null {
    if ((home === 0 && away === 0) || legalGame(sportType, home, away)) {
        return null;
    }

    const lower = sportType?.toLowerCase() ?? '';
    const leader = Math.max(home, away);
    const trailer = Math.min(home, away);
    const score = `${home}–${away}`;

    if (lower.includes('lawn tennis')) {
        return leader > 8
            ? `${score} is not finished. The first side to 8 games wins.`
            : null;
    }

    if (lower.includes('table tennis')) {
        return leader >= 11 && leader - trailer < 2
            ? `${score} is not finished. One side must lead by 2.`
            : null;
    }

    if (leader > 30) {
        return `${score} is not finished. A game ends at 30.`;
    }

    if (leader >= 21 && leader - trailer < 2) {
        return `${score} is not finished. One side must lead by 2.`;
    }

    return null;
}

function legalGame(sportType: string | null | undefined, home: number, away: number): boolean {
    const lower = sportType?.toLowerCase() ?? '';
    const leader = Math.max(home, away);
    const trailer = Math.min(home, away);

    if (home === away) {
        return false;
    }

    if (lower.includes('lawn tennis')) {
        return leader === 8;
    }

    if (lower.includes('table tennis')) {
        return leader >= 11 && leader - trailer >= 2;
    }

    if (leader < 21 || leader > 30) {
        return false;
    }

    return leader === 30 || leader - trailer >= 2;
}

function rubberWinner(
    games: TeamTieGame[],
    sportType?: string | null,
): 'home' | 'away' | null {
    let home = 0;
    let away = 0;
    const needed = gamesToWin(sportType);

    for (const game of games) {
        if (!legalGame(sportType, game.home, game.away)) {
            break;
        }

        if (game.home > game.away) {
            home += 1;
        } else {
            away += 1;
        }

        if (home >= needed) {
            return 'home';
        }

        if (away >= needed) {
            return 'away';
        }
    }

    return null;
}

function markCountableGames(
    games: TeamTieGame[],
    sportType?: string | null,
): TeamTieGame[] {
    let blocked = false;

    return games.map((game) => {
        if (blocked) {
            return { ...game, is_completed: false };
        }

        const finished = legalGame(sportType, game.home, game.away);
        if (!finished) {
            blocked = true;
        }

        return { ...game, is_completed: finished };
    });
}

function emptyRubber(role: TeamTieRubber['role']): TeamTieRubber {
    return {
        role,
        status: 'played',
        games: [{ set_number: 1, home: 0, away: 0, is_completed: false }],
    };
}

function normalize(details?: TeamTieScoreDetails | null): TeamTieRubber[] {
    return RUBBERS.map((rubber, index) => {
        const existing = details?.rubbers?.[index];
        if (!existing || existing.role !== rubber.role) {
            return emptyRubber(rubber.role);
        }

        const games = existing.games?.length
            ? existing.games.slice(0, 3)
            : emptyRubber(rubber.role).games;

        return {
            role: rubber.role,
            status: existing.status === 'not_played' ? 'not_played' : 'played',
            games,
        };
    });
}

function rubberStandings(
    rubbers: TeamTieRubber[],
    sportType?: string | null,
): { home: number; away: number; decided: boolean } {
    let home = 0;
    let away = 0;

    for (const rubber of rubbers) {
        const winner = rubberWinner(rubber.games, sportType);
        if (winner === 'home') {
            home += 1;
        } else if (winner === 'away') {
            away += 1;
        } else {
            break;
        }

        if (home >= 2 || away >= 2) {
            return { home, away, decided: true };
        }
    }

    return { home, away, decided: false };
}

export function isTeamTieDecided(
    sportType: string | null | undefined,
    details?: TeamTieScoreDetails | null,
): boolean {
    return rubberStandings(normalize(details), sportType).decided;
}

interface BadmintonTeamTieScorerProps {
    homeName: string;
    awayName: string;
    sportType?: string | null;
    scoreDetails?: TeamTieScoreDetails | null;
    onChange: (
        details: TeamTieScoreDetails,
        homeSummary: number,
        awaySummary: number,
    ) => void;
}

export function BadmintonTeamTieScorer({
    homeName,
    awayName,
    sportType,
    scoreDetails,
    onChange,
}: BadmintonTeamTieScorerProps) {
    const rubbers = useMemo(() => normalize(scoreDetails), [scoreDetails]);

    const publish = (next: TeamTieRubber[]) => {
        let homeRubbers = 0;
        let awayRubbers = 0;
        let decided = false;
        const settled = next.map((rubber) => {
            if (decided) {
                return { ...rubber, status: 'not_played' as const, games: [] };
            }

            const winner = rubberWinner(rubber.games, sportType);
            if (winner === 'home') {
                homeRubbers += 1;
            } else if (winner === 'away') {
                awayRubbers += 1;
            }

            decided = homeRubbers >= 2 || awayRubbers >= 2;

            return { ...rubber, status: 'played' as const };
        });

        onChange({ rubbers: settled }, homeRubbers, awayRubbers);
    };

    const updateGame = (
        rubberIndex: number,
        gameIndex: number,
        side: 'home' | 'away',
        value: number,
    ) => {
        const next = rubbers.map((rubber, index) => {
            if (index !== rubberIndex) {
                return rubber;
            }

            const games = markCountableGames(
                rubber.games.map((game, current) => {
                    if (current !== gameIndex) {
                        return game;
                    }

                    return {
                        ...game,
                        [side]: Number.isFinite(value) ? Math.max(0, value) : 0,
                    };
                }),
                sportType,
            );

            const winner = rubberWinner(games, sportType);
            if (
                gamesToWin(sportType) > 1 &&
                winner === null &&
                games.length < 3 &&
                games.every((game) => game.is_completed)
            ) {
                games.push({
                    set_number: games.length + 1,
                    home: 0,
                    away: 0,
                    is_completed: false,
                });
            }

            return { ...rubber, games };
        });

        publish(next);
    };

    const skippedBefore = (index: number): boolean => {
        let homeRubbers = 0;
        let awayRubbers = 0;

        for (let current = 0; current < index; current += 1) {
            const winner = rubberWinner(rubbers[current].games, sportType);
            if (winner === 'home') {
                homeRubbers += 1;
            } else if (winner === 'away') {
                awayRubbers += 1;
            }

            if (homeRubbers >= 2 || awayRubbers >= 2) {
                return true;
            }
        }

        return false;
    };

    const standings = rubberStandings(rubbers, sportType);

    return (
        <div className="grid w-full min-w-0 gap-3">
            <div className="grid min-w-0 gap-1">
                <p className="text-xs text-muted-foreground">
                    Order of play: Singles, Doubles, Singles. First to 2 rubbers wins.
                </p>
                <p className="text-xs text-muted-foreground">{sportRule(sportType)}</p>
                <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm font-medium">
                    <span className="truncate" title={homeName}>
                        {homeName}
                    </span>
                    <span className="px-1 text-center">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            Rubbers
                        </span>
                        <span className="tabular-nums">
                            {standings.home} – {standings.away}
                        </span>
                    </span>
                    <span className="truncate text-right" title={awayName}>
                        {awayName}
                    </span>
                </div>
            </div>
            {rubbers.map((rubber, rubberIndex) => {
                const skipped = skippedBefore(rubberIndex);
                const winner = skipped ? null : rubberWinner(rubber.games, sportType);
                const label = RUBBERS[rubberIndex].label;
                const started = rubber.games.some((game) => game.home > 0 || game.away > 0);
                const firstUnfinished = rubber.games.findIndex(
                    (game) => !legalGame(sportType, game.home, game.away),
                );

                return (
                    <div
                        key={rubber.role}
                        className="min-w-0 rounded-lg border border-border/70 p-3"
                    >
                        <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
                            <span className="shrink-0 text-sm font-semibold">{label}</span>
                            {skipped ? (
                                <Badge variant="outline">Game did not proceed</Badge>
                            ) : winner ? (
                                <Badge className="max-w-[60%] truncate">
                                    {winner === 'home' ? homeName : awayName}
                                </Badge>
                            ) : started ? (
                                <Badge variant="outline">Not finished</Badge>
                            ) : (
                                <Badge variant="outline">{rubberHint(sportType)}</Badge>
                            )}
                        </div>
                        {skipped ? (
                            <p className="text-xs text-muted-foreground">
                                This rubber is not played. One department already won 2.
                            </p>
                        ) : (
                            <div className="grid min-w-0 gap-2">
                                <div className="grid min-w-0 grid-cols-[4rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                                    <span />
                                    <span className="truncate text-xs font-medium" title={homeName}>
                                        {homeName}
                                    </span>
                                    <span className="truncate text-right text-xs font-medium" title={awayName}>
                                        {awayName}
                                    </span>
                                </div>
                                {rubber.games.map((game, gameIndex) => {
                                    const blocked = firstUnfinished !== -1 && gameIndex > firstUnfinished;
                                    const reason = blocked
                                        ? null
                                        : unfinishedReason(sportType, game.home, game.away);

                                    return (
                                        <div key={game.set_number} className="grid gap-1">
                                            <div className="grid min-w-0 grid-cols-[4rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                                                <span className="text-xs text-muted-foreground">
                                                    Game {game.set_number}
                                                </span>
                                                <Input
                                                    type="number"
                                                    inputMode="numeric"
                                                    min={0}
                                                    aria-label={`${label} game ${game.set_number} ${homeName}`}
                                                    value={game.home}
                                                    className={cn(
                                                        'h-11',
                                                        game.is_completed &&
                                                            game.home > game.away &&
                                                            'border-primary',
                                                        reason && 'border-destructive',
                                                    )}
                                                    onChange={(event) =>
                                                        updateGame(
                                                            rubberIndex,
                                                            gameIndex,
                                                            'home',
                                                            Number(event.target.value),
                                                        )
                                                    }
                                                />
                                                <Input
                                                    type="number"
                                                    inputMode="numeric"
                                                    min={0}
                                                    aria-label={`${label} game ${game.set_number} ${awayName}`}
                                                    value={game.away}
                                                    className={cn(
                                                        'h-11',
                                                        game.is_completed &&
                                                            game.away > game.home &&
                                                            'border-primary',
                                                        reason && 'border-destructive',
                                                    )}
                                                    onChange={(event) =>
                                                        updateGame(
                                                            rubberIndex,
                                                            gameIndex,
                                                            'away',
                                                            Number(event.target.value),
                                                        )
                                                    }
                                                />
                                            </div>
                                            {blocked ? (
                                                <p className="text-xs text-destructive">
                                                    This game does not count until Game {firstUnfinished + 1} is finished.
                                                </p>
                                            ) : reason ? (
                                                <p className="text-xs text-destructive">{reason}</p>
                                            ) : null}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
