import { CalendarClock, GitBranch, MapPin, Trophy } from 'lucide-react';
import { useMemo } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { SportMatchResource, SportTeamResource } from '@/types';

interface EliminationBracketProps {
    matches: SportMatchResource[];
    champion?: SportTeamResource | null;
    onScore?: (match: SportMatchResource) => void;
}

const phaseOrder = [
    'main',
    'winners_bracket',
    'losers_bracket',
    'grand_final',
    'grand_final_reset',
];

function roundName(round: number, totalRounds: number, phase: string): string {
    if (phase === 'losers_bracket') {
        return `Losers Round ${round}`;
    }

    if (phase === 'grand_final') {
        return 'Grand Final';
    }

    if (phase === 'grand_final_reset') {
        return 'Grand Final Reset';
    }

    const remaining = totalRounds - round;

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

function phaseName(phase: string): string {
    if (phase === 'losers_bracket') {
        return 'Losers Bracket';
    }

    if (phase === 'grand_final' || phase === 'grand_final_reset') {
        return 'Championship';
    }

    return 'Winners Bracket';
}

function score(match: SportMatchResource, side: 'home' | 'away'): string {
    if (match.result_type === 'forfeit' || match.result_type === 'bye') {
        return match.winner_team_id ===
            (side === 'home' ? match.home_team_id : match.away_team_id)
            ? 'W'
            : '—';
    }

    const value = side === 'home' ? match.home_score : match.away_score;

    return value === null ? '—' : String(value);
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

function MatchCard({
    match,
    onScore,
    hasConnector,
}: {
    match: SportMatchResource;
    onScore?: (match: SportMatchResource) => void;
    hasConnector?: boolean;
}) {
    const playable =
        match.home_team_id !== null &&
        match.away_team_id !== null &&
        match.status !== 'completed' &&
        match.status !== 'cancelled';

    return (
        <Card
            className={
                hasConnector
                    ? 'relative after:absolute after:top-1/2 after:left-full after:hidden after:w-8 after:border-t after:border-border lg:after:block'
                    : 'relative'
            }
        >
            <CardContent className="space-y-3 pt-6">
                <div className="flex flex-wrap items-center gap-2">
                    <Badge
                        variant={
                            match.status === 'in_progress'
                                ? 'destructive'
                                : 'outline'
                        }
                        className="capitalize"
                    >
                        {match.status.replace('_', ' ')}
                    </Badge>
                    {match.result_type !== 'normal' && (
                        <Badge variant="secondary" className="capitalize">
                            {match.result_type === 'forfeit'
                                ? 'Won by forfeit'
                                : 'Bye'}
                        </Badge>
                    )}
                </div>
                <div className="space-y-1 text-xs text-muted-foreground">
                    <p className="flex items-center gap-1">
                        <CalendarClock className="size-3" />
                        {schedule(match.scheduled_at)}
                    </p>
                    <p className="flex items-center gap-1">
                        <MapPin className="size-3" />
                        {match.venue ?? 'Venue TBA'}
                    </p>
                </div>
                <div className="space-y-2">
                    {(['home', 'away'] as const).map((side) => {
                        const participant =
                            side === 'home' ? match.home_team : match.away_team;
                        const participantId =
                            side === 'home'
                                ? match.home_team_id
                                : match.away_team_id;

                        return (
                            <div
                                key={side}
                                className={`flex items-center justify-between rounded-md border px-3 py-2 ${
                                    match.winner_team_id === participantId &&
                                    participantId !== null
                                        ? 'border-green-500/50 bg-green-500/10'
                                        : ''
                                }`}
                            >
                                <span className="flex min-w-0 items-center gap-2 truncate font-medium">
                                    {participant?.seed && (
                                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold">
                                            {participant.seed}
                                        </span>
                                    )}
                                    <span className="truncate">
                                        {participant?.name ?? 'TBD'}
                                    </span>
                                </span>
                                <span className="font-mono font-bold">
                                    {score(match, side)}
                                </span>
                            </div>
                        );
                    })}
                </div>
                {(match.winner_to_match_id || match.loser_to_match_id) && (
                    <p className="text-[11px] text-muted-foreground">
                        {match.winner_to_match_id &&
                            `Winner → match #${match.winner_to_match_id}`}
                        {match.winner_to_match_id &&
                            match.loser_to_match_id &&
                            ' · '}
                        {match.loser_to_match_id &&
                            `Loser → match #${match.loser_to_match_id}`}
                    </p>
                )}
                {playable && onScore && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => onScore(match)}
                    >
                        Enter / update score
                    </Button>
                )}
            </CardContent>
        </Card>
    );
}

export function EliminationBracket({
    matches,
    champion,
    onScore,
}: EliminationBracketProps) {
    const phaseGroups = useMemo(() => {
        const grouped = new Map<string, Map<number, SportMatchResource[]>>();

        matches
            .filter(
                (match) =>
                    match.phase !== 'round_robin' &&
                    !(
                        match.phase === 'grand_final_reset' &&
                        match.status === 'cancelled'
                    ),
            )
            .forEach((match) => {
                const phase = match.phase || 'main';
                const rounds = grouped.get(phase) ?? new Map();
                rounds.set(match.round, [
                    ...(rounds.get(match.round) ?? []),
                    match,
                ]);
                grouped.set(phase, rounds);
            });

        return Array.from(grouped.entries())
            .sort(
                ([phaseA], [phaseB]) =>
                    phaseOrder.indexOf(phaseA) - phaseOrder.indexOf(phaseB),
            )
            .map(([phase, rounds]) => ({
                phase,
                rounds: Array.from(rounds.entries()).sort(([a], [b]) => a - b),
            }));
    }, [matches]);

    if (phaseGroups.length === 0) {
        return (
            <Card>
                <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                    <GitBranch className="size-10 text-muted-foreground/40" />
                    <div>
                        <p className="font-semibold">No bracket yet</p>
                        <p className="text-sm text-muted-foreground">
                            The bracket appears after playoff fixtures are
                            generated.
                        </p>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-8">
            {phaseGroups.map(({ phase, rounds }, phaseIndex) => {
                const totalRounds = rounds.at(-1)?.[0] ?? 0;
                const showChampion =
                    champion && phaseIndex === phaseGroups.length - 1;

                return (
                    <section key={phase} className="space-y-3">
                        <h3 className="text-sm font-bold tracking-wide uppercase">
                            {phaseName(phase)}
                        </h3>
                        <div className="overflow-x-auto pb-4">
                            <div className="flex min-w-max items-stretch gap-8 px-1">
                                {rounds.map(([round, roundMatches]) => (
                                    <section
                                        key={`${phase}-${round}`}
                                        className="flex w-72 flex-col"
                                    >
                                        <div className="mb-4 flex items-center justify-center gap-2">
                                            {(phase === 'grand_final' ||
                                                phase ===
                                                    'grand_final_reset') && (
                                                <Trophy className="size-4 text-amber-500" />
                                            )}
                                            <h4 className="font-semibold">
                                                {roundName(
                                                    round,
                                                    totalRounds,
                                                    phase,
                                                )}
                                            </h4>
                                        </div>
                                        <div className="flex flex-1 flex-col justify-around gap-6">
                                            {roundMatches.map((match) => (
                                                <MatchCard
                                                    key={match.id}
                                                    match={match}
                                                    onScore={onScore}
                                                    hasConnector={
                                                        Boolean(
                                                            match.winner_to_match_id,
                                                        ) ||
                                                        Boolean(
                                                            match.loser_to_match_id,
                                                        )
                                                    }
                                                />
                                            ))}
                                        </div>
                                    </section>
                                ))}
                                {showChampion && (
                                    <section className="flex w-72 flex-col">
                                        <div className="mb-4 flex items-center justify-center gap-2">
                                            <Trophy className="size-4 text-amber-500" />
                                            <h4 className="font-semibold">
                                                Champion
                                            </h4>
                                        </div>
                                        <div className="flex flex-1 items-center">
                                            <Card className="w-full border-amber-500/50 bg-amber-500/10">
                                                <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
                                                    <Trophy className="size-10 text-amber-500" />
                                                    {champion.seed && (
                                                        <Badge variant="outline">
                                                            Seed {champion.seed}
                                                        </Badge>
                                                    )}
                                                    <p className="text-lg font-bold">
                                                        {champion.name}
                                                    </p>
                                                    {champion.department && (
                                                        <p className="text-sm text-muted-foreground">
                                                            {
                                                                champion.department
                                                            }
                                                        </p>
                                                    )}
                                                </CardContent>
                                            </Card>
                                        </div>
                                    </section>
                                )}
                            </div>
                        </div>
                    </section>
                );
            })}
        </div>
    );
}
