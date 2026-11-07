import { ChevronDown, User, UserCheck, Users } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { SportTeamResource } from '@/types';

function lineupLabel(role?: string | null): string | null {
    if (role === 'singles_a') return 'Singles A';
    if (role === 'singles_b') return 'Singles B';
    if (role === 'doubles') return 'Doubles';
    if (role === 'board_1') return 'Board 1';
    if (role === 'board_2') return 'Board 2';
    if (role === 'board_3') return 'Board 3';
    if (role === 'board_4') return 'Board 4';
    return null;
}

interface TeamRosterCardProps {
    team: SportTeamResource;
    actions?: ReactNode;
    highlighted?: boolean;
    defaultOpen?: boolean;
}

export function TeamRosterCard({
    team,
    actions,
    highlighted = false,
    defaultOpen = true,
}: TeamRosterCardProps) {
    const [open, setOpen] = useState(defaultOpen);
    const players = team.players ?? [];

    const tbdCount = players.filter(
        (p) => p.is_tbd || p.name.toUpperCase() === 'TBD',
    ).length;
    const confirmedCount = players.length - tbdCount;
    const playerSummary =
        tbdCount > 0
            ? confirmedCount > 0
                ? `${confirmedCount} confirmed · ${tbdCount} TBD`
                : `Roster TBD (${tbdCount} ${tbdCount === 1 ? 'slot' : 'slots'})`
            : `${players.length} ${players.length === 1 ? 'player' : 'players'}`;

    const divisionMatch = team.name.match(/\s*\(([^)]+)\)$/);
    const displayName = divisionMatch ? team.name.replace(divisionMatch[0], '') : team.name;
    const divisionTag = divisionMatch ? divisionMatch[1] : null;

    return (
        <Card
            className={cn(
                'overflow-hidden border-border/80 py-0 shadow-sm transition-all',
                highlighted && 'border-primary/50 ring-1 ring-primary/20',
            )}
        >
            <CardHeader className="flex-row items-start gap-3 border-b border-border/70 bg-muted/25 px-4 py-3">
                <Avatar className="size-11 shrink-0 rounded-xl border border-border bg-background">
                    <AvatarImage
                        src={team.logo_url ?? undefined}
                        alt={team.name}
                        className="object-contain p-1"
                    />
                    <AvatarFallback className="rounded-xl bg-primary/10 text-sm font-black text-primary">
                        {displayName.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                </Avatar>

                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="break-words text-base leading-snug font-bold [overflow-wrap:anywhere]">
                            {displayName}
                        </h4>
                        {divisionTag && (
                            <Badge
                                variant="outline"
                                className="border-primary/40 bg-primary/10 text-[10px] font-bold text-primary px-1.5 py-0"
                            >
                                {divisionTag}
                            </Badge>
                        )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {highlighted && <Badge>My Team</Badge>}
                        {team.competition_team_id && (
                            <Badge
                                variant="outline"
                                className="border-primary/30 bg-primary/5 text-[10px] font-semibold text-primary"
                            >
                                Declared
                            </Badge>
                        )}
                        {team.qualification_status === 'disqualified' && (
                            <Badge variant="destructive">Withdrawn</Badge>
                        )}
                        <p className="text-xs text-muted-foreground">
                            {[team.department, playerSummary]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                    </div>
                </div>

                {actions}
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setOpen((value) => !value)}
                    aria-label={open ? 'Collapse roster' : 'Expand roster'}
                    className="shrink-0"
                >
                    <ChevronDown
                        className={cn(
                            'size-4 transition-transform',
                            open && 'rotate-180',
                        )}
                    />
                </Button>
            </CardHeader>

            {open && (
                <CardContent className="p-0">
                    {players.length > 0 ? (
                        <div className="divide-y divide-border/60">
                            {players.map((player, index) => {
                                const isTbd =
                                    player.is_tbd ||
                                    player.name.toUpperCase() === 'TBD';

                                return (
                                    <div
                                        key={`${player.id ?? 'custom'}-${index}-${player.name}`}
                                        className={cn(
                                            'flex items-center gap-3 px-4 py-2.5 transition-colors',
                                            isTbd
                                                ? 'bg-muted/5 opacity-80'
                                                : 'hover:bg-muted/15',
                                        )}
                                    >
                                        <Avatar
                                            className={cn(
                                                'size-7 shrink-0 border',
                                                isTbd
                                                    ? 'border-dashed border-border/80 bg-muted/30'
                                                    : 'border-border',
                                            )}
                                        >
                                            {isTbd ? (
                                                <AvatarFallback className="bg-transparent text-xs font-black text-muted-foreground">
                                                    ?
                                                </AvatarFallback>
                                            ) : (
                                                <>
                                                    <AvatarImage
                                                        src={
                                                            player.avatar ??
                                                            undefined
                                                        }
                                                        alt={player.name}
                                                        referrerPolicy="no-referrer"
                                                    />
                                                    <AvatarFallback className="text-[10px] font-bold">
                                                        {player.name
                                                            .slice(0, 1)
                                                            .toUpperCase()}
                                                    </AvatarFallback>
                                                </>
                                            )}
                                        </Avatar>

                                        <span
                                            className={cn(
                                                'min-w-0 flex-1 truncate text-sm',
                                                isTbd
                                                    ? 'font-mono text-xs font-semibold tracking-wider text-muted-foreground uppercase'
                                                    : 'font-medium text-foreground',
                                            )}
                                        >
                                            {isTbd ? 'TBD' : player.name}
                                        </span>

                                        {lineupLabel(player.lineup_role) && (
                                            <Badge
                                                variant="outline"
                                                className="border-primary/40 bg-primary/10 text-[10px] font-bold text-primary"
                                            >
                                                {lineupLabel(player.lineup_role)}
                                            </Badge>
                                        )}

                                        {isTbd ? (
                                            <Badge
                                                variant="outline"
                                                className="border-dashed border-border text-[10px] text-muted-foreground/80"
                                            >
                                                Pending
                                            </Badge>
                                        ) : (
                                            <Badge
                                                variant="secondary"
                                                className="gap-1 text-[10px]"
                                            >
                                                {player.is_account ? (
                                                    <UserCheck className="size-3" />
                                                ) : (
                                                    <User className="size-3" />
                                                )}
                                                {player.is_account
                                                    ? 'Student'
                                                    : 'Named'}
                                            </Badge>
                                        )}

                                        <span className="w-5 shrink-0 text-right font-mono text-xs font-bold text-muted-foreground/70">
                                            {index + 1}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-muted-foreground">
                            <Users className="size-4" />
                            No players added
                        </div>
                    )}
                </CardContent>
            )}
        </Card>
    );
}
