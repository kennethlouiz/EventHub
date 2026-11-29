import { router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDown,
    ArrowUp,
    CheckCircle2,
    RotateCcw,
    TableProperties,
    XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import {
    finalizeQualification,
    resetQualification,
} from '@/actions/App/Http/Controllers/Organization/TournamentController';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { formatChessPoints } from '@/lib/chess-scoring';
import type { SportStandingRow, TournamentQualificationPreview } from '@/types';

interface StandingsTableProps {
    standings: SportStandingRow[];
    sportType?: string | null;
    participantLabel: string;
    eventId?: number;
    sportEventId?: number;
    qualification?: TournamentQualificationPreview | null;
    qualificationFinalized?: boolean;
    readOnly?: boolean;
}

function statusBadge(row: SportStandingRow) {
    const status =
        row.qualification_status !== 'pending'
            ? row.qualification_status
            : row.provisional_status;

    if (status === 'qualified') {
        return (
            <Badge className="gap-1 bg-emerald-600 text-white">
                <CheckCircle2 className="size-3" />
                {row.seed ? `Seed ${row.seed}` : 'Provisional'}
            </Badge>
        );
    }

    if (status === 'eliminated') {
        return (
            <Badge variant="secondary" className="gap-1">
                <XCircle className="size-3" /> Eliminated
            </Badge>
        );
    }

    if (status === 'disqualified') {
        return <Badge variant="secondary">Withdrawn</Badge>;
    }

    if (row.is_tied || status === 'tied') {
        return (
            <Badge variant="outline" className="gap-1 border-amber-500">
                <AlertTriangle className="size-3 text-amber-600" /> Review tie
            </Badge>
        );
    }

    return null;
}

export function StandingsTable({
    standings,
    sportType,
    participantLabel,
    eventId,
    sportEventId,
    qualification,
    qualificationFinalized = false,
    readOnly = false,
}: StandingsTableProps) {
    const isChess =
        Boolean(sportType?.toLowerCase().includes('chess')) ||
        standings.some((row) => typeof row.board_wins === 'number');
    const qualifierCount = qualification?.provisional_qualified_ids.length ?? 0;
    const [orderedIds, setOrderedIds] = useState<number[]>(
        qualificationFinalized
            ? standings
                .filter((row) => row.qualification_status === 'qualified')
                .sort((a, b) => (a.seed ?? 0) - (b.seed ?? 0))
                .map((row) => row.team_id)
            : (qualification?.provisional_qualified_ids ?? []),
    );
    const qualificationForm = useForm({
        qualified_team_ids: orderedIds,
    });

    useEffect(() => {
        const nextIds = qualificationFinalized
            ? standings
                .filter((row) => row.qualification_status === 'qualified')
                .sort((a, b) => (a.seed ?? 0) - (b.seed ?? 0))
                .map((row) => row.team_id)
            : (qualification?.provisional_qualified_ids ?? []);
        setOrderedIds(nextIds);
        qualificationForm.setData('qualified_team_ids', nextIds);
        // Inertia replaces these props after qualification mutations.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [qualificationFinalized, standings, qualification]);

    if (standings.length === 0) {
        return (
            <Card>
                <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                    <TableProperties className="size-10 text-muted-foreground/40" />
                    <div>
                        <p className="font-semibold">No standings yet</p>
                        <p className="text-sm text-muted-foreground">
                            Standings update automatically as games are
                            completed.
                        </p>
                    </div>
                </CardContent>
            </Card>
        );
    }

    const moveSeed = (index: number, direction: -1 | 1) => {
        const destination = index + direction;

        if (destination < 0 || destination >= orderedIds.length) {
            return;
        }

        const next = [...orderedIds];
        [next[index], next[destination]] = [next[destination], next[index]];
        setOrderedIds(next);
        qualificationForm.setData('qualified_team_ids', next);
    };

    const toggleQualifier = (teamId: number) => {
        const next = orderedIds.includes(teamId)
            ? orderedIds.filter((id) => id !== teamId)
            : orderedIds.length < qualifierCount
                ? [...orderedIds, teamId]
                : orderedIds;
        setOrderedIds(next);
        qualificationForm.setData('qualified_team_ids', next);
    };

    const submitQualification = () => {
        if (!eventId || !sportEventId) {
            return;
        }

        qualificationForm.post(
            finalizeQualification.url({
                event: eventId,
                sportEvent: sportEventId,
            }),
            { preserveScroll: true },
        );
    };

    const [confirmResetQualification, setConfirmResetQualification] = useState(false);

    const handleConfirmReset = () => {
        if (!eventId || !sportEventId) return;
        setConfirmResetQualification(false);

        router.delete(
            resetQualification.url({
                event: eventId,
                sportEvent: sportEventId,
            }),
            { preserveScroll: true },
        );
    };

    const reset = () => {
        setConfirmResetQualification(true);
    };

    return (
        <div className="space-y-4">
            {qualification && (
                <Card
                    className={
                        qualificationFinalized
                            ? 'border-emerald-500/40'
                            : undefined
                    }
                >
                    <CardHeader>
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                            <div>
                                <CardTitle>
                                    {qualificationFinalized
                                        ? 'Qualification finalized'
                                        : 'Qualification review'}
                                </CardTitle>
                                <CardDescription>
                                    {qualificationFinalized
                                        ? 'Seeds are locked for playoff generation.'
                                        : `Confirm exactly ${qualifierCount} qualifiers in playoff seed order.`}
                                </CardDescription>
                            </div>
                            {qualificationFinalized && !readOnly && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={reset}
                                >
                                    <RotateCcw className="size-4" /> Reset
                                </Button>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {qualification.blockers.length > 0 && (
                            <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                                {qualification.blockers.map((blocker) => (
                                    <p key={blocker}>{blocker}</p>
                                ))}
                            </div>
                        )}

                        {orderedIds.length > 0 && (
                            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                {orderedIds.map((teamId, index) => {
                                    const row = standings.find(
                                        (item) => item.team_id === teamId,
                                    );

                                    return (
                                        <div
                                            key={teamId}
                                            className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-xs text-muted-foreground">
                                                    Seed {index + 1}
                                                </p>
                                                <p className="truncate text-sm font-semibold">
                                                    {row?.team_name}
                                                </p>
                                            </div>
                                            {!qualificationFinalized &&
                                                !readOnly && (
                                                    <div className="flex">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            className="size-7"
                                                            disabled={
                                                                index === 0
                                                            }
                                                            onClick={() =>
                                                                moveSeed(
                                                                    index,
                                                                    -1,
                                                                )
                                                            }
                                                        >
                                                            <ArrowUp className="size-3" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            className="size-7"
                                                            disabled={
                                                                index ===
                                                                orderedIds.length -
                                                                1
                                                            }
                                                            onClick={() =>
                                                                moveSeed(
                                                                    index,
                                                                    1,
                                                                )
                                                            }
                                                        >
                                                            <ArrowDown className="size-3" />
                                                        </Button>
                                                    </div>
                                                )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {!qualificationFinalized && !readOnly && (
                            <div className="flex flex-wrap items-center gap-3">
                                <Button
                                    type="button"
                                    onClick={submitQualification}
                                    disabled={
                                        qualificationForm.processing ||
                                        !qualification.can_finalize ||
                                        orderedIds.length !== qualifierCount
                                    }
                                >
                                    Finalize qualification
                                </Button>
                                <span className="text-sm text-muted-foreground">
                                    {orderedIds.length}/{qualifierCount}{' '}
                                    selected
                                </span>
                            </div>
                        )}
                        <InputError
                            message={
                                (
                                    qualificationForm.errors as Record<
                                        string,
                                        string | undefined
                                    >
                                ).qualification ??
                                qualificationForm.errors.qualified_team_ids
                            }
                        />
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardContent className="overflow-x-auto pt-6">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Rank</TableHead>
                                <TableHead>{participantLabel}</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-center" title={isChess ? 'Team Matches Played' : 'Played'}>P</TableHead>
                                <TableHead className="text-center" title={isChess ? 'Match Wins' : 'Wins'}>W</TableHead>
                                <TableHead className="text-center" title={isChess ? 'Match Ties (2–2)' : 'Draws'}>D</TableHead>
                                <TableHead className="text-center" title={isChess ? 'Match Losses' : 'Losses'}>L</TableHead>
                                <TableHead className="text-center" title={isChess ? 'Total Board / Game Points Won (1st Tie-Breaker)' : 'Points For'}>
                                    {isChess ? 'GP' : 'PF'}
                                </TableHead>
                                <TableHead className="text-center" title={isChess ? 'Board Points Against' : 'Points Against'}>
                                    {isChess ? 'GA' : 'PA'}
                                </TableHead>
                                <TableHead className="text-center" title={isChess ? 'Board Point Differential (GP − GA)' : 'Point Differential'}>
                                    Diff
                                </TableHead>
                                <TableHead className="text-center" title={isChess ? 'Match Points (Win = 2, 2–2 Tie = 1, Loss = 0)' : 'Points'}>
                                    {isChess ? 'MP' : 'Pts'}
                                </TableHead>
                                {qualification &&
                                    !qualificationFinalized &&
                                    !readOnly && (
                                        <TableHead className="text-right">
                                            Qualifier
                                        </TableHead>
                                    )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {standings.map((row) => (
                                <TableRow
                                    key={row.team_id}
                                    className={
                                        row.is_tied
                                            ? 'bg-amber-500/5'
                                            : undefined
                                    }
                                >
                                    <TableCell className="font-bold">
                                        {row.rank}
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2.5">
                                            {row.logo_url && (
                                                <div className="relative size-7 rounded-lg overflow-hidden border border-border/70 bg-background p-0.5 shadow-sm shrink-0">
                                                    <img
                                                        src={row.logo_url}
                                                        alt={row.team_name}
                                                        className="size-full object-contain rounded-md"
                                                    />
                                                </div>
                                            )}
                                            <div>
                                                <p className="font-semibold">
                                                    {row.team_name}
                                                </p>
                                                {row.department && (
                                                    <p className="text-xs text-muted-foreground">
                                                        {row.department}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>{statusBadge(row)}</TableCell>
                                    <TableCell className="text-center">
                                        {row.played}
                                    </TableCell>
                                    <TableCell className="text-center text-emerald-600">
                                        {row.wins}
                                    </TableCell>
                                    <TableCell className="text-center">
                                        {row.draws}
                                    </TableCell>
                                    <TableCell className="text-center text-red-600">
                                        {row.losses}
                                    </TableCell>
                                    <TableCell className="text-center">
                                        {isChess ? (
                                            <div className="flex flex-col items-center leading-tight">
                                                <span className="font-mono font-semibold">
                                                    {formatChessPoints(row.points_for)}
                                                </span>
                                                {typeof row.board_wins === 'number' && (
                                                    <span className="text-[10px] text-muted-foreground">
                                                        {row.board_wins}W-{row.board_draws ?? 0}D-{row.board_losses ?? 0}L
                                                    </span>
                                                )}
                                            </div>
                                        ) : (
                                            row.points_for
                                        )}
                                    </TableCell>
                                    <TableCell className="text-center">
                                        {isChess
                                            ? formatChessPoints(row.points_against)
                                            : row.points_against}
                                    </TableCell>
                                    <TableCell className="text-center">
                                        {isChess
                                            ? formatChessPoints(row.point_diff, true)
                                            : row.point_diff}
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <Badge variant="secondary">
                                            {row.points}
                                        </Badge>
                                    </TableCell>
                                    {qualification &&
                                        !qualificationFinalized &&
                                        !readOnly && (
                                            <TableCell className="text-right">
                                                <Button
                                                    type="button"
                                                    variant={
                                                        orderedIds.includes(
                                                            row.team_id,
                                                        )
                                                            ? 'secondary'
                                                            : 'outline'
                                                    }
                                                    size="sm"
                                                    disabled={row.qualification_status === 'disqualified'}
                                                    onClick={() =>
                                                        toggleQualifier(
                                                            row.team_id,
                                                        )
                                                    }
                                                >
                                                    {orderedIds.includes(
                                                        row.team_id,
                                                    )
                                                        ? 'Selected'
                                                        : 'Select'}
                                                </Button>
                                            </TableCell>
                                        )}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            {/* Modal: Confirm Reset Qualification */}
            <Dialog open={confirmResetQualification} onOpenChange={setConfirmResetQualification}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-500 mb-2">
                            <RotateCcw className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">Reset Qualification & Playoff Seeds?</DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            Are you sure you want to reset finalized qualification and playoff seeds? This will allow re-selecting qualifying teams.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="sm:justify-center gap-2 mt-4">
                        <Button variant="outline" onClick={() => setConfirmResetQualification(false)} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button onClick={handleConfirmReset} className="bg-amber-600 hover:bg-amber-700 text-white rounded-xl gap-2">
                            <RotateCcw className="h-4 w-4" /> Reset Qualification
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
