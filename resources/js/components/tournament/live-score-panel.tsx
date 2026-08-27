import { router, useForm } from '@inertiajs/react';
import { CheckCircle2, Play, Radio, Save, Trophy } from 'lucide-react';
import { useState } from 'react';

import { update } from '@/actions/App/Http/Controllers/Organization/SportMatchController';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { SportMatchResource } from '@/types';

interface LiveScorePanelProps {
    eventId: number;
    sportEventId: number;
    matches: SportMatchResource[];
    readOnly?: boolean;
}

export function LiveScorePanel({
    eventId,
    sportEventId,
    matches,
    readOnly = false,
}: LiveScorePanelProps) {
    const route = { event: eventId, sportEvent: sportEventId };
    const [editingId, setEditingId] = useState<number | null>(null);
    const form = useForm({
        home_score: '0',
        away_score: '0',
        status: 'in_progress',
    });
    const playableMatches = matches.filter(
        (match) =>
            match.home_team_id !== null &&
            match.away_team_id !== null &&
            match.status !== 'cancelled',
    );

    const startGame = (match: SportMatchResource) => {
        router.patch(
            update.url({ ...route, match: match.id }),
            { status: 'in_progress' },
            {
                preserveScroll: true,
                onSuccess: () => openEditor(match, true),
            },
        );
    };

    const openEditor = (match: SportMatchResource, justStarted = false) => {
        setEditingId(match.id);
        form.setData({
            home_score: String(justStarted ? 0 : (match.home_score ?? 0)),
            away_score: String(justStarted ? 0 : (match.away_score ?? 0)),
            status: 'in_progress',
        });
        form.clearErrors();
    };

    const awardForfeit = (match: SportMatchResource, winnerId: number) => {
        const winner =
            winnerId === match.home_team_id ? match.home_team : match.away_team;

        if (
            !confirm(
                `Award ${winner?.name ?? 'this participant'} the win because the opponent did not show?`,
            )
        ) {
            return;
        }

        router.patch(
            update.url({ ...route, match: match.id }),
            {
                status: 'completed',
                result_type: 'forfeit',
                awarded_winner_team_id: winnerId,
                home_score: null,
                away_score: null,
            },
            { preserveScroll: true },
        );
    };

    const submit = (finish: boolean) => {
        if (!editingId) {
            return;
        }

        form.transform((data) => ({
            home_score: Number(data.home_score),
            away_score: Number(data.away_score),
            status: finish ? 'completed' : 'in_progress',
        }));
        form.patch(update.url({ ...route, match: editingId }), {
            preserveScroll: true,
            onSuccess: () => {
                if (finish) {
                    setEditingId(null);
                }
            },
        });
    };

    if (playableMatches.length === 0) {
        return (
            <Card>
                <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                    <Radio className="size-10 text-muted-foreground/40" />
                    <div>
                        <p className="font-semibold">No playable games yet</p>
                        <p className="text-sm text-muted-foreground">
                            Generate fixtures and wait for both participant
                            slots to be filled.
                        </p>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="grid gap-4 xl:grid-cols-2">
            {playableMatches.map((match) => {
                const isEditing = editingId === match.id;
                const isLive = match.status === 'in_progress';
                const isCompleted = match.status === 'completed';

                return (
                    <Card
                        key={match.id}
                        className={
                            isLive
                                ? 'border-red-500/50 bg-red-500/5'
                                : undefined
                        }
                    >
                        <CardHeader className="flex flex-row items-center justify-between gap-3">
                            <div>
                                <CardTitle className="text-base">
                                    Round {match.round} ·{' '}
                                    {match.home_team?.name} vs{' '}
                                    {match.away_team?.name}
                                </CardTitle>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {match.venue ?? 'Venue TBA'}
                                </p>
                            </div>
                            {isLive ? (
                                <Badge
                                    variant="destructive"
                                    className="animate-pulse"
                                >
                                    <Radio className="size-3" /> Live
                                </Badge>
                            ) : isCompleted ? (
                                <div className="flex flex-wrap gap-2">
                                    <Badge className="bg-green-600 text-white">
                                        <CheckCircle2 className="size-3" />{' '}
                                        Final
                                    </Badge>
                                    {match.result_type === 'forfeit' && (
                                        <Badge variant="secondary">
                                            Won by forfeit
                                        </Badge>
                                    )}
                                </div>
                            ) : (
                                <Badge variant="outline">Scheduled</Badge>
                            )}
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {!readOnly && isEditing ? (
                                <form className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="grid gap-2">
                                            <label className="text-sm font-medium">
                                                {match.home_team?.name}
                                            </label>
                                            <Input
                                                type="number"
                                                min={0}
                                                value={form.data.home_score}
                                                onChange={(event) =>
                                                    form.setData(
                                                        'home_score',
                                                        event.target.value,
                                                    )
                                                }
                                                className="h-14 text-center text-2xl font-bold"
                                            />
                                            <InputError
                                                message={form.errors.home_score}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <label className="text-sm font-medium">
                                                {match.away_team?.name}
                                            </label>
                                            <Input
                                                type="number"
                                                min={0}
                                                value={form.data.away_score}
                                                onChange={(event) =>
                                                    form.setData(
                                                        'away_score',
                                                        event.target.value,
                                                    )
                                                }
                                                className="h-14 text-center text-2xl font-bold"
                                            />
                                            <InputError
                                                message={form.errors.away_score}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Button
                                            type="button"
                                            onClick={() => submit(false)}
                                            disabled={form.processing}
                                        >
                                            <Save className="size-4" /> Save
                                            live score
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            onClick={() => submit(true)}
                                            disabled={form.processing}
                                        >
                                            <Trophy className="size-4" /> Finish
                                            game
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            onClick={() => setEditingId(null)}
                                        >
                                            Cancel
                                        </Button>
                                    </div>
                                </form>
                            ) : (
                                <>
                                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                                        <div className="text-center">
                                            <p className="truncate font-semibold">
                                                {match.home_team?.name}
                                            </p>
                                            <p className="text-4xl font-black">
                                                {match.result_type === 'forfeit'
                                                    ? match.winner_team_id ===
                                                      match.home_team_id
                                                        ? 'W'
                                                        : '—'
                                                    : (match.home_score ?? 0)}
                                            </p>
                                        </div>
                                        <span className="text-muted-foreground">
                                            –
                                        </span>
                                        <div className="text-center">
                                            <p className="truncate font-semibold">
                                                {match.away_team?.name}
                                            </p>
                                            <p className="text-4xl font-black">
                                                {match.result_type === 'forfeit'
                                                    ? match.winner_team_id ===
                                                      match.away_team_id
                                                        ? 'W'
                                                        : '—'
                                                    : (match.away_score ?? 0)}
                                            </p>
                                        </div>
                                    </div>
                                    {!readOnly && !isCompleted && (
                                        <div className="space-y-3">
                                            <Button
                                                type="button"
                                                onClick={() =>
                                                    isLive
                                                        ? openEditor(match)
                                                        : startGame(match)
                                                }
                                            >
                                                {isLive ? (
                                                    <>
                                                        <Radio className="size-4" />{' '}
                                                        Update live score
                                                    </>
                                                ) : (
                                                    <>
                                                        <Play className="size-4" />{' '}
                                                        Start game
                                                    </>
                                                )}
                                            </Button>
                                            <div className="rounded-md border border-dashed p-3">
                                                <p className="mb-2 text-xs font-medium text-muted-foreground">
                                                    Opponent did not show
                                                </p>
                                                <div className="flex flex-wrap gap-2">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            awardForfeit(
                                                                match,
                                                                match.home_team_id!,
                                                            )
                                                        }
                                                    >
                                                        Award{' '}
                                                        {match.home_team?.name}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            awardForfeit(
                                                                match,
                                                                match.away_team_id!,
                                                            )
                                                        }
                                                    >
                                                        Award{' '}
                                                        {match.away_team?.name}
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}
