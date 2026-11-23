import { useCompetitionEditor } from '@/components/competition/competition-live-region';
import { router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarClock,
    Pencil,
    Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';

import {
    destroy,
    update,
} from '@/actions/App/Http/Controllers/Organization/SportMatchController';
import InputError from '@/components/input-error';
import { ScheduleSettingsPanel } from '@/components/tournament/schedule-settings-panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatMatchSideScore } from '@/lib/chess-scoring';
import { toDateTimeLocalValue } from '@/lib/event-datetime';
import { createByeResolver } from '@/lib/tournament-byes';
import type { ByeResolver } from '@/lib/tournament-byes';
import { cn } from '@/lib/utils';
import type { SportMatchResource, SportTeamResource } from '@/types';

function getTeamInitials(name: string): string {
    if (!name || name === 'TBD') return 'TBD';
    return name
        .split(' ')
        .map((w) => w[0])
        .slice(0, 3)
        .join('')
        .toUpperCase();
}

function getTeamColorClass(name: string): string {
    if (!name || name === 'TBD') return 'from-muted to-muted text-muted-foreground';
    
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    
    const gradients = [
        'from-pink-500 to-rose-600 text-white',
        'from-purple-600 to-indigo-700 text-white',
        'from-blue-600 to-cyan-500 text-white',
        'from-emerald-500 to-teal-600 text-white',
        'from-amber-500 to-orange-600 text-white',
        'from-red-500 to-rose-600 text-white',
        'from-fuchsia-600 to-pink-700 text-white',
        'from-sky-500 to-blue-600 text-white'
    ];
    
    const index = Math.abs(hash) % gradients.length;
    return gradients[index];
}

const TeamAvatar = ({ name, logoUrl }: { name: string; logoUrl?: string | null }) => {
    const initials = getTeamInitials(name);
    const gradient = getTeamColorClass(name);

    if (logoUrl) {
        return (
            <div className="size-8 rounded-full overflow-hidden border border-white/10 bg-background shadow-inner shrink-0 p-0.5 flex items-center justify-center">
                <img
                    src={logoUrl}
                    alt={name}
                    className="size-full object-contain rounded-full"
                />
            </div>
        );
    }

    return (
        <div className={cn(
            "size-8 rounded-full flex items-center justify-center text-[10px] font-black select-none shrink-0 bg-gradient-to-br shadow-inner border border-white/10",
            gradient
        )}>
            {initials}
        </div>
    );
};

function formatTimeOnly(value: string | null): string {
    if (!value) return 'TBD';
    return new Date(value).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
    });
}


const PRESET_VENUES = [
    'CSPC Gymnasium',
    'CSPC Auditorium',
    'NCPS Field',
    'CSPC Library',
    'AVR Room',
    'CSPC Oval',
];

interface FixtureScheduleProps {
    eventId: number;
    sportEventId: number;
    participantLabel: string;
    participants: SportTeamResource[];
    matches: SportMatchResource[];
    defaultVenue: string | null | undefined;
    matchDurationMinutes?: number;
    minimumRestMinutes?: number;
    scheduleStartTime?: string | null;
    scheduleEndTime?: string | null;
    scheduleVenues?: string[];
    gamesStartDate?: string | null;
    readOnly?: boolean;
}

function matchName(match: SportMatchResource, resolver: ByeResolver): string {
    return `${resolver.participantLabel(match, 'home')} vs ${resolver.participantLabel(match, 'away')}`;
}

function ByeMatchList({
    matches,
    resolver,
}: {
    matches: SportMatchResource[];
    resolver: ByeResolver;
}) {
    return (
        <section className="space-y-2">
            <div className="rounded-md bg-muted/40 px-4 py-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                BYE · advance automatically
            </div>
            <div className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-card">
                {matches.map((match) => {
                    const advancing = match.home_team ?? match.away_team;

                    return (
                        <div
                            key={match.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                        >
                            <div className="min-w-0">
                                <p className="truncate font-semibold">
                                    {matchName(match, resolver)}
                                </p>
                                <p className="text-xs capitalize text-muted-foreground">
                                    {roundLabel(match)}
                                    {advancing
                                        ? ` · ${advancing.name} advances`
                                        : ' · Advances automatically'}
                                </p>
                            </div>
                            <Badge
                                variant="outline"
                                className="font-bold uppercase tracking-wider"
                            >
                                BYE
                            </Badge>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

function formatWhen(value: string | null): string {
    if (!value) {
        return 'Unscheduled';
    }

    return new Date(value).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

const PHASE_ORDER: Record<string, number> = {
    round_robin: 1,
    main: 1,
    winners_bracket: 2,
    losers_bracket: 3,
    third_place: 4,
    grand_final: 5,
    grand_final_reset: 6,
};

function roundLabel(match: SportMatchResource): string {
    if (match.phase === 'grand_final') {
        return 'Grand Final';
    }
    if (match.phase === 'grand_final_reset') {
        return 'Grand Final (Reset)';
    }
    if (match.phase === 'third_place') {
        return '3rd Place Playoff';
    }

    if (match.phase === 'main' || match.phase === 'round_robin') {
        return `Round ${match.round}`;
    }

    const formattedPhase = match.phase
        .replaceAll('_', ' ')
        .split(' ')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');

    return `${formattedPhase} · Round ${match.round}`;
}

export function FixtureSchedule({
    eventId,
    sportEventId,
    participants,
    matches,
    defaultVenue,
    matchDurationMinutes = 60,
    minimumRestMinutes = 0,
    scheduleStartTime,
    scheduleEndTime,
    scheduleVenues,
    gamesStartDate,
    readOnly = false,
}: FixtureScheduleProps) {
    const route = { event: eventId, sportEvent: sportEventId };
    const [editingMatchId, setEditingMatchId] = useState<number | null>(null);
    const [stageFilter, setStageFilter] = useState<
        'all' | 'initial' | 'playoffs'
    >('all');
    const editForm = useForm({
        scheduled_at: '',
        venue: '',
    });

    const venueOptions = useMemo(() => {
        const set = new Set<string>(PRESET_VENUES);
        if (defaultVenue && defaultVenue.trim()) {
            set.add(defaultVenue.trim());
        }
        matches.forEach((m) => {
            if (m.venue && m.venue.trim()) {
                set.add(m.venue.trim());
            }
        });
        return Array.from(set);
    }, [defaultVenue, matches]);

    const resolver = useMemo(() => createByeResolver(matches), [matches]);

    const { scheduleGroups, byeMatches } = useMemo(() => {
        const byeList: SportMatchResource[] = [];
        const grouped = new Map<string, SportMatchResource[]>();
        const filtered = matches
            .filter((match) => {
                if (stageFilter === 'initial') {
                    return (
                        match.phase === 'main' || match.phase === 'round_robin'
                    );
                }

                if (stageFilter === 'playoffs') {
                    return !['main', 'round_robin'].includes(match.phase);
                }

                return true;
            })
            .sort((a, b) => {
                if (a.scheduled_at && b.scheduled_at) {
                    const diff =
                        new Date(a.scheduled_at).getTime() -
                        new Date(b.scheduled_at).getTime();
                    if (diff !== 0) return diff;
                } else if (a.scheduled_at) {
                    return -1;
                } else if (b.scheduled_at) {
                    return 1;
                }

                // If unscheduled (or identical scheduled time): sort chronologically by round, then phase progression, then id
                if (a.round !== b.round) {
                    return a.round - b.round;
                }

                const phaseDiff =
                    (PHASE_ORDER[a.phase] ?? 99) - (PHASE_ORDER[b.phase] ?? 99);
                if (phaseDiff !== 0) {
                    return phaseDiff;
                }

                return a.id - b.id;
            });

        filtered.forEach((match) => {
            if (resolver.isBye(match)) {
                byeList.push(match);

                return;
            }

            const label = match.scheduled_at
                ? new Date(match.scheduled_at).toLocaleDateString('en-US', {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                  })
                : 'Unscheduled';
            grouped.set(label, [...(grouped.get(label) ?? []), match]);
        });

        return {
            scheduleGroups: Array.from(grouped.entries()),
            byeMatches: byeList,
        };
    }, [matches, stageFilter, resolver]);

    const schedulableMatches = useMemo(
        () => matches.filter((match) => !resolver.isBye(match)),
        [matches, resolver],
    );

    const warnings = useMemo(() => {
        const result = new Map<number, string[]>();
        const participantStudentIds = new Map(
            participants.map((participant) => [
                participant.id,
                participant.member_ids ?? [],
            ]),
        );

        matches.forEach((match, index) => {
            if (!match.scheduled_at || match.status === 'cancelled') {
                return;
            }

            const start = new Date(match.scheduled_at).getTime();
            const end = start + matchDurationMinutes * 60_000;
            const teamIds = [match.home_team_id, match.away_team_id].filter(
                (id): id is number => id !== null,
            );
            const studentIds = teamIds.flatMap(
                (teamId) => participantStudentIds.get(teamId) ?? [],
            );

            matches.slice(index + 1).forEach((other) => {
                if (!other.scheduled_at || other.status === 'cancelled') {
                    return;
                }

                const otherStart = new Date(other.scheduled_at).getTime();
                const otherEnd = otherStart + matchDurationMinutes * 60_000;
                const overlaps = start < otherEnd && end > otherStart;
                const otherTeamIds = [
                    other.home_team_id,
                    other.away_team_id,
                ].filter((id): id is number => id !== null);
                const otherStudentIds = otherTeamIds.flatMap(
                    (teamId) => participantStudentIds.get(teamId) ?? [],
                );
                const sharesParticipant =
                    teamIds.some((id) => otherTeamIds.includes(id)) ||
                    studentIds.some((id) => otherStudentIds.includes(id));
                const gapMinutes =
                    start >= otherEnd
                        ? (start - otherEnd) / 60_000
                        : otherStart >= end
                          ? (otherStart - end) / 60_000
                          : 0;
                const messages: string[] = [];

                if (
                    overlaps &&
                    match.venue &&
                    other.venue &&
                    match.venue.toLowerCase() === other.venue.toLowerCase()
                ) {
                    messages.push('Venue conflict');
                }

                if (sharesParticipant && overlaps) {
                    messages.push('Participant conflict');
                } else if (
                    sharesParticipant &&
                    gapMinutes < minimumRestMinutes
                ) {
                    messages.push(
                        `Less than ${minimumRestMinutes} minutes rest`,
                    );
                }

                messages.forEach((message) => {
                    result.set(match.id, [
                        ...(result.get(match.id) ?? []),
                        message,
                    ]);
                    result.set(other.id, [
                        ...(result.get(other.id) ?? []),
                        message,
                    ]);
                });
            });
        });

        result.forEach((messages, id) =>
            result.set(id, [...new Set(messages)]),
        );

        return result;
    }, [matches, participants, matchDurationMinutes, minimumRestMinutes]);

    const beginEdit = (match: SportMatchResource) => {
        setEditingMatchId(match.id);
        editForm.setData({
            scheduled_at: toDateTimeLocalValue(match.scheduled_at),
            venue: match.venue ?? defaultVenue ?? '',
        });
        editForm.clearErrors();
    };

    const saveEdit = (event: FormEvent) => {
        event.preventDefault();

        if (!editingMatchId) {
            return;
        }

        editForm.transform((data) => ({
            scheduled_at: data.scheduled_at || null,
            venue: data.venue || null,
        }));
        editForm.patch(update.url({ ...route, match: editingMatchId }), {
            preserveScroll: true,
            onSuccess: () => setEditingMatchId(null),
        });
    };

    useCompetitionEditor(editingMatchId !== null || editForm.processing);

    const [confirmDeleteMatch, setConfirmDeleteMatch] = useState<SportMatchResource | null>(null);

    const handleConfirmDeleteMatch = () => {
        if (!confirmDeleteMatch) return;
        const match = confirmDeleteMatch;
        setConfirmDeleteMatch(null);
        router.delete(destroy.url({ ...route, match: match.id }), {
            preserveScroll: true,
        });
    };

    const remove = (match: SportMatchResource) => {
        setConfirmDeleteMatch(match);
    };

    return (
        <div className="space-y-6">
            {!readOnly && (
                <ScheduleSettingsPanel
                    eventId={eventId}
                    sportEventId={sportEventId}
                    startTime={scheduleStartTime}
                    endTime={scheduleEndTime}
                    matchDurationMinutes={matchDurationMinutes}
                    minimumRestMinutes={minimumRestMinutes}
                    venues={scheduleVenues}
                    gamesStartDate={gamesStartDate}
                    defaultVenue={defaultVenue}
                    matchCount={schedulableMatches.length}
                    unscheduledCount={
                        schedulableMatches.filter(
                            (match) =>
                                match.status === 'scheduled' && !match.scheduled_at,
                        ).length
                    }
                />
            )}

            <div className="flex flex-wrap items-center gap-2">
                {(
                    [
                        ['all', 'All matches'],
                        ['initial', 'Initial stage'],
                        ['playoffs', 'Playoffs'],
                    ] as const
                ).map(([value, label]) => (
                    <Button
                        key={value}
                        type="button"
                        variant={stageFilter === value ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setStageFilter(value)}
                    >
                        {label}
                    </Button>
                ))}
                <span className="text-xs text-muted-foreground">
                    {matchDurationMinutes} min matches · {minimumRestMinutes}{' '}
                    min rest
                </span>
            </div>

            {scheduleGroups.length === 0 && byeMatches.length === 0 ? (
                <Card>
                    <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                        <CalendarClock className="size-10 text-muted-foreground/40" />
                        <div>
                            <p className="font-semibold">No fixtures yet</p>
                            <p className="text-sm text-muted-foreground">
                                Generate matchups first, then assign each
                                matchup a date, time, and venue here.
                            </p>
                        </div>
                    </CardContent>
                </Card>
            ) : readOnly ? (
                <div className="space-y-6">
                    {scheduleGroups.map(([date, dateMatches]) => (
                        <div key={date} className="space-y-2">
                            <div className="bg-muted/40 text-muted-foreground px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-md">
                                {date}
                            </div>
                            <div className="border border-border rounded-xl bg-card overflow-hidden divide-y divide-border/60">
                                {dateMatches.map((match) => {
                                    const isHomeWinner = match.status === 'completed' && match.winner_team_id === match.home_team_id;
                                    const isAwayWinner = match.status === 'completed' && match.winner_team_id === match.away_team_id;
                                    const isLive = match.status === 'in_progress';
                                    const isCompleted = match.status === 'completed';

                                    const homeName = resolver.participantLabel(match, 'home');
                                    const awayName = resolver.participantLabel(match, 'away');

                                    return (
                                        <div key={match.id} className="flex items-center justify-between text-sm py-4 px-4 hover:bg-muted/10 transition-colors">
                                            {/* Home Team (Left) */}
                                            <div className={cn(
                                                "flex-1 min-w-0 flex items-center justify-end gap-3 px-3 py-2 rounded-lg transition-all",
                                                isHomeWinner && "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold"
                                            )}>
                                                <span className="truncate text-right">{homeName}</span>
                                                <TeamAvatar name={homeName} logoUrl={match.home_team?.logo_url} />
                                            </div>

                                            {/* Match Info & Score (Center) */}
                                            <div className="w-36 shrink-0 flex flex-col items-center justify-center gap-1">
                                                {isCompleted || isLive ? (
                                                    <div className="flex items-center gap-2 font-mono text-lg font-black tracking-wider">
                                                        <span className={isHomeWinner ? "text-emerald-400" : ""}>{formatMatchSideScore(match, 'home', 0)}</span>
                                                        <span className={cn(
                                                            "size-5 rounded-full flex items-center justify-center border text-[10px] font-sans font-normal",
                                                            isLive ? "bg-red-500/10 border-red-500/20 text-red-500 animate-pulse font-bold" : "bg-muted border-border text-muted-foreground/60"
                                                        )}>
                                                            {isLive ? "•" : "i"}
                                                        </span>
                                                        <span className={isAwayWinner ? "text-emerald-400" : ""}>{formatMatchSideScore(match, 'away', 0)}</span>
                                                    </div>
                                                ) : (
                                                    <div className="text-xs font-semibold text-muted-foreground bg-muted/60 px-2.5 py-1 rounded-full">
                                                        {formatTimeOnly(match.scheduled_at)}
                                                    </div>
                                                )}
                                                
                                                {/* Mini status indicator */}
                                                {isLive && (
                                                    <span className="text-[10px] font-bold text-red-500 animate-pulse uppercase tracking-wider">Live</span>
                                                )}
                                                {match.venue && (
                                                    <span className="text-[10px] text-muted-foreground/80 truncate max-w-full">
                                                        {match.venue}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Away Team (Right) */}
                                            <div className={cn(
                                                "flex-1 min-w-0 flex items-center justify-start gap-3 px-3 py-2 rounded-lg transition-all",
                                                isAwayWinner && "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold"
                                            )}>
                                                <TeamAvatar name={awayName} logoUrl={match.away_team?.logo_url} />
                                                <span className="truncate text-left">{awayName}</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                scheduleGroups.map(([date, dateMatches]) => (
                    <section key={date} className="space-y-3">
                        <h3 className="text-sm font-semibold tracking-wide uppercase">
                            {date}
                        </h3>
                        <div className="grid gap-3 lg:grid-cols-2">
                            {dateMatches.map((match) => (
                                <Card key={match.id}>
                                    <CardContent className="space-y-4 pt-6">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0 flex-1">
                                                <p className="font-semibold line-clamp-2" title={matchName(match, resolver)}>
                                                    {matchName(match, resolver)}
                                                </p>
                                                <p className="text-sm text-muted-foreground">
                                                    {formatWhen(
                                                        match.scheduled_at,
                                                    )}
                                                    {' · '}
                                                    {match.venue ?? 'Venue TBA'}
                                                </p>
                                                <p className="mt-1 text-xs font-medium text-muted-foreground capitalize">
                                                    {roundLabel(match)}
                                                </p>
                                            </div>
                                            <Badge
                                                variant="outline"
                                                className="capitalize"
                                            >
                                                {match.scheduled_at
                                                    ? match.status.replace(
                                                          '_',
                                                          ' ',
                                                      )
                                                    : 'unscheduled'}
                                            </Badge>
                                        </div>

                                        {(warnings.get(match.id)?.length ?? 0) >
                                            0 && (
                                            <div className="flex flex-wrap gap-2">
                                                {warnings
                                                    .get(match.id)!
                                                    .map((warning) => (
                                                        <Badge
                                                            key={warning}
                                                            variant="outline"
                                                            className="gap-1 border-amber-500 text-amber-700 dark:text-amber-300"
                                                        >
                                                            <AlertTriangle className="size-3" />
                                                            {warning}
                                                        </Badge>
                                                    ))}
                                            </div>
                                        )}

                                        {editingMatchId === match.id ? (
                                            <form
                                                onSubmit={saveEdit}
                                                className="grid gap-3"
                                            >
                                                <DateTimePicker
                                                    value={
                                                        editForm.data
                                                            .scheduled_at
                                                    }
                                                    onChange={(value) =>
                                                        editForm.setData(
                                                            'scheduled_at',
                                                            value,
                                                        )
                                                    }
                                                    placeholder="Select schedule"
                                                />
                                                <InputError message={editForm.errors.scheduled_at} />
                                                <Input
                                                    list={`venue-suggestions-${match.id}`}
                                                    value={editForm.data.venue}
                                                    onChange={(event) =>
                                                        editForm.setData(
                                                            'venue',
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="Venue (select option or type custom)"
                                                />
                                                <datalist id={`venue-suggestions-${match.id}`}>
                                                    {venueOptions.map((option) => (
                                                        <option key={option} value={option} />
                                                    ))}
                                                </datalist>
                                                <InputError message={editForm.errors.venue} />
                                                <div className="flex gap-2">
                                                    <Button
                                                        type="submit"
                                                        size="sm"
                                                        disabled={
                                                            editForm.processing
                                                        }
                                                    >
                                                        Save schedule
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setEditingMatchId(
                                                                null,
                                                            )
                                                        }
                                                    >
                                                        Cancel
                                                    </Button>
                                                </div>
                                            </form>
                                        ) : !readOnly ? (
                                            <div className="flex gap-2">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        beginEdit(match)
                                                    }
                                                >
                                                    <Pencil className="size-4" />{' '}
                                                    Edit schedule
                                                </Button>
                                                {(match.phase === 'main' ||
                                                    match.phase ===
                                                        'round_robin') && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() =>
                                                            remove(match)
                                                        }
                                                    >
                                                        <Trash2 className="size-4 text-destructive" />
                                                    </Button>
                                                )}
                                            </div>
                                        ) : null}
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </section>
                ))
            )}

            {byeMatches.length > 0 && (
                <ByeMatchList matches={byeMatches} resolver={resolver} />
            )}

            {/* Modal: Confirm Delete Match */}
            <Dialog open={Boolean(confirmDeleteMatch)} onOpenChange={(open) => !open && setConfirmDeleteMatch(null)}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive mb-2">
                            <AlertTriangle className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">Delete Matchup?</DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            Are you sure you want to delete{' '}
                            <span className="font-semibold text-foreground">
                                {confirmDeleteMatch ? matchName(confirmDeleteMatch, resolver) : ''}
                            </span>? This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="sm:justify-center gap-2 mt-4">
                        <Button variant="outline" onClick={() => setConfirmDeleteMatch(null)} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDeleteMatch} className="rounded-xl">
                            Delete Match
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
