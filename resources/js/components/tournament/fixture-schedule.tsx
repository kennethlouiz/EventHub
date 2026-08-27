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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { Input } from '@/components/ui/input';
import { toDateTimeLocalValue } from '@/lib/event-datetime';
import type { SportMatchResource, SportTeamResource } from '@/types';

interface FixtureScheduleProps {
    eventId: number;
    sportEventId: number;
    participantLabel: string;
    participants: SportTeamResource[];
    matches: SportMatchResource[];
    defaultVenue: string | null | undefined;
    matchDurationMinutes?: number;
    minimumRestMinutes?: number;
    readOnly?: boolean;
}

function matchName(match: SportMatchResource): string {
    return `${match.home_team?.name ?? 'TBD'} vs ${match.away_team?.name ?? 'TBD'}`;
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

function roundLabel(match: SportMatchResource): string {
    const phase = match.phase.replaceAll('_', ' ');

    if (match.phase === 'main' || match.phase === 'round_robin') {
        return `Round ${match.round}`;
    }

    return `${phase} · Round ${match.round}`;
}

export function FixtureSchedule({
    eventId,
    sportEventId,
    participantLabel,
    participants,
    matches,
    defaultVenue,
    matchDurationMinutes = 60,
    minimumRestMinutes = 0,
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

    const scheduleGroups = useMemo(() => {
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
                if (!a.scheduled_at) {
                    return 1;
                }

                if (!b.scheduled_at) {
                    return -1;
                }

                return (
                    new Date(a.scheduled_at).getTime() -
                    new Date(b.scheduled_at).getTime()
                );
            });

        filtered.forEach((match) => {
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

        return Array.from(grouped.entries());
    }, [matches, stageFilter]);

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

    const remove = (match: SportMatchResource) => {
        if (!confirm(`Delete ${matchName(match)}?`)) {
            return;
        }

        router.delete(destroy.url({ ...route, match: match.id }), {
            preserveScroll: true,
        });
    };

    return (
        <div className="space-y-6">
            <Card className="border-dashed">
                <CardHeader>
                    <CardTitle>Generated {participantLabel.toLowerCase()} matchups</CardTitle>
                    <p className="text-sm text-muted-foreground">
                        Generate Fixtures creates the pairings. Assign the exact
                        date, time, and venue for each matchup below.
                    </p>
                </CardHeader>
            </Card>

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

            {scheduleGroups.length === 0 ? (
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
                                            <div>
                                                <p className="font-semibold">
                                                    {matchName(match)}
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
                                                <Input
                                                    value={editForm.data.venue}
                                                    onChange={(event) =>
                                                        editForm.setData(
                                                            'venue',
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="Venue"
                                                />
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
        </div>
    );
}
