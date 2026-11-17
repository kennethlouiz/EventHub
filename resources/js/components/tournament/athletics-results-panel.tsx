import { useCompetitionEditor } from '@/components/competition/competition-live-region';
import { useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    Lock,
    Pencil,
    Save,
    Timer,
    Trophy,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { update } from '@/actions/App/Http/Controllers/Organization/AthleticsResultController';
import InputError from '@/components/input-error';
import type { SubpointStandingsData } from '@/components/tournament/subpoint-leaderboard-card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import type { SportTeamResource } from '@/types';

export type AthleticsStatus = 'finished' | 'dnf' | 'nm' | 'dns';

export interface AthleticsDiscipline {
    name: string;
    mode: 'time' | 'distance';
    is_relay: boolean;
    is_optional: boolean;
}

export interface AthleticsResultRecord {
    id: number;
    discipline: string;
    sport_team_id: number;
    sport_team_member_id: number | null;
    status: AthleticsStatus;
    place: number | null;
    mark: number | null;
}

interface ResultRow {
    key: string;
    sport_team_id: number;
    sport_team_member_id: number | null;
    department: string;
    athlete: string;
    status: AthleticsStatus;
    place: string;
    mark: string;
}

interface AthleticsResultsPanelProps {
    eventId: number;
    sportEventId: number;
    teams: SportTeamResource[];
    disciplines: AthleticsDiscipline[];
    playoffDiscipline: string;
    results: AthleticsResultRecord[];
    standings: SubpointStandingsData | null;
    lockedDisciplines: Record<string, string>;
    onGoToRoster?: (discipline: string) => void;
    readOnly?: boolean;
}

const STATUS_LABELS: Record<AthleticsStatus, string> = {
    finished: 'Finished',
    dnf: 'DNF (did not finish)',
    nm: 'NM (no mark)',
    dns: 'DNS (did not start)',
};

const SHORT_STATUS_LABELS: Record<AthleticsStatus, string> = {
    finished: 'Finished',
    dnf: 'DNF',
    nm: 'NM',
    dns: 'DNS',
};

const INDIVIDUAL_POINTS = [5, 4, 3];
const RELAY_POINTS = [10, 8, 6];
const MEDALS = ['🥇', '🥈', '🥉'];

function teamDepartment(team: SportTeamResource): string {
    return (
        team.department ??
        team.competition_team?.department ??
        team.name.replace(/\s*\([^)]*\)\s*$/, '')
    );
}

function isWithdrawn(team: SportTeamResource): boolean {
    return team.qualification_status === 'disqualified';
}

function pointsFor(
    status: AthleticsStatus,
    place: number | null,
    isRelay: boolean,
): number {
    if (status === 'dns') {
        return 0;
    }

    const table = isRelay ? RELAY_POINTS : INDIVIDUAL_POINTS;
    const participation = isRelay ? 2 : 1;

    if (status !== 'finished' || place === null) {
        return participation;
    }

    return table[place - 1] ?? participation;
}

/**
 * Mirrors the server: explicit places win (playoff), otherwise places follow the marks.
 */
function resolvePlaces(
    rows: ResultRow[],
    mode: 'time' | 'distance',
): Map<string, number | null> {
    const places = new Map<string, number | null>();
    const finished = rows.filter((row) => row.status === 'finished');
    const needsDerivation = finished.some((row) => row.place === '');

    for (const row of rows) {
        places.set(
            row.key,
            row.status === 'finished' && row.place !== ''
                ? Number(row.place)
                : null,
        );
    }

    if (!needsDerivation || finished.some((row) => !(Number(row.mark) > 0))) {
        return places;
    }

    const ordered = [...finished].sort((a, b) =>
        mode === 'time'
            ? Number(a.mark) - Number(b.mark)
            : Number(b.mark) - Number(a.mark),
    );
    let previousMark: number | null = null;
    let previousPlace = 0;
    ordered.forEach((row, index) => {
        const mark = Number(row.mark);
        const place = mark === previousMark ? previousPlace : index + 1;
        places.set(row.key, place);
        previousMark = mark;
        previousPlace = place;
    });

    return places;
}

function formatMark(mark: number | null, mode: 'time' | 'distance'): string {
    if (mark === null) {
        return '—';
    }

    return mode === 'time' ? `${mark} s` : `${mark} m`;
}

export function AthleticsResultsPanel({
    eventId,
    sportEventId,
    teams,
    disciplines,
    playoffDiscipline,
    results,
    standings,
    lockedDisciplines,
    onGoToRoster,
    readOnly = false,
}: AthleticsResultsPanelProps) {
    const form = useForm({});
    const recorded = useMemo(
        () => new Set(results.map((result) => result.discipline)),
        [results],
    );
    const tiedForPodium = (standings?.department_totals ?? []).filter(
        (department) => department.playoff_required,
    );
    const missing = standings?.missing_core_disciplines ?? [];
    const [selected, setSelected] = useState<string>(
        disciplines.find((discipline) => recorded.has(discipline.name))
            ?.name ??
            disciplines[0]?.name ??
            '',
    );
    const [drafts, setDrafts] = useState<Record<string, ResultRow[]>>({});
    const [editing, setEditing] = useState<Record<string, boolean>>({});

    useCompetitionEditor(Object.keys(drafts).length > 0 || Object.values(editing).some(Boolean) || form.processing);

    const isPlayoff = selected === playoffDiscipline;
    const discipline = disciplines.find((item) => item.name === selected);
    const isRelay = discipline?.is_relay ?? false;
    const mode = discipline?.mode ?? 'time';
    const teamById = new Map(teams.map((team) => [team.id, team]));
    const savedForSelected = results.filter(
        (result) => result.discipline === selected,
    );
    const hasSaved = savedForSelected.length > 0;
    const isEditing = !hasSaved || editing[selected] === true;

    const buildRows = (name: string): ResultRow[] => {
        const saved = results.filter((result) => result.discipline === name);

        if (name === playoffDiscipline) {
            if (saved.length > 0) {
                return saved.map((result) => {
                    const team = teamById.get(result.sport_team_id);

                    return {
                        key: `r${result.id}`,
                        sport_team_id: result.sport_team_id,
                        sport_team_member_id: null,
                        department: team ? teamDepartment(team) : 'Unknown',
                        athlete: 'Playoff',
                        status: 'finished' as const,
                        place:
                            result.place !== null ? String(result.place) : '',
                        mark: '',
                    };
                });
            }

            return (standings?.department_totals ?? [])
                .filter((department) => department.playoff_required)
                .map((department) => ({
                    key: `p${department.team_id}`,
                    sport_team_id: department.team_id,
                    sport_team_member_id: null,
                    department: department.department_name,
                    athlete: 'Playoff',
                    status: 'finished' as const,
                    place: '',
                    mark: '',
                }));
        }

        const meta = disciplines.find((item) => item.name === name);
        const savedByMember = new Map(
            saved
                .filter((result) => result.sport_team_member_id !== null)
                .map((result) => [result.sport_team_member_id, result]),
        );
        const savedByTeam = new Map(
            saved.map((result) => [result.sport_team_id, result]),
        );
        const matched = new Set<number>();
        const rows: ResultRow[] = [];

        const entryTeams = teams.filter((team) =>
            team.name.trim().endsWith(`(${name})`),
        );

        for (const team of entryTeams) {
            if (meta?.is_relay) {
                const record = savedByTeam.get(team.id);
                if (isWithdrawn(team) && !record) {
                    continue;
                }
                if (record) {
                    matched.add(record.id);
                }
                rows.push({
                    key: `t${team.id}`,
                    sport_team_id: team.id,
                    sport_team_member_id: null,
                    department: teamDepartment(team),
                    athlete: `${teamDepartment(team)} relay team`,
                    status: record?.status ?? 'finished',
                    place: '',
                    mark:
                        record?.mark !== null && record?.mark !== undefined
                            ? String(record.mark)
                            : '',
                });

                continue;
            }

            for (const player of team.players ?? []) {
                if (player.is_tbd || player.membership_id == null) {
                    continue;
                }

                const record = savedByMember.get(player.membership_id);
                if (isWithdrawn(team) && !record) {
                    continue;
                }
                if (record) {
                    matched.add(record.id);
                }
                rows.push({
                    key: `m${player.membership_id}`,
                    sport_team_id: team.id,
                    sport_team_member_id: player.membership_id,
                    department: teamDepartment(team),
                    athlete: player.name,
                    status: record?.status ?? 'finished',
                    place: '',
                    mark:
                        record?.mark !== null && record?.mark !== undefined
                            ? String(record.mark)
                            : '',
                });
            }
        }

        for (const record of saved) {
            if (matched.has(record.id)) {
                continue;
            }

            const team = teamById.get(record.sport_team_id);
            const player = team?.players?.find(
                (item) => item.membership_id === record.sport_team_member_id,
            );
            rows.push({
                key: `r${record.id}`,
                sport_team_id: record.sport_team_id,
                sport_team_member_id: record.sport_team_member_id,
                department: team ? teamDepartment(team) : 'Unknown',
                athlete: meta?.is_relay
                    ? `${team ? teamDepartment(team) : 'Unknown'} relay team`
                    : (player?.name ?? 'Athlete'),
                status: record.status,
                place: '',
                mark: record.mark !== null ? String(record.mark) : '',
            });
        }

        return rows;
    };

    const rows = drafts[selected] ?? buildRows(selected);
    const setRows = (next: ResultRow[]) =>
        setDrafts((current) => ({ ...current, [selected]: next }));
    const patchRow = (key: string, patch: Partial<ResultRow>) =>
        setRows(
            rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
        );

    const places = resolvePlaces(rows, mode);
    const isRowComplete = (row: ResultRow): boolean => {
        if (isPlayoff) {
            return row.place !== '' && Number(row.place) > 0;
        }

        return row.status !== 'finished' || Number(row.mark) > 0;
    };
    const completeCount = rows.filter(isRowComplete).length;
    const allComplete = rows.length > 0 && completeCount === rows.length;

    const finishEditing = () => {
        setDrafts((current) => {
            const next = { ...current };
            delete next[selected];

            return next;
        });
        setEditing((current) => ({ ...current, [selected]: false }));
    };

    const save = () => {
        form.transform(() => ({
            discipline: selected,
            results: rows.map((row) => ({
                sport_team_id: row.sport_team_id,
                sport_team_member_id: row.sport_team_member_id,
                status: row.status,
                place:
                    isPlayoff && row.place !== '' ? Number(row.place) : null,
                mark:
                    !isPlayoff && row.status === 'finished' && row.mark !== ''
                        ? Number(row.mark)
                        : null,
            })),
        }));
        form.put(update.url({ event: eventId, sportEvent: sportEventId }), {
            preserveScroll: true,
            onSuccess: finishEditing,
        });
    };

    const errors = form.errors as Record<string, string | undefined>;
    const rowError = (index: number): string | undefined =>
        errors[`results.${index}.sport_team_member_id`] ??
        errors[`results.${index}.sport_team_id`] ??
        errors[`results.${index}.place`] ??
        errors[`results.${index}.mark`] ??
        errors[`results.${index}.status`];

    const viewRows = savedForSelected
        .map((record) => {
            const team = teamById.get(record.sport_team_id);
            const player = team?.players?.find(
                (item) => item.membership_id === record.sport_team_member_id,
            );
            const department = team ? teamDepartment(team) : 'Unknown';

            return {
                record,
                department,
                athlete: isPlayoff
                    ? 'Playoff'
                    : isRelay
                      ? `${department} relay team`
                      : (player?.name ?? 'Athlete'),
                points: isPlayoff
                    ? null
                    : pointsFor(record.status, record.place, isRelay),
            };
        })
        .sort(
            (a, b) =>
                (a.record.place ?? Number.MAX_SAFE_INTEGER) -
                    (b.record.place ?? Number.MAX_SAFE_INTEGER) ||
                a.athlete.localeCompare(b.athlete),
        );

    const departmentPoints = [
        ...viewRows
            .reduce((totals, row) => {
                if (row.points !== null) {
                    totals.set(
                        row.department,
                        (totals.get(row.department) ?? 0) + row.points,
                    );
                }

                return totals;
            }, new Map<string, number>())
            .entries(),
    ].sort((a, b) => b[1] - a[1]);

    const isLocked = isPlayoff || selected in lockedDisciplines;
    const lockedAt = lockedDisciplines[selected];

    return (
        <div className="space-y-6">
            {(missing.length > 0 || tiedForPodium.length > 0) && (
                <div className="space-y-3">
                    {tiedForPodium.length > 0 && (
                        <Alert>
                            <AlertTriangle />
                            <AlertTitle>Playoff required</AlertTitle>
                            <AlertDescription>
                                <p>
                                    {tiedForPodium
                                        .map((department) => department.department_code)
                                        .join(', ')}{' '}
                                    are tied on sub-points for a general-points
                                    position. Record the playoff places under
                                    “{playoffDiscipline}”.
                                </p>
                            </AlertDescription>
                        </Alert>
                    )}
                    {missing.length > 0 && (
                        <Alert>
                            <Timer />
                            <AlertTitle>Standing is partial</AlertTitle>
                            <AlertDescription>
                                <p>
                                    No results yet for: {missing.join(', ')}.
                                    Unplayed events earn no points.
                                </p>
                            </AlertDescription>
                        </Alert>
                    )}
                </div>
            )}

            <div className="flex flex-wrap gap-1.5">
                {disciplines.map((item) => (
                    <button
                        key={item.name}
                        type="button"
                        onClick={() => setSelected(item.name)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                            selected === item.name
                                ? 'bg-primary text-primary-foreground shadow-xs'
                                : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
                        }`}
                    >
                        {recorded.has(item.name) ? (
                            <CheckCircle2 className="size-3.5" />
                        ) : item.name in lockedDisciplines ? (
                            <Lock className="size-3" />
                        ) : null}
                        {item.name}
                        {item.is_optional && (
                            <span className="text-[10px] opacity-70">
                                optional
                            </span>
                        )}
                    </button>
                ))}
                {tiedForPodium.length > 0 || recorded.has(playoffDiscipline) ? (
                    <button
                        type="button"
                        onClick={() => setSelected(playoffDiscipline)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                            isPlayoff
                                ? 'bg-amber-500 text-amber-950 shadow-xs'
                                : 'bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 dark:text-amber-300'
                        }`}
                    >
                        <Trophy className="size-3.5" />
                        {playoffDiscipline}
                    </button>
                ) : null}
            </div>

            {!isLocked ? (
                <Alert>
                    <Lock />
                    <AlertTitle>Lock the {selected} roster first</AlertTitle>
                    <AlertDescription>
                        <p>
                            Results are recorded for the athletes on the locked
                            roster, so every participant shows up under their
                            category. Review the {selected} roster and lock it
                            to begin.
                        </p>
                        {onGoToRoster && (
                            <Button
                                type="button"
                                size="sm"
                                className="mt-3"
                                onClick={() => onGoToRoster(selected)}
                            >
                                Go to {selected} roster
                            </Button>
                        )}
                    </AlertDescription>
                </Alert>
            ) : (
            <Card>
                <CardHeader className="border-b bg-muted/20">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                {selected}
                                {!isPlayoff && lockedAt && (
                                    <Badge variant="outline" className="gap-1 text-[10px]">
                                        <Lock className="size-3" />
                                        Roster locked
                                    </Badge>
                                )}
                                {discipline && (
                                    <Badge variant="outline" className="text-[10px]">
                                        {isRelay
                                            ? 'Relay · 10/8/6, 2 for competing'
                                            : mode === 'time'
                                              ? 'Track · 5/4/3, 1 for competing'
                                              : 'Field · 5/4/3, 1 for competing'}
                                    </Badge>
                                )}
                            </CardTitle>
                            <CardDescription>
                                {isPlayoff
                                    ? 'Playoff places only order departments that are tied. They never add sub-points.'
                                    : isEditing
                                      ? `Enter the ${mode === 'time' ? 'time' : 'distance'} for every athlete. Places are worked out automatically once everyone has a result. Athletes who did not start (DNS) earn nothing.`
                                      : 'Saved results, ranked by place.'}
                            </CardDescription>
                        </div>
                        {!readOnly && !isEditing && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    setEditing((current) => ({
                                        ...current,
                                        [selected]: true,
                                    }))
                                }
                            >
                                <Pencil className="size-4" />
                                Edit results
                            </Button>
                        )}
                        {!readOnly && isEditing && (
                            <div className="flex items-center gap-2">
                                {rows.length > 0 && (
                                    <span className="text-xs text-muted-foreground">
                                        {completeCount} of {rows.length} entered
                                    </span>
                                )}
                                {hasSaved && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={finishEditing}
                                        disabled={form.processing}
                                    >
                                        <X className="size-4" />
                                        Cancel
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    onClick={save}
                                    disabled={form.processing || !allComplete}
                                >
                                    <Save className="size-4" />
                                    Save {isPlayoff ? 'playoff' : 'results'}
                                </Button>
                            </div>
                        )}
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    {!isEditing ? (
                        <>
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-muted/30">
                                            <TableHead className="w-20">Place</TableHead>
                                            <TableHead className="min-w-44">
                                                {isRelay ? 'Relay team' : 'Athlete'}
                                            </TableHead>
                                            <TableHead className="min-w-32">Department</TableHead>
                                            <TableHead className="w-36">
                                                {isPlayoff
                                                    ? 'Status'
                                                    : mode === 'time'
                                                      ? 'Time'
                                                      : 'Distance'}
                                            </TableHead>
                                            <TableHead className="w-24 text-center">
                                                Sub-points
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {viewRows.map(({ record, department, athlete, points }) => (
                                            <TableRow key={record.id}>
                                                <TableCell className="font-bold">
                                                    {record.status === 'finished' &&
                                                    record.place !== null ? (
                                                        <span className="inline-flex items-center gap-1.5">
                                                            {record.place <= 3 &&
                                                                MEDALS[record.place - 1]}
                                                            {record.place}
                                                        </span>
                                                    ) : (
                                                        '—'
                                                    )}
                                                </TableCell>
                                                <TableCell className="font-medium">
                                                    {athlete}
                                                </TableCell>
                                                <TableCell>{department}</TableCell>
                                                <TableCell>
                                                    {record.status === 'finished'
                                                        ? isPlayoff
                                                            ? 'Finished'
                                                            : formatMark(record.mark, mode)
                                                        : SHORT_STATUS_LABELS[record.status]}
                                                </TableCell>
                                                <TableCell className="text-center font-bold">
                                                    {points === null ? '—' : `+${points}`}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                            {departmentPoints.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2 border-t bg-muted/10 px-4 py-3">
                                    <span className="text-xs text-muted-foreground">
                                        Points from this event:
                                    </span>
                                    {departmentPoints.map(([department, points]) => (
                                        <Badge key={department} variant="secondary">
                                            {department} +{points}
                                        </Badge>
                                    ))}
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-muted/30">
                                        <TableHead className="min-w-36">Department</TableHead>
                                        <TableHead className="min-w-44">
                                            {isRelay ? 'Relay team' : 'Athlete'}
                                        </TableHead>
                                        <TableHead className="min-w-44">Status</TableHead>
                                        {!isPlayoff && (
                                            <TableHead className="w-32">
                                                {mode === 'time' ? 'Time (s)' : 'Distance (m)'}
                                            </TableHead>
                                        )}
                                        <TableHead className="w-24">Place</TableHead>
                                        <TableHead className="w-24 text-center">Sub-points</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {rows.length === 0 ? (
                                        <TableRow>
                                            <TableCell
                                                colSpan={isPlayoff ? 5 : 6}
                                                className="h-24 text-center text-muted-foreground"
                                            >
                                                {isPlayoff
                                                    ? 'No departments are tied for a general-points position.'
                                                    : 'No athletes are registered for this category.'}
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        rows.map((row, index) => {
                                            const place = places.get(row.key) ?? null;
                                            const error = rowError(index);
                                            const showPoints =
                                                row.status !== 'finished' || place !== null;

                                            return (
                                                <TableRow key={row.key}>
                                                    <TableCell className="font-semibold">
                                                        {row.department}
                                                    </TableCell>
                                                    <TableCell>
                                                        {row.athlete}
                                                        <InputError message={error} />
                                                    </TableCell>
                                                    <TableCell>
                                                        <select
                                                            value={row.status}
                                                            disabled={readOnly}
                                                            onChange={(event) =>
                                                                patchRow(row.key, {
                                                                    status: event.target.value as AthleticsStatus,
                                                                })
                                                            }
                                                            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                                                        >
                                                            {(Object.keys(STATUS_LABELS) as AthleticsStatus[])
                                                                .filter((status) => !isPlayoff || status === 'finished')
                                                                .map((status) => (
                                                                    <option key={status} value={status}>
                                                                        {STATUS_LABELS[status]}
                                                                    </option>
                                                                ))}
                                                        </select>
                                                    </TableCell>
                                                    {!isPlayoff && (
                                                        <TableCell>
                                                            <Input
                                                                type="number"
                                                                min={0}
                                                                step="0.001"
                                                                disabled={readOnly || row.status !== 'finished'}
                                                                value={row.mark}
                                                                onChange={(event) =>
                                                                    patchRow(row.key, { mark: event.target.value })
                                                                }
                                                            />
                                                        </TableCell>
                                                    )}
                                                    <TableCell>
                                                        {isPlayoff ? (
                                                            <Input
                                                                type="number"
                                                                min={1}
                                                                step={1}
                                                                disabled={readOnly}
                                                                value={row.place}
                                                                onChange={(event) =>
                                                                    patchRow(row.key, { place: event.target.value })
                                                                }
                                                            />
                                                        ) : (
                                                            <span className="font-bold">
                                                                {place !== null ? place : '—'}
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-center font-bold">
                                                        {isPlayoff
                                                            ? '—'
                                                            : showPoints
                                                              ? `+${pointsFor(row.status, place, isRelay)}`
                                                              : '—'}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>
            )}

            <InputError
                message={errors.roster ?? errors.discipline ?? errors.results}
            />
        </div>
    );
}
