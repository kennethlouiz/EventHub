import { CalendarClock, GitBranch, MapPin, Swords } from 'lucide-react';
import { Fragment, useMemo } from 'react';

import { CompetitionTeamAvatar } from '@/components/competition/competition-team-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatMatchSideScore } from '@/lib/chess-scoring';
import { createByeResolver } from '@/lib/tournament-byes';
import type { ByeResolver } from '@/lib/tournament-byes';
import type { SportMatchResource, SportTeamResource } from '@/types';

type BracketTeam = Pick<SportTeamResource, 'name' | 'logo_url' | 'seed' | 'competition_team'>;

export type BracketMatch = Omit<SportMatchResource, 'home_team' | 'away_team' | 'bracket_key' | 'awarded_winner_team_id'> & {
    home_team?: BracketTeam | null;
    away_team?: BracketTeam | null;
};

interface EliminationBracketProps<Match extends BracketMatch> {
    matches: Match[];
    champion?: SportTeamResource | null;
    onScore?: (match: Match) => void;
}

function getRoundTitle(
    round: number,
    totalRounds: number,
    phase: string,
    isDoubleElim: boolean,
): string {
    if (phase === 'third_place') {
        return 'Third Place Match';
    }

    if (phase === 'grand_final') {
        return 'Grand Final';
    }

    if (phase === 'grand_final_reset') {
        return 'Grand Final (Reset)';
    }

    if (phase === 'losers_bracket') {
        if (round === totalRounds) {
            return 'Lower Bracket Final';
        }
        if (round === totalRounds - 1 && totalRounds >= 3) {
            return 'Lower Bracket Semifinals';
        }
        if (round === totalRounds - 2 && totalRounds >= 4) {
            return 'Lower Bracket Quarterfinals';
        }
        return `Lower Bracket Round ${round}`;
    }

    // Upper / Single Elimination Bracket
    const remaining = totalRounds - round;

    if (isDoubleElim) {
        if (remaining === 0) {
            return 'Upper Bracket Final';
        }
        if (remaining === 1) {
            return 'Upper Bracket Semifinals';
        }
        if (remaining === 2) {
            return 'Upper Bracket Quarterfinals';
        }
        return `Upper Bracket Round ${round}`;
    }

    if (remaining === 0) {
        return 'Final';
    }
    if (remaining === 1) {
        return 'Semifinals';
    }
    if (remaining === 2) {
        return 'Quarterfinals';
    }

    return `Round ${round}`;
}

function score(match: BracketMatch, side: 'home' | 'away'): string {
    return String(formatMatchSideScore(match, side, '—'));
}

function schedule(value: string | null): string {
    if (!value) {
        return 'Schedule TBA';
    }

    return new Date(value).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function RoundConnector({
    fromCount,
    toCount,
}: {
    fromCount: number;
    toCount: number;
}) {
    if (fromCount <= 0 || toCount <= 0) return null;

    // 2-to-1 Merge (Classic Bracket branch: 2 source matches merge into 1 target match)
    if (fromCount === toCount * 2) {
        return (
            <div className="flex flex-col w-8 shrink-0">
                {/* Spacer matching column header height */}
                <div className="mb-3 h-[27px]" />
                <div className="flex-1 flex items-stretch">
                    <svg
                        className="w-full h-full"
                        viewBox="0 0 32 100"
                        preserveAspectRatio="none"
                        fill="none"
                    >
                        {Array.from({ length: toCount }).map((_, k) => {
                            const topIdx = 2 * k;
                            const botIdx = 2 * k + 1;
                            const y1 = ((2 * topIdx + 1) / (2 * fromCount)) * 100;
                            const y2 = ((2 * botIdx + 1) / (2 * fromCount)) * 100;
                            const yMid = ((2 * k + 1) / (2 * toCount)) * 100;

                            return (
                                <g
                                    key={k}
                                    className="stroke-muted-foreground/40 dark:stroke-slate-600"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    vectorEffect="non-scaling-stroke"
                                >
                                    {/* Top match line out and turn down */}
                                    <path d={`M 0 ${y1} H 16 V ${yMid}`} />
                                    {/* Bottom match line out and turn up */}
                                    <path d={`M 0 ${y2} H 16 V ${yMid}`} />
                                    {/* Merged line forward to next round match */}
                                    <path d={`M 16 ${yMid} H 32`} />
                                </g>
                            );
                        })}
                    </svg>
                </div>
            </div>
        );
    }

    // 1-to-1 Direct pass (Equal match count across rounds)
    if (fromCount === toCount) {
        return (
            <div className="flex flex-col w-8 shrink-0">
                <div className="mb-3 h-[27px]" />
                <div className="flex-1 flex items-stretch">
                    <svg
                        className="w-full h-full"
                        viewBox="0 0 32 100"
                        preserveAspectRatio="none"
                        fill="none"
                    >
                        {Array.from({ length: toCount }).map((_, k) => {
                            const y = ((2 * k + 1) / (2 * toCount)) * 100;
                            return (
                                <path
                                    key={k}
                                    d={`M 0 ${y} H 32`}
                                    className="stroke-muted-foreground/40 dark:stroke-slate-600"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                    vectorEffect="non-scaling-stroke"
                                />
                            );
                        })}
                    </svg>
                </div>
            </div>
        );
    }

    // General fallback: connect each target to nearest source
    return (
        <div className="flex flex-col w-8 shrink-0">
            <div className="mb-3 h-[27px]" />
            <div className="flex-1 flex items-stretch">
                <svg
                    className="w-full h-full"
                    viewBox="0 0 32 100"
                    preserveAspectRatio="none"
                    fill="none"
                >
                    {Array.from({ length: toCount }).map((_, k) => {
                        const yTarget = ((2 * k + 1) / (2 * toCount)) * 100;
                        const srcIdx = Math.min(k, fromCount - 1);
                        const ySrc = ((2 * srcIdx + 1) / (2 * fromCount)) * 100;

                        return (
                            <path
                                key={k}
                                d={`M 0 ${ySrc} H 16 V ${yTarget} H 32`}
                                className="stroke-muted-foreground/40 dark:stroke-slate-600"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                vectorEffect="non-scaling-stroke"
                            />
                        );
                    })}
                </svg>
            </div>
        </div>
    );
}

function MatchCard<Match extends BracketMatch>({
    match,
    onScore,
    resolver,
}: {
    match: Match;
    onScore?: (match: Match) => void;
    resolver: ByeResolver;
}) {
    const isLive = match.status === 'in_progress';
    const isCompleted = match.status === 'completed';
    const isBye = resolver.isBye(match);
    const playable =
        match.home_team_id !== null &&
        match.away_team_id !== null &&
        !isCompleted &&
        match.status !== 'cancelled';

    return (
        <div
            className={`group relative w-56 select-none rounded-md border bg-card text-card-foreground shadow-xs transition-all ${
                isLive
                    ? 'border-red-500/70 shadow-red-500/10 ring-1 ring-red-500/40'
                    : isCompleted
                      ? 'border-border/80 hover:border-border'
                      : 'border-border/60 hover:border-border'
            }`}
        >
            {/* Live indicator dot */}
            {isLive && (
                <span className="absolute -top-1.5 -right-1.5 flex h-3 w-3 z-20">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-red-500 text-[8px] font-bold text-white items-center justify-center" />
                </span>
            )}

            {/* Match Rows (Liquipedia style) */}
            <div className="flex flex-col text-xs divide-y divide-border/60">
                {(['home', 'away'] as const).map((side) => {
                    const participant =
                        side === 'home' ? match.home_team : match.away_team;
                    const participantId =
                        side === 'home'
                            ? match.home_team_id
                            : match.away_team_id;

                    const slotIsBye = resolver.slotIsBye(match, side);
                    const participantLabel = resolver.participantLabel(match, side);

                    const isWinner =
                        isCompleted &&
                        match.winner_team_id === participantId &&
                        participantId !== null;

                    const isLoser =
                        isCompleted &&
                        match.winner_team_id !== null &&
                        match.winner_team_id !== participantId &&
                        participantId !== null;

                    return (
                        <div
                            key={side}
                            className={`flex h-7 items-center justify-between transition-colors ${
                                isWinner
                                    ? 'bg-emerald-500/10 font-bold text-emerald-400 dark:bg-emerald-950/40'
                                    : isLoser
                                      ? 'text-muted-foreground/70 bg-transparent'
                                      : 'text-foreground hover:bg-muted/30'
                            }`}
                        >
                            {/* Team Name and Logo/Seed */}
                            <div className="flex min-w-0 flex-1 items-center gap-1.5 px-2 truncate">
                                {participant?.seed && (
                                    <span className="flex h-3.5 min-w-3.5 items-center justify-center rounded bg-muted/80 px-0.5 text-[9px] font-bold text-muted-foreground">
                                        {participant.seed}
                                    </span>
                                )}
                                {participant && (
                                    <CompetitionTeamAvatar
                                        name={participant.name}
                                        code={participant.competition_team?.code}
                                        color={participant.competition_team?.color}
                                        logoUrl={participant.logo_url}
                                        className="size-5"
                                    />
                                )}
                                <span
                                    className={`truncate text-xs ${
                                        isWinner
                                            ? 'font-bold text-emerald-400 dark:text-emerald-300'
                                            : participant?.name
                                              ? 'font-medium'
                                              : slotIsBye
                                                ? 'text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60'
                                                : 'text-muted-foreground/50 italic'
                                    }`}
                                    title={participantLabel}
                                >
                                    {participantLabel}
                                    {participant?.competition_team &&
                                        participant.name !== participant.competition_team.name && (
                                            <span className="ml-1 text-[10px] opacity-75 font-normal">
                                                [{participant.competition_team.code || participant.competition_team.name}]
                                            </span>
                                        )}
                                </span>
                            </div>

                            {/* Score Box */}
                            <div
                                className={`flex h-full w-8 shrink-0 items-center justify-center border-l border-border/60 text-xs font-mono font-bold tabular-nums ${
                                    isWinner
                                        ? 'bg-emerald-500/20 text-emerald-400 dark:text-emerald-300'
                                        : 'bg-muted/40 text-muted-foreground'
                                }`}
                            >
                                {score(match, side)}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Info / Edit Trigger Button on right edge */}
            <div className="absolute -right-2.5 top-1/2 -translate-y-1/2 z-10">
                <Popover>
                    <PopoverTrigger asChild>
                        <button
                            type="button"
                            className="flex h-5 w-5 items-center justify-center rounded-full border border-border bg-background text-[10px] font-bold text-muted-foreground shadow-xs hover:border-primary hover:text-foreground transition-all cursor-pointer"
                            title="Match details"
                        >
                            i
                        </button>
                    </PopoverTrigger>
                    <PopoverContent
                        side="right"
                        align="center"
                        className="w-64 p-3 text-xs space-y-2 rounded-xl shadow-lg border-border"
                    >
                        <div className="flex items-center justify-between border-b border-border/60 pb-1.5">
                            <span className="font-bold text-foreground truncate pr-2">
                                {resolver.participantLabel(match, 'home')} vs {resolver.participantLabel(match, 'away')}
                            </span>
                            <Badge
                                variant={
                                    isLive
                                        ? 'destructive'
                                        : isCompleted
                                          ? 'default'
                                          : 'outline'
                                }
                                className="text-[9px] h-4 uppercase font-bold shrink-0"
                            >
                                {isBye ? 'BYE' : match.status.replace('_', ' ')}
                            </Badge>
                        </div>

                        <div className="space-y-1 text-muted-foreground text-[11px]">
                            {isBye ? (
                                <p>No opponent. The other team advances automatically.</p>
                            ) : (
                                <>
                                    <div className="flex items-center gap-1.5">
                                        <CalendarClock className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                                        <span>{schedule(match.scheduled_at)}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <MapPin className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                                        <span>{match.venue ?? 'Venue TBA'}</span>
                                    </div>
                                </>
                            )}
                            {match.result_type === 'forfeit' && (
                                <p className="text-amber-500 font-semibold pt-0.5">
                                    Result: Won by forfeit
                                </p>
                            )}
                            {match.score_display && match.result_type !== 'forfeit' && (
                                <div className="border-t border-border/40 pt-1">
                                    <span className="text-[10px] uppercase font-bold text-muted-foreground block">Breakdown</span>
                                    <span className="font-mono text-primary font-bold text-xs">{match.score_display}</span>
                                </div>
                            )}
                            {(match.winner_to_match_id || match.loser_to_match_id) && (
                                <div className="border-t border-border/40 pt-1 text-[10px] text-muted-foreground/80 space-y-0.5">
                                    {match.winner_to_match_id && (
                                        <p>Winner &rarr; Match #{match.winner_to_match_id}</p>
                                    )}
                                    {match.loser_to_match_id && (
                                        <p>Drop to Lower Bracket &rarr; Match #{match.loser_to_match_id}</p>
                                    )}
                                </div>
                            )}
                        </div>

                        {playable && onScore && (
                            <Button
                                type="button"
                                size="sm"
                                variant="default"
                                className="w-full h-7 text-xs rounded-lg mt-1"
                                onClick={() => onScore(match)}
                            >
                                Enter score
                            </Button>
                        )}
                    </PopoverContent>
                </Popover>
            </div>
        </div>
    );
}

export function EliminationBracket<Match extends BracketMatch>({
    matches,
    onScore,
}: EliminationBracketProps<Match>) {
    const resolver = useMemo(() => createByeResolver(matches), [matches]);

    const validMatches = useMemo(() => {
        return matches.filter(
            (match) =>
                match.phase !== 'round_robin' &&
                match.phase !== 'grand_final_reset',
        );
    }, [matches]);

    const isDoubleElimination = useMemo(() => {
        return validMatches.some(
            (m) =>
                m.phase === 'losers_bracket' ||
                m.phase === 'grand_final',
        );
    }, [validMatches]);

    // Grouping for Double Elimination
    const doubleElimData = useMemo(() => {
        if (!isDoubleElimination) return null;

        const winnersRoundsMap = new Map<number, Match[]>();
        const losersRoundsMap = new Map<number, Match[]>();
        const grandFinalList: Match[] = [];

        validMatches.forEach((match) => {
            if (match.phase === 'grand_final') {
                grandFinalList.push(match);
            } else if (match.phase === 'losers_bracket') {
                const list = losersRoundsMap.get(match.round) ?? [];
                list.push(match);
                losersRoundsMap.set(match.round, list);
            } else {
                // 'winners_bracket' or 'main'
                const list = winnersRoundsMap.get(match.round) ?? [];
                list.push(match);
                winnersRoundsMap.set(match.round, list);
            }
        });

        // Sort rounds
        const winnersRounds = Array.from(winnersRoundsMap.entries()).sort(
            ([a], [b]) => a - b,
        );
        const losersRounds = Array.from(losersRoundsMap.entries()).sort(
            ([a], [b]) => a - b,
        );
        grandFinalList.sort((a, b) => a.round - b.round);

        const totalWinnersRounds = winnersRounds.at(-1)?.[0] ?? 1;
        const totalLosersRounds = losersRounds.at(-1)?.[0] ?? 1;
        const maxColumns = Math.max(winnersRounds.length, losersRounds.length);

        return {
            winnersRounds,
            losersRounds,
            grandFinalMatches: grandFinalList,
            totalWinnersRounds,
            totalLosersRounds,
            maxColumns,
        };
    }, [validMatches, isDoubleElimination]);

    // Grouping for Single Elimination
    const singleElimRounds = useMemo(() => {
        if (isDoubleElimination) return null;

        const roundsMap = new Map<number, Match[]>();
        const thirdPlaceMatches: Match[] = [];

        validMatches.forEach((match) => {
            if (match.phase === 'third_place') {
                thirdPlaceMatches.push(match);
            } else {
                const list = roundsMap.get(match.round) ?? [];
                list.push(match);
                roundsMap.set(match.round, list);
            }
        });

        const rounds = Array.from(roundsMap.entries()).sort(
            ([a], [b]) => a - b,
        );
        return {
            rounds,
            thirdPlaceMatches,
            totalRounds: rounds.at(-1)?.[0] ?? 1,
        };
    }, [validMatches, isDoubleElimination]);

    if (validMatches.length === 0) {
        return (
            <Card className="border-border">
                <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
                    <GitBranch className="size-8 text-muted-foreground/40" />
                    <div>
                        <p className="font-semibold text-sm">No bracket yet</p>
                        <p className="text-xs text-muted-foreground">
                            The bracket appears after playoff or tournament fixtures are generated.
                        </p>
                    </div>
                </CardContent>
            </Card>
        );
    }

    // ─────────────────────────────────────────────────────────────
    // DOUBLE ELIMINATION LAYOUT (Liquipedia Structure: Upper & Lower Stacked, Grand Final Column at End)
    // ─────────────────────────────────────────────────────────────
    if (isDoubleElimination && doubleElimData) {
        const {
            winnersRounds,
            losersRounds,
            grandFinalMatches,
            totalWinnersRounds,
            totalLosersRounds,
            maxColumns,
        } = doubleElimData;

        // Construct aligned Upper Bracket column slots matching maxColumns
        // When Lower Bracket has more rounds (e.g. 3 vs 2), Upper Final is placed in the final column (above Lower Final)
        const upperColumns: Array<{
            round: number;
            matches: Match[];
            isBridge?: boolean;
        }> = [];

        if (winnersRounds.length === maxColumns) {
            winnersRounds.forEach(([round, roundMatches]) => {
                upperColumns.push({ round, matches: roundMatches });
            });
        } else {
            // Distribute rounds: first rounds start at 0, Upper Final is in maxColumns - 1
            const finalRound = winnersRounds[winnersRounds.length - 1];
            const preFinalRounds = winnersRounds.slice(0, -1);

            preFinalRounds.forEach(([round, roundMatches]) => {
                upperColumns.push({ round, matches: roundMatches });
            });

            // Fill bridge gap columns
            const bridgeCount = maxColumns - preFinalRounds.length - 1;
            for (let i = 0; i < bridgeCount; i++) {
                upperColumns.push({
                    round: -1,
                    matches: [],
                    isBridge: true,
                });
            }

            // Upper Final placed in the last column
            upperColumns.push({ round: finalRound[0], matches: finalRound[1] });
        }

        return (
            <div className="space-y-6">
                <div className="overflow-x-auto pb-4 scrollbar-thin">
                    <div className="flex min-w-max items-stretch px-1">
                        {/* Upper & Lower Brackets Stacked */}
                        <div className="flex flex-col gap-8">
                            {/* UPPER BRACKET */}
                            <div className="flex items-stretch gap-0">
                                {upperColumns.map((col, cIdx) => {
                                    if (col.isBridge) {
                                        return (
                                            <Fragment key={`upper-bridge-${cIdx}`}>
                                                <div className="flex w-56 shrink-0 flex-col">
                                                    <div className="mb-3 h-[27px]" />
                                                    <div className="flex flex-1 items-center justify-center min-h-[140px]">
                                                        <div className="w-full border-t border-muted-foreground/40 dark:border-slate-600" />
                                                    </div>
                                                </div>
                                                {cIdx < upperColumns.length - 1 && (
                                                    <RoundConnector fromCount={1} toCount={1} />
                                                )}
                                            </Fragment>
                                        );
                                    }

                                    const nextCol = upperColumns[cIdx + 1];
                                    const toCount = nextCol?.isBridge
                                        ? 1
                                        : nextCol?.matches.length ?? 0;

                                    return (
                                        <Fragment key={`upper-col-${col.round}`}>
                                            <div className="flex w-56 shrink-0 flex-col">
                                                {/* Column Header */}
                                                <div className="mb-3 flex items-center justify-center rounded-md border border-border/70 bg-muted/80 py-1 px-2.5 shadow-xs">
                                                    <h4 className="text-[11px] font-bold text-foreground/90 tracking-wide text-center truncate">
                                                        {getRoundTitle(
                                                            col.round,
                                                            totalWinnersRounds,
                                                            'winners_bracket',
                                                            true,
                                                        )}
                                                    </h4>
                                                </div>
                                                <div className="flex flex-1 flex-col justify-around gap-4 min-h-[140px]">
                                                    {col.matches.map((match) => (
                                                        <MatchCard
                                                            key={match.id}
                                                            match={match}
                                                            onScore={onScore} resolver={resolver}
                                                        />
                                                    ))}
                                                </div>
                                            </div>

                                            {cIdx < upperColumns.length - 1 && (
                                                <RoundConnector
                                                    fromCount={col.matches.length}
                                                    toCount={toCount}
                                                />
                                            )}
                                        </Fragment>
                                    );
                                })}
                            </div>

                            {/* LOWER BRACKET */}
                            <div className="flex items-stretch gap-0">
                                {losersRounds.map(([round, roundMatches], rIdx) => (
                                    <Fragment key={`losers-frag-${round}`}>
                                        <div
                                            key={`losers-${round}`}
                                            className="flex w-56 shrink-0 flex-col"
                                        >
                                            {/* Column Header */}
                                            <div className="mb-3 flex items-center justify-center rounded-md border border-border/70 bg-muted/80 py-1 px-2.5 shadow-xs">
                                                <h4 className="text-[11px] font-bold text-foreground/90 tracking-wide text-center truncate">
                                                    {getRoundTitle(
                                                        round,
                                                        totalLosersRounds,
                                                        'losers_bracket',
                                                        true,
                                                    )}
                                                </h4>
                                            </div>
                                            <div className="flex flex-1 flex-col justify-around gap-4 min-h-[140px]">
                                                {roundMatches.map((match) => (
                                                    <MatchCard
                                                        key={match.id}
                                                        match={match}
                                                        onScore={onScore} resolver={resolver}
                                                    />
                                                ))}
                                            </div>
                                        </div>

                                        {rIdx < losersRounds.length - 1 && (
                                            <RoundConnector
                                                fromCount={roundMatches.length}
                                                toCount={losersRounds[rIdx + 1][1].length}
                                            />
                                        )}
                                    </Fragment>
                                ))}
                            </div>
                        </div>

                        {/* Grand Final Column seamlessly following Upper and Lower Finals */}
                        {grandFinalMatches.length > 0 && (
                            <div className="flex items-stretch">
                                {/* Connector from Upper & Lower Finals directly into Grand Final */}
                                <div className="flex flex-col w-8 shrink-0">
                                    <div className="mb-3 h-[27px]" />
                                    <div className="flex-1 flex items-stretch">
                                        <svg
                                            className="w-full h-full"
                                            viewBox="0 0 32 100"
                                            preserveAspectRatio="none"
                                            fill="none"
                                        >
                                            <g
                                                className="stroke-muted-foreground/40 dark:stroke-slate-600"
                                                strokeWidth="1.5"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                vectorEffect="non-scaling-stroke"
                                            >
                                                {/* Line from Upper Final (center of top half: 25%) */}
                                                <path d="M 0 25 H 16 V 50 H 32" />
                                                {/* Line from Lower Final (center of bottom half: 75%) */}
                                                <path d="M 0 75 H 16 V 50" />
                                            </g>
                                        </svg>
                                    </div>
                                </div>

                                {/* Grand Final Match Column with Amber/Yellow Highlight Header */}
                                <div className="flex w-56 shrink-0 flex-col">
                                    <div className="mb-3 flex items-center justify-center rounded-md border border-amber-500/40 bg-amber-500/10 py-1 px-2.5 shadow-xs">
                                        <h4 className="text-[11px] font-bold text-amber-400 tracking-wide text-center truncate">
                                            Grand Final
                                        </h4>
                                    </div>
                                    <div className="flex flex-1 flex-col justify-center gap-4 min-h-[140px]">
                                        {grandFinalMatches.map((match) => (
                                            <div key={match.id} className="space-y-1.5">
                                                <MatchCard match={match} onScore={onScore} resolver={resolver} />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    // ─────────────────────────────────────────────────────────────
    // SINGLE ELIMINATION / REGULAR BRACKET LAYOUT
    // ─────────────────────────────────────────────────────────────
    const { rounds, thirdPlaceMatches, totalRounds } = singleElimRounds as {
        rounds: [number, Match[]][];
        thirdPlaceMatches: Match[];
        totalRounds: number;
    };

    const hasThirdPlace = thirdPlaceMatches.length > 0;
    const preFinalRounds = hasThirdPlace ? rounds.slice(0, -1) : rounds;
    const finalRound = hasThirdPlace ? rounds[rounds.length - 1] : null;

    return (
        <div className="space-y-6">
            <div className="overflow-x-auto pb-4 scrollbar-thin">
                <div className="flex min-w-max items-stretch gap-0 px-1">
                    {/* Pre-Final Rounds (or all rounds if no 3rd place match) */}
                    {preFinalRounds.map(([round, roundMatches], rIdx) => {
                        const isLast = rIdx === preFinalRounds.length - 1;
                        const isFinalColumn = isLast && !hasThirdPlace;

                        return (
                            <Fragment key={`round-frag-${round}`}>
                                <section
                                    key={`round-${round}`}
                                    className="flex w-56 shrink-0 flex-col"
                                >
                                    {/* Column Header: Yellow highlight for Final when no 3rd place match */}
                                    <div
                                        className={`mb-3 flex items-center justify-center rounded-md py-1 px-2.5 shadow-xs border ${
                                            isFinalColumn
                                                ? 'border-amber-500/40 bg-amber-500/10'
                                                : 'border-border/70 bg-muted/80'
                                        }`}
                                    >
                                        <h4
                                            className={`text-[11px] font-bold tracking-wide text-center truncate ${
                                                isFinalColumn
                                                    ? 'text-amber-400'
                                                    : 'text-foreground/90'
                                            }`}
                                        >
                                            {getRoundTitle(
                                                round,
                                                totalRounds,
                                                'main',
                                                false,
                                            )}
                                        </h4>
                                    </div>
                                    <div className="flex flex-1 flex-col justify-around gap-4 min-h-[140px]">
                                        {roundMatches.map((match) => (
                                            <MatchCard
                                                key={match.id}
                                                match={match}
                                                onScore={onScore} resolver={resolver}
                                            />
                                        ))}
                                    </div>
                                </section>

                                {/* Connector between intermediate rounds */}
                                {!isLast && (
                                    <RoundConnector
                                        fromCount={roundMatches.length}
                                        toCount={preFinalRounds[rIdx + 1][1].length}
                                    />
                                )}

                                {/* Liquipedia connector merging Semifinals into Final (exact alignment with Semifinal 1) */}
                                {isLast && hasThirdPlace && (
                                    <div className="flex flex-col w-8 shrink-0">
                                        <div className="mb-3 h-[27px]" />
                                        <div className="flex-1 flex items-stretch">
                                            <svg
                                                className="w-full h-full"
                                                viewBox="0 0 32 100"
                                                preserveAspectRatio="none"
                                                fill="none"
                                            >
                                                <g
                                                    className="stroke-muted-foreground/40 dark:stroke-slate-600"
                                                    strokeWidth="1.5"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    vectorEffect="non-scaling-stroke"
                                                >
                                                    {/* Semifinal 1 (25%) straight horizontal line into Final (25%) */}
                                                    <path d="M 0 25 H 32" />
                                                    {/* Semifinal 2 (75%) goes right and up to merge into Final at 25% */}
                                                    <path d="M 0 75 H 16 V 25" />
                                                </g>
                                            </svg>
                                        </div>
                                    </div>
                                )}
                            </Fragment>
                        );
                    })}

                    {/* Final Column: Final on top (matching Semifinal 1 slot) + Third Place Match on bottom (matching Semifinal 2 slot) */}
                    {hasThirdPlace && finalRound && (
                        <div className="flex w-56 shrink-0 flex-col">
                            {/* Final Column Header with Yellow/Amber Highlight */}
                            <div className="mb-3 flex items-center justify-center rounded-md border border-amber-500/40 bg-amber-500/10 py-1 px-2.5 shadow-xs">
                                <h4 className="text-[11px] font-bold text-amber-400 tracking-wide text-center truncate">
                                    {getRoundTitle(
                                        finalRound[0],
                                        totalRounds,
                                        'main',
                                        false,
                                    )}
                                </h4>
                            </div>

                            {/* Column Body: Slot 1 has Final match (at 25%), Slot 2 has Third Place Match (at 75%) */}
                            <div className="flex flex-1 flex-col justify-around gap-4 min-h-[140px]">
                                {/* Slot 1: Final Match Box (horizontally aligned with Semifinal 1) */}
                                <div className="flex flex-col">
                                    {finalRound[1].map((match) => (
                                        <MatchCard
                                            key={match.id}
                                            match={match}
                                            onScore={onScore} resolver={resolver}
                                        />
                                    ))}
                                </div>

                                {/* Slot 2: Third Place Match Box (horizontally aligned with Semifinal 2) */}
                                <div className="flex flex-col gap-2">
                                    <div className="flex items-center justify-center rounded-md border border-border/70 bg-muted/80 py-1 px-2.5 shadow-xs">
                                        <h4 className="text-[11px] font-bold text-foreground/90 tracking-wide text-center truncate">
                                            Third Place Match
                                        </h4>
                                    </div>
                                    {thirdPlaceMatches.map((match) => (
                                        <MatchCard
                                            key={match.id}
                                            match={match}
                                            onScore={onScore} resolver={resolver}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
