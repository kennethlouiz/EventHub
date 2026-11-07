import { Calendar, CheckCircle2, MapPin, Radio, Trophy } from 'lucide-react';

import LastActorNote from '@/components/last-actor-note';
import { Badge } from '@/components/ui/badge';
import {
    Card,
    CardContent,
    CardFooter,
    CardHeader,
} from '@/components/ui/card';
import {
    extractChessBoardSummary,
    formatMatchSideScore,
} from '@/lib/chess-scoring';
import { createByeResolver } from '@/lib/tournament-byes';
import { cn } from '@/lib/utils';
import type { SportMatchResource } from '@/types';

export interface TournamentDisplayMatch extends SportMatchResource {
    tournament_id?: number;
    sport_type?: string | null;
    event_id?: number | null;
    event_title?: string | null;
    organization_name?: string | null;
    display_venue?: string | null;
}

function getTeamInitials(name: string): string {
    if (!name || name === 'TBD' || name === 'BYE') return name || 'TBD';
    const words = name.trim().split(/\s+/);
    if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
    return words
        .map((w) => w[0])
        .slice(0, 3)
        .join('')
        .toUpperCase();
}

function getTeamGradient(name: string): string {
    if (!name || name === 'TBD' || name === 'BYE') return 'from-slate-700 via-slate-800 to-slate-900 text-slate-300 border-slate-600/40';

    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }

    const gradients = [
        'from-pink-500 via-rose-600 to-purple-600 text-white border-rose-400/30 shadow-rose-500/20',
        'from-violet-600 via-indigo-600 to-blue-600 text-white border-indigo-400/30 shadow-indigo-500/20',
        'from-blue-600 via-cyan-600 to-teal-500 text-white border-cyan-400/30 shadow-cyan-500/20',
        'from-emerald-500 via-teal-600 to-cyan-600 text-white border-emerald-400/30 shadow-emerald-500/20',
        'from-amber-500 via-orange-600 to-red-600 text-white border-amber-400/30 shadow-amber-500/20',
        'from-fuchsia-600 via-purple-600 to-pink-600 text-white border-fuchsia-400/30 shadow-fuchsia-500/20',
        'from-sky-500 via-blue-600 to-indigo-600 text-white border-sky-400/30 shadow-sky-500/20',
        'from-red-600 via-rose-600 to-orange-500 text-white border-red-400/30 shadow-red-500/20',
    ];

    return gradients[Math.abs(hash) % gradients.length];
}

const TeamAvatar = ({
    name,
    logoUrl,
    size = 'md',
}: {
    name: string;
    logoUrl?: string | null;
    size?: 'sm' | 'md';
}) => {
    const initials = getTeamInitials(name);
    const gradient = getTeamGradient(name);
    const dimension = size === 'sm' ? 'size-10 text-xs' : 'size-13 text-sm';

    if (logoUrl) {
        return (
            <div
                className={cn(
                    'relative flex items-center justify-center rounded-2xl overflow-hidden border border-border/60 bg-background/80 shadow-md transition-transform duration-300 group-hover:scale-105 shrink-0 p-1',
                    dimension,
                )}
            >
                <img
                    src={logoUrl}
                    alt={name}
                    className="size-full object-contain rounded-xl"
                />
            </div>
        );
    }

    return (
        <div
            className={cn(
                'relative flex items-center justify-center rounded-2xl font-black tracking-wider shadow-lg transition-transform duration-300 group-hover:scale-105 bg-gradient-to-br border select-none shrink-0',
                dimension,
                gradient,
            )}
        >
            <span className="drop-shadow-sm">{initials}</span>
        </div>
    );
};

function formatDateTime(value: string | null): string {
    if (!value) {
        return 'TBA';
    }

    return new Date(value).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function statusBadge(match: TournamentDisplayMatch, isBye: boolean) {
    if (isBye) {
        return (
            <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider">
                BYE
            </Badge>
        );
    }

    if (match.status === 'in_progress') {
        return (
            <Badge
                variant="destructive"
                className="gap-1.5 px-2.5 py-0.5 font-bold uppercase tracking-wider text-[11px] shadow-sm shadow-red-500/30 animate-pulse"
            >
                <Radio className="size-3 animate-spin" /> LIVE
            </Badge>
        );
    }

    if (match.status === 'unscored') {
        return (
            <Badge variant="outline" className="gap-1 border-amber-500/40 bg-amber-500/10 text-[10px] font-semibold text-amber-500">
                Not scored
            </Badge>
        );
    }

    if (match.status === 'completed') {
        return (
            <div className="flex items-center gap-1.5">
                <Badge className="gap-1 bg-emerald-600/90 text-white hover:bg-emerald-600 text-[10px] font-semibold">
                    <CheckCircle2 className="size-3" /> Final
                </Badge>
                {match.result_type === 'forfeit' && (
                    <Badge variant="outline" className="text-[10px] border-amber-500/50 text-amber-400">
                        Forfeit
                    </Badge>
                )}
            </div>
        );
    }

    return (
        <Badge variant="outline" className="gap-1 border-primary/20 bg-primary/5 text-primary text-[10px] font-medium">
            <Calendar className="size-3" /> Scheduled
        </Badge>
    );
}

const RUBBER_LABELS: Record<string, string> = {
    singles_a: 'Singles A',
    doubles: 'Doubles',
    singles_b: 'Singles B',
};

function RubberLines({ match }: { match: TournamentDisplayMatch }) {
    const rubbers = match.score_details?.rubbers;
    if (!Array.isArray(rubbers) || rubbers.length === 0) {
        return null;
    }

    return (
        <div className="mt-4 grid gap-1 border-t border-border/50 pt-3">
            {rubbers.map((rubber: { role?: string; status?: string; games?: Array<{ home?: number; away?: number; is_completed?: boolean }> }, index: number) => {
                const label = RUBBER_LABELS[rubber.role ?? ''] ?? `Rubber ${index + 1}`;
                const games = (rubber.games ?? []).filter((game) => game.is_completed);
                const score = games.length
                    ? games.map((game) => `${game.home ?? 0}-${game.away ?? 0}`).join(', ')
                    : null;

                return (
                    <div key={`${rubber.role ?? index}`} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-medium text-muted-foreground">{label}</span>
                        <span className="font-mono text-foreground">
                            {rubber.status === 'not_played' ? 'Game did not proceed' : (score ?? '—')}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

function ChessBoardLines({ match }: { match: TournamentDisplayMatch }) {
    const summary = extractChessBoardSummary(
        match.score_details as Record<string, unknown> | null,
    );
    if (!summary || summary.boards.length === 0) {
        return null;
    }

    return (
        <div className="mt-4 grid gap-1 border-t border-border/50 pt-3">
            {summary.boards.map((board) => {
                const scoreText =
                    board.result === 'pending'
                        ? 'Pending'
                        : board.result === '0.5-0.5'
                          ? '½–½'
                          : board.result.replace('-', '–');
                const playersText =
                    board.home_player || board.away_player
                        ? `${board.home_player || 'TBD'} vs ${board.away_player || 'TBD'}`
                        : null;

                return (
                    <div
                        key={board.board}
                        className="flex items-center justify-between gap-2 text-[11px]"
                    >
                        <span className="truncate font-medium text-muted-foreground">
                            Board {board.board}
                            {playersText ? ` · ${playersText}` : ''}
                        </span>
                        <span
                            className={cn(
                                'shrink-0 font-mono',
                                board.result === 'pending'
                                    ? 'text-muted-foreground'
                                    : 'text-foreground font-semibold',
                            )}
                        >
                            {scoreText}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

function participantScore(
    match: TournamentDisplayMatch,
    side: 'home' | 'away',
) {
    return formatMatchSideScore(match, side, '—');
}

export function TournamentMatchCard({
    match,
    onClick,
}: {
    match: TournamentDisplayMatch;
    onClick?: () => void;
}) {
    const resolver = createByeResolver([match]);
    const isBye = resolver.isBye(match);
    const home = resolver.participantLabel(match, 'home');
    const away = resolver.participantLabel(match, 'away');
    const isLive = match.status === 'in_progress';
    const isCompleted = match.status === 'completed';

    const homeIsWinner = isCompleted && match.winner_team_id === match.home_team_id;
    const awayIsWinner = isCompleted && match.winner_team_id === match.away_team_id;

    return (
        <Card
            onClick={onClick}
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
            onKeyDown={
                onClick
                    ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onClick();
                          }
                      }
                    : undefined
            }
            className={cn(
                'group relative overflow-hidden transition-all duration-300 border-border bg-card/80 backdrop-blur-sm shadow-md hover:shadow-xl hover:-translate-y-1',
                isLive && 'border-red-500/50 bg-red-500/5 shadow-red-500/10 ring-1 ring-red-500/30',
                onClick && 'cursor-pointer hover:border-primary/60 active:scale-[0.99] select-none',
            )}
        >
            {/* Ambient background accent glow */}
            <div className="pointer-events-none absolute -right-12 -top-12 size-36 rounded-full bg-primary/5 blur-3xl transition-opacity group-hover:opacity-100" />
            <div className="pointer-events-none absolute -left-12 -bottom-12 size-36 rounded-full bg-secondary/5 blur-3xl transition-opacity group-hover:opacity-100" />

            <CardHeader className="border-b border-border/60 bg-muted/20 px-4 py-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                    <span className="truncate text-muted-foreground">
                        {[match.event_title, match.sport_type]
                            .filter(Boolean)
                            .join(' · ') || 'Match'}
                    </span>
                    {statusBadge(match, isBye)}
                </div>
            </CardHeader>

            <CardContent className="p-5">
                <div className="grid grid-cols-7 items-center gap-2">
                    {/* Home Team */}
                    <div className="col-span-3 flex flex-col items-center gap-2 text-center min-w-0">
                        <TeamAvatar name={home} logoUrl={match.home_team?.logo_url} />
                        <span
                            className={cn(
                                'line-clamp-2 text-xs font-bold leading-tight transition-colors',
                                homeIsWinner ? 'text-primary font-black' : 'text-foreground',
                            )}
                        >
                            {home}
                            {homeIsWinner && (
                                <Trophy className="inline-block ml-1 size-3 text-amber-400" />
                            )}
                        </span>
                        {match.home_team?.competition_team &&
                            match.home_team.name !== match.home_team.competition_team.name && (
                                <span className="text-[10px] text-muted-foreground font-medium -mt-1 block truncate max-w-full">
                                    ({match.home_team.competition_team.code || match.home_team.competition_team.name})
                                </span>
                            )}
                    </div>

                    {/* VS / Score Center Display */}
                    <div className="col-span-1 flex flex-col items-center justify-center">
                        {isLive || isCompleted ? (
                            <div className="flex items-center gap-1.5 font-black text-2xl tracking-tighter">
                                <span className={cn(homeIsWinner ? 'text-primary' : '')}>
                                    {participantScore(match, 'home')}
                                </span>
                                <span className="text-sm text-muted-foreground/40 font-normal">:</span>
                                <span className={cn(awayIsWinner ? 'text-primary' : '')}>
                                    {participantScore(match, 'away')}
                                </span>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-1">
                                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-primary border border-primary/20">
                                    VS
                                </span>
                            </div>
                        )}

                        <Badge
                            variant="outline"
                            className="mt-2 border-border/80 bg-background/80 px-2 py-0.5 text-[10px] font-medium text-muted-foreground whitespace-nowrap"
                        >
                            {isLive
                                ? 'In Progress'
                                : isBye
                                  ? 'Advances automatically'
                                  : match.status === 'unscored'
                                    ? 'Not played'
                                    : formatDateTime(match.scheduled_at)}
                        </Badge>
                        {match.score_display && match.result_type !== 'forfeit' && (
                            <span className="mt-1 text-[10px] font-mono text-muted-foreground/80 whitespace-nowrap text-center max-w-[130px] truncate" title={match.score_display}>
                                {match.score_display}
                            </span>
                        )}
                    </div>

                    {/* Away Team */}
                    <div className="col-span-3 flex flex-col items-center gap-2 text-center min-w-0">
                        <TeamAvatar name={away} logoUrl={match.away_team?.logo_url} />
                        <span
                            className={cn(
                                'line-clamp-2 text-xs font-bold leading-tight transition-colors',
                                awayIsWinner ? 'text-primary font-black' : 'text-foreground',
                            )}
                        >
                            {away}
                            {awayIsWinner && (
                                <Trophy className="inline-block ml-1 size-3 text-amber-400" />
                            )}
                        </span>
                        {match.away_team?.competition_team &&
                            match.away_team.name !== match.away_team.competition_team.name && (
                                <span className="text-[10px] text-muted-foreground font-medium -mt-1 block truncate max-w-full">
                                    ({match.away_team.competition_team.code || match.away_team.competition_team.name})
                                </span>
                            )}
                    </div>
                </div>
                <RubberLines match={match} />
                <ChessBoardLines match={match} />
            </CardContent>

            <CardFooter className="flex items-center justify-between gap-2 border-t border-border/50 bg-muted/10 px-4 py-2 text-[11px] font-medium text-muted-foreground">
                <span className="flex items-center gap-1.5 truncate">
                    <MapPin className="size-3.5 text-primary/70 shrink-0" />
                    <span className="truncate">{isBye ? 'No game' : (match.display_venue ?? match.venue ?? 'Venue TBA')}</span>
                </span>
                <span className="capitalize shrink-0 rounded bg-muted px-2 py-0.5 text-[10px]">
                    {match.phase === 'main' || match.phase === 'round_robin'
                        ? `Round ${match.round}`
                        : `${match.phase.replaceAll('_', ' ')} · R${match.round}`}
                </span>
                <LastActorNote
                    actor={match.last_actor}
                    className="w-full text-[11px] text-muted-foreground"
                />
            </CardFooter>
        </Card>
    );
}

