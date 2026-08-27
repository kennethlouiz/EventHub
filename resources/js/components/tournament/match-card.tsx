import { MapPin } from 'lucide-react';

import LastActorNote from '@/components/last-actor-note';
import { Badge } from '@/components/ui/badge';
import {
    Card,
    CardContent,
    CardFooter,
    CardHeader,
} from '@/components/ui/card';
import type { SportMatchResource } from '@/types';

export interface TournamentDisplayMatch extends SportMatchResource {
    tournament_id?: number;
    sport_type?: string | null;
    event_title?: string | null;
    organization_name?: string | null;
    display_venue?: string | null;
}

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

function statusBadge(match: TournamentDisplayMatch) {
    if (match.status === 'in_progress') {
        return (
            <Badge
                variant="destructive"
                className="h-5 animate-pulse px-2 py-0"
            >
                LIVE
            </Badge>
        );
    }

    if (match.status === 'completed') {
        return (
            <div className="flex gap-1">
                <Badge variant="secondary">Final</Badge>
                {match.result_type === 'forfeit' && (
                    <Badge variant="outline">Forfeit</Badge>
                )}
            </div>
        );
    }

    return <Badge variant="outline">Scheduled</Badge>;
}

function participantScore(
    match: TournamentDisplayMatch,
    side: 'home' | 'away',
) {
    const participantId =
        side === 'home' ? match.home_team_id : match.away_team_id;

    if (match.result_type === 'forfeit' || match.result_type === 'bye') {
        return match.winner_team_id === participantId ? 'W' : '—';
    }

    return side === 'home'
        ? (match.home_score ?? '—')
        : (match.away_score ?? '—');
}

export function TournamentMatchCard({
    match,
}: {
    match: TournamentDisplayMatch;
}) {
    const home = match.home_team?.name ?? 'TBD';
    const away = match.away_team?.name ?? 'TBD';

    return (
        <Card className="overflow-hidden border-border bg-card text-card-foreground shadow-md transition-shadow hover:shadow-lg">
            <CardHeader className="border-b border-border bg-muted/30 px-4 py-3">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-muted-foreground">
                    <span className="truncate">
                        {[match.event_title, match.sport_type]
                            .filter(Boolean)
                            .join(' · ') || 'Match'}
                    </span>
                    {statusBadge(match)}
                </div>
            </CardHeader>
            <CardContent className="p-6">
                <div className="flex items-center justify-between gap-4">
                    <div className="flex flex-1 flex-col items-center gap-2">
                        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">
                            {home.charAt(0).toUpperCase() || '?'}
                        </div>
                        <span className="line-clamp-1 text-center text-sm font-bold">
                            {home}
                        </span>
                    </div>
                    <div className="flex flex-col items-center">
                        <div className="flex items-center gap-3 text-3xl font-black tracking-tighter">
                            <span>{participantScore(match, 'home')}</span>
                            <span className="text-xl text-muted-foreground/30">
                                -
                            </span>
                            <span>{participantScore(match, 'away')}</span>
                        </div>
                        <Badge
                            variant="outline"
                            className="mt-2 border-primary/20 bg-primary/5 font-mono text-[10px]"
                        >
                            {match.status === 'in_progress'
                                ? 'In progress'
                                : formatDateTime(match.scheduled_at)}
                        </Badge>
                    </div>
                    <div className="flex flex-1 flex-col items-center gap-2">
                        <div className="flex size-12 items-center justify-center rounded-full bg-secondary/20 font-bold text-secondary-foreground">
                            {away.charAt(0).toUpperCase() || '?'}
                        </div>
                        <span className="line-clamp-1 text-center text-sm font-bold">
                            {away}
                        </span>
                    </div>
                </div>
            </CardContent>
            <CardFooter className="flex flex-wrap justify-between gap-2 border-t bg-muted/10 px-4 py-2 text-[11px] font-medium text-muted-foreground">
                <span className="flex items-center gap-1">
                    <MapPin className="size-3" />
                    {match.display_venue ?? match.venue ?? 'Venue TBA'}
                </span>
                <span className="capitalize">
                    {match.phase === 'main'
                        ? `Round ${match.round}`
                        : `${match.phase.replaceAll('_', ' ')} · Round ${match.round}`}
                </span>
                <LastActorNote
                    actor={match.last_actor}
                    className="w-full text-[11px] text-muted-foreground"
                />
            </CardFooter>
        </Card>
    );
}
