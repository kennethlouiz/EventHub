import { useForm } from '@inertiajs/react';
import { ArrowLeftRight } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { generateFixtures } from '@/actions/App/Http/Controllers/Organization/TournamentController';
import { useCompetitionEditor } from '@/components/competition/competition-live-region';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { SportTeamResource } from '@/types';

type MatchupSide = 'home_team_id' | 'away_team_id';

interface Matchup {
    home_team_id: number | null;
    away_team_id: number | null;
    round?: number;
}

export interface ManualFixtureSetup {
    division: string | null;
    format: 'round_robin' | 'elimination';
    participant_ids: number[];
    fixture_revision: string | null;
    round_count: number;
    matchups: (Matchup & { bye_slot?: 'home' | 'away' | null })[];
}

interface ManualMatchupDialogProps {
    setups: ManualFixtureSetup[];
    selectedDivision: string;
    sportRoute: { event: number; sportEvent: number };
    teams: SportTeamResource[];
    participantLabel: 'Team' | 'Individual';
    onClose: () => void;
    onSaved: (setup: ManualFixtureSetup) => void;
}

function matchupConflicts(
    matchups: Matchup[],
    roundRobin: boolean,
): Set<number> {
    const assignments = new Map<string, number>();
    const conflicts = new Set<number>();

    matchups.forEach((matchup, index) => {
        const round = roundRobin ? matchup.round : 1;
        for (const id of [matchup.home_team_id, matchup.away_team_id]) {
            if (id === null) {
                continue;
            }

            const key = `${round}:${id}`;
            const previous = assignments.get(key);
            if (previous !== undefined) {
                conflicts.add(previous);
                conflicts.add(index);
            }
            assignments.set(key, index);
        }
    });

    return conflicts;
}

export function ManualMatchupDialog(props: ManualMatchupDialogProps) {
    const { setups, selectedDivision } = props;
    const [division, setDivision] = useState(
        () =>
            setups.find((setup) => setup.division === selectedDivision)
                ?.division ?? setups[0].division,
    );
    const setup =
        setups.find((candidate) => candidate.division === division) ??
        setups[0];

    useCompetitionEditor(true);

    return (
        <MatchupEditor
            key={setup.division ?? 'sport'}
            {...props}
            setup={setup}
            onDivisionChange={setDivision}
        />
    );
}

function MatchupEditor({
    setups,
    setup,
    onDivisionChange,
    sportRoute,
    teams,
    participantLabel,
    onClose,
    onSaved,
}: Omit<ManualMatchupDialogProps, 'selectedDivision'> & {
    setup: ManualFixtureSetup;
    onDivisionChange: (division: string) => void;
}) {
    const roundRobin = setup.format === 'round_robin';
    const byeCount = setup.matchups.filter(({ bye_slot }) => bye_slot).length;
    const division = setup.division;
    const replacesFixtures = setup.fixture_revision !== null;
    const [confirmReplacement, setConfirmReplacement] = useState(false);
    const form = useForm({
        division,
        replace: replacesFixtures,
        fixture_revision: setup.fixture_revision,
        matchups: setup.matchups.map(
            ({ home_team_id, away_team_id, round }): Matchup => ({
                home_team_id,
                away_team_id,
                ...(round === undefined ? {} : { round }),
            }),
        ),
    });
    const { matchups } = form.data;
    const conflicts = matchupConflicts(matchups, roundRobin);
    const incomplete = matchups.some(
        (matchup, index) =>
            (setup.matchups[index].bye_slot !== 'home' &&
                matchup.home_team_id === null) ||
            (setup.matchups[index].bye_slot !== 'away' &&
                matchup.away_team_id === null),
    );
    const teamById = new Map(teams.map((team) => [team.id, team]));
    const teamNames = new Map(
        setup.participant_ids.map((id) => {
            const team = teamById.get(id);
            const athlete = division
                ? team?.players?.find((player) => !player.is_tbd)?.name
                : null;

            return [
                id,
                athlete
                    ? `${athlete} · ${team?.name}`
                    : (team?.name ?? String(id)),
            ];
        }),
    );
    const selectedIds = new Set(
        matchups.flatMap((matchup) => [
            matchup.home_team_id,
            matchup.away_team_id,
        ]),
    );
    const errors = form.errors as Record<string, string | undefined>;

    const updateMatchup = (index: number, changes: Partial<Matchup>) => {
        form.setData(
            'matchups',
            matchups.map((matchup, row) =>
                row === index ? { ...matchup, ...changes } : matchup,
            ),
        );
        form.clearErrors();
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (form.processing || incomplete || conflicts.size > 0) {
            return;
        }
        if (replacesFixtures && !confirmReplacement) {
            setConfirmReplacement(true);
            return;
        }
        form.post(generateFixtures.url(sportRoute), {
            preserveScroll: true,
            onSuccess: () => onSaved(setup),
            onError: () => setConfirmReplacement(false),
        });
    };

    const renderParticipant = (
        matchup: Matchup,
        index: number,
        side: MatchupSide,
    ) => {
        const home = side === 'home_team_id';
        const id = matchup[side];
        const label = home ? 'Home' : 'Away';

        if (setup.matchups[index].bye_slot === (home ? 'home' : 'away')) {
            return (
                <span className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
                    Bye
                </span>
            );
        }
        if (roundRobin) {
            return (
                <span className="min-w-0 text-sm font-medium break-words">
                    {id === null ? '—' : teamNames.get(id)}
                </span>
            );
        }

        return (
            <Select
                value={id === null ? 'empty' : String(id)}
                onValueChange={(value) =>
                    updateMatchup(index, {
                        [side]: value === 'empty' ? null : Number(value),
                    })
                }
            >
                <SelectTrigger
                    className="w-full min-w-0"
                    aria-label={`Match ${index + 1} ${label.toLowerCase()} ${participantLabel.toLowerCase()}`}
                >
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="empty">
                        Select {participantLabel.toLowerCase()}
                    </SelectItem>
                    {Array.from(teamNames, ([teamId, name]) => (
                        <SelectItem
                            key={teamId}
                            value={String(teamId)}
                            disabled={id !== teamId && selectedIds.has(teamId)}
                        >
                            {name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        );
    };

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !form.processing) onClose();
            }}
        >
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>
                        {confirmReplacement
                            ? 'Replace existing matchups?'
                            : 'Set matchups manually'}
                    </DialogTitle>
                    <DialogDescription>
                        {confirmReplacement
                            ? `Saving will replace the current matchups and schedule${division ? ` for ${division}` : ''}.`
                            : roundRobin
                              ? 'Set a round and home side for each pairing.'
                              : byeCount > 0
                                ? `Set the opening matchups and choose who receives ${byeCount === 1 ? 'the bye' : `the ${byeCount} byes`}.`
                                : 'Choose the participants in each opening match. Later rounds follow the bracket.'}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="grid min-w-0 gap-4">
                    {!confirmReplacement && (
                        <>
                            {division !== null && (
                                <div className="grid gap-2">
                                    <Label htmlFor="matchup-weight-class">
                                        Weight class
                                    </Label>
                                    <Select
                                        value={division}
                                        onValueChange={onDivisionChange}
                                    >
                                        <SelectTrigger
                                            id="matchup-weight-class"
                                            className="w-full sm:w-48"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {setups.map(
                                                (candidate) =>
                                                    candidate.division !==
                                                        null && (
                                                        <SelectItem
                                                            key={
                                                                candidate.division
                                                            }
                                                            value={
                                                                candidate.division
                                                            }
                                                        >
                                                            {candidate.division}
                                                        </SelectItem>
                                                    ),
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                            <div className="grid grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] items-center gap-2 px-3 text-xs font-medium text-muted-foreground">
                                <span>Home</span>
                                <span className="col-start-3">Away</span>
                            </div>
                            <ul className="max-h-[45dvh] space-y-2 overflow-y-auto pr-1">
                                {matchups.map((matchup, index) => (
                                    <li
                                        key={index}
                                        className="space-y-2 rounded-md border px-3 py-2"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs text-muted-foreground">
                                                {roundRobin
                                                    ? `Pairing ${index + 1}`
                                                    : `Match ${index + 1}`}
                                            </span>
                                            {roundRobin && (
                                                <Select
                                                    value={String(
                                                        matchup.round,
                                                    )}
                                                    onValueChange={(round) =>
                                                        updateMatchup(index, {
                                                            round: Number(
                                                                round,
                                                            ),
                                                        })
                                                    }
                                                >
                                                    <SelectTrigger
                                                        className="h-8 w-28"
                                                        aria-label={`Round for pairing ${index + 1}`}
                                                    >
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {Array.from(
                                                            {
                                                                length: setup.round_count,
                                                            },
                                                            (_, round) => (
                                                                <SelectItem
                                                                    key={
                                                                        round +
                                                                        1
                                                                    }
                                                                    value={String(
                                                                        round +
                                                                            1,
                                                                    )}
                                                                >
                                                                    Round{' '}
                                                                    {round + 1}
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            )}
                                        </div>
                                        <div className="grid grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] items-center gap-2">
                                            {renderParticipant(
                                                matchup,
                                                index,
                                                'home_team_id',
                                            )}
                                            {roundRobin ? (
                                                <Button
                                                    type="button"
                                                    size="icon"
                                                    variant="ghost"
                                                    className="size-8"
                                                    aria-label={`Swap home and away for pairing ${index + 1}`}
                                                    onClick={() =>
                                                        updateMatchup(index, {
                                                            home_team_id:
                                                                matchup.away_team_id,
                                                            away_team_id:
                                                                matchup.home_team_id,
                                                        })
                                                    }
                                                >
                                                    <ArrowLeftRight className="size-4" />
                                                </Button>
                                            ) : (
                                                <span className="text-center text-xs text-muted-foreground">
                                                    vs
                                                </span>
                                            )}
                                            {renderParticipant(
                                                matchup,
                                                index,
                                                'away_team_id',
                                            )}
                                        </div>
                                        <InputError
                                            message={
                                                conflicts.has(index)
                                                    ? 'A participant is already assigned to another match in this round.'
                                                    : (errors[
                                                          `matchups.${index}`
                                                      ] ??
                                                      errors[
                                                          `matchups.${index}.home_team_id`
                                                      ] ??
                                                      errors[
                                                          `matchups.${index}.away_team_id`
                                                      ] ??
                                                      errors[
                                                          `matchups.${index}.round`
                                                      ])
                                            }
                                        />
                                    </li>
                                ))}
                            </ul>
                            <InputError
                                role="alert"
                                message={
                                    errors.fixtures ??
                                    errors.matchups ??
                                    errors.fixture_revision ??
                                    errors.division ??
                                    errors.replace
                                }
                            />
                        </>
                    )}
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={form.processing}
                            onClick={
                                confirmReplacement
                                    ? () => setConfirmReplacement(false)
                                    : onClose
                            }
                        >
                            {confirmReplacement ? 'Back' : 'Cancel'}
                        </Button>
                        <Button
                            type="submit"
                            variant={
                                confirmReplacement ? 'destructive' : 'default'
                            }
                            disabled={
                                form.processing ||
                                incomplete ||
                                conflicts.size > 0
                            }
                        >
                            {form.processing
                                ? 'Saving…'
                                : confirmReplacement
                                  ? 'Replace matchups'
                                  : 'Save matchups'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
