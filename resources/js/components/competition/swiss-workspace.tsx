import type { FormDataConvertible } from '@inertiajs/core';
import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';

import { CompetitionLiveRegion, useCompetitionEditor } from '@/components/competition/competition-live-region';
import { CompetitionResultsActions } from '@/components/competition/competition-results-actions';
import { GamesStartSummary } from '@/components/competition/games-start-summary';
import { SwissSettingsEditor } from '@/components/competition/swiss-settings-editor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    focusSwissError,
    moveSwissItem,
    swissResults,
    swissTieLabels,
} from '@/lib/swiss';
import type { SwissSettings } from '@/lib/swiss';
import { sports as organizationSports } from '@/routes/organization';
import * as routes from '@/routes/organization/events/swiss';
import * as sportRoutes from '@/routes/organization/events/tournament/swiss';
import { sports as studentSports } from '@/routes/student';
import type { RouteDefinition } from '@/wayfinder';

interface Player {
    id: number;
    student_id?: number;
    name: string;
    department: string;
    seed: number;
    withdrawn: boolean;
}
interface Standing extends Player {
    rank: number;
    tied: boolean;
    points: number;
    buchholz: number;
    sonneborn_berger: number;
    wins: number;
}
interface Pairing {
    id?: number;
    board?: number;
    white_player_id: number | null;
    black_player_id: number | null;
    bye_player_id: number | null;
    white_name?: string;
    black_name?: string;
    bye_name?: string;
    result?: string | null;
}
interface Round {
    id: number;
    number: number;
    status: string;
    pairings: Pairing[];
}
interface Audit {
    id: number;
    action: string;
    actor_name: string;
    reason: string | null;
    before: unknown;
    after: unknown;
    created_at: string;
}
export interface SwissWorkspaceProps {
    ownerType?: 'sport' | 'legacy_cultural';
    event: {
        id: number;
        title: string;
        competition_kind?: string | null;
        public_results_url?: string | null;
        games_start_date?: string | null;
        effective_games_start_date?: string | null;
    };
    category: { id: number; name: string; rules: string };
    tournament: {
        id: number;
        revision: number | null;
        status: string;
        locked: boolean;
        configuration: SwissSettings;
        completed_rounds: number;
        early_finish: boolean;
        finish_reason: string | null;
        players: Player[];
        standings: Standing[];
        rounds: Round[];
        tie_groups: number[][];
        tie_decisions: { player_ids: number[]; reason: string }[];
        audits: Audit[];
    };
    registrants?: { id: number; name: string; department: string }[];
    canManage?: boolean;
    organizer?: boolean;
}
type Mutation = (
    route: RouteDefinition<'post' | 'put' | 'patch' | 'delete'>,
    data?: Record<string, unknown>,
) => void;

function ResultEditor({
    pair,
    send,
    resultRoute,
    disabled,
}: {
    pair: Pairing;
    send: Mutation;
    resultRoute: (pairing: number) => RouteDefinition<'patch'>;
    disabled: boolean;
}) {
    const [result, setResult] = useState(pair.result ?? '');
    const [reason, setReason] = useState('');
    useCompetitionEditor(result !== (pair.result ?? '') || reason !== '');
    return (
        <div className="flex flex-wrap items-center gap-2">
            <select
                aria-label={'Result for board ' + pair.board}
                className="h-9 max-w-full rounded-md border bg-background px-2 text-sm"
                value={result}
                disabled={disabled}
                onChange={(e) => setResult(e.target.value)}
            >
                <option value="">Choose result</option>
                {Object.entries(swissResults)
                    .filter(([key]) => key !== 'bye')
                    .map(([key, label]) => (
                        <option key={key} value={key}>
                            {label}
                        </option>
                    ))}
            </select>
            {pair.result && (
                <Input
                    className="w-52"
                    aria-label={'Correction reason for board ' + pair.board}
                    placeholder="Reason for correction"
                    value={reason}
                    maxLength={5000}
                    disabled={disabled}
                    onChange={(e) => setReason(e.target.value)}
                />
            )}
            <Button
                size="sm"
                disabled={disabled || !result || result === pair.result}
                onClick={() =>
                    send(resultRoute(pair.id!), {
                        result,
                        reason: reason || null,
                    })
                }
            >
                Save result
            </Button>
        </div>
    );
}
/**
 * Present organizer mutations or a read-only public Swiss tournament workspace.
 *
 * Managed requests include the current revision; stale writes must reload rather
 * than replay against an unseen state. Publishing, results, ties and reopening
 * remain distinct server transitions. Dirty forms block automatic refresh.
 */
export function SwissWorkspace({
    event,
    category,
    tournament: t,
    registrants = [],
    canManage = false,
    organizer = false,
    ownerType = 'legacy_cultural',
}: SwissWorkspaceProps) {
    const [view, setView] = useState(organizer ? 'Players' : 'Rounds');
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [settings, setSettings] = useState(t.configuration);
    const [rules, setRules] = useState(category.rules);
    const [studentId, setStudentId] = useState('');
    const [reason, setReason] = useState('');
    const draft = t.rounds.find((r) => r.status === 'draft');
    const [manual, setManual] = useState<Pairing[]>(draft?.pairings ?? []);
    const [decisions, setDecisions] = useState(
        t.tie_groups.map(
            (ids) =>
                t.tie_decisions.find(
                    (d) =>
                        [...d.player_ids].sort().join() ===
                        [...ids].sort().join(),
                ) ?? { player_ids: ids, reason: '' },
        ),
    );
    const [revision, setRevision] = useState(t.revision);
    if (revision !== t.revision) {
        setRevision(t.revision);
        setSettings(t.configuration);
        setRules(category.rules);
        setManual(draft?.pairings ?? []);
        setDecisions(
            t.tie_groups.map(
                (ids) =>
                    t.tie_decisions.find(
                        (d) =>
                            [...d.player_ids].sort().join() ===
                            [...ids].sort().join(),
                    ) ?? { player_ids: ids, reason: '' },
            ),
        );
        setReason('');
    }
    const tournamentRoutes = ownerType === 'sport' ? sportRoutes : routes;
    const args = {
        event: event.id,
        culturalEvent: category.id,
        sportEvent: category.id,
    };
    const active = t.players.filter((p) => !p.withdrawn);
    const finalized = t.status === 'finalized';
    const sportRankings = organizer && ownerType === 'sport';
    const standingsTab = sportRankings ? 'Rankings' : 'Standings';
    const showRankingRows =
        !sportRankings ||
        finalized ||
        t.rounds.some((round) =>
            round.status !== 'draft' &&
            round.pairings.some((pairing) => Boolean(pairing.result) || pairing.bye_player_id !== null),
        );
    const disabled = busy || !canManage || finalized;
    // All managed operations carry the snapshot revision; do not silently retry stale mutations.
    const send: Mutation = (route, data = {}) => {
        setBusy(true);
        setErrors({});
        router.visit(route, {
            data: { ...data, revision: t.revision } as Record<
                string,
                FormDataConvertible
            >,
            preserveScroll: true,
            preserveState: true,
            onError: (errors) => {
                setErrors(errors);
                focusSwissError(errors);
            },
            onFinish: () => setBusy(false),
        });
    };
    const simplePairs = (pairs: Pairing[]) =>
        pairs.map((p) => ({
            white_player_id: p.white_player_id,
            black_player_id: p.black_player_id,
            bye_player_id: p.bye_player_id,
        }));
    const dirty =
        JSON.stringify(simplePairs(manual)) !==
        JSON.stringify(simplePairs(draft?.pairings ?? []));
    const playerSelect = (
        index: number,
        key: 'white_player_id' | 'black_player_id' | 'bye_player_id',
        label: string,
    ) => (
        <select
            aria-label={'Board ' + (index + 1) + ' ' + label}
            value={manual[index][key] ?? ''}
            disabled={
                disabled ||
                (key !== 'bye_player_id' && !!manual[index].bye_player_id)
            }
            className="h-9 min-w-0 rounded-md border bg-background px-2 text-sm"
            onChange={(e) =>
                setManual(
                    manual.map((p, i) =>
                        i !== index
                            ? p
                            : {
                                  ...p,
                                  [key]: e.target.value
                                      ? Number(e.target.value)
                                      : null,
                                  ...(key === 'bye_player_id' && e.target.value
                                      ? {
                                            white_player_id: null,
                                            black_player_id: null,
                                        }
                                      : {}),
                              },
                    ),
                )
            }
        >
            <option value="">{label}</option>
            {active.map((p) => (
                <option key={p.id} value={p.id}>
                    #{p.seed} {p.name}
                </option>
            ))}
        </select>
    );
    return (
        <CompetitionLiveRegion eventIds={[event.id]} only={['event', 'category', 'tournament', 'canManage', 'registrants']} blocked={organizer && (busy || dirty || JSON.stringify(settings) !== JSON.stringify(t.configuration) || rules !== category.rules || reason !== '' || studentId !== '' || JSON.stringify(decisions) !== JSON.stringify(t.tie_groups.map((ids) => t.tie_decisions.find((d) => [...d.player_ids].sort().join() === [...ids].sort().join()) ?? { player_ids: ids, reason: '' })))}>
        <div className="mx-auto w-full max-w-6xl space-y-6 p-4 pb-10 sm:p-6">
            <Head title={category.name + ' · Campus Swiss'} />
            <Link
                className="text-sm text-primary hover:underline"
                href={organizer ? organizationSports() : studentSports()}
            >
                ← {'Competition'}
            </Link>
            <header className="space-y-2">
                <p className="text-sm text-muted-foreground">{event.title}</p>
                {ownerType === 'sport' && <p className="text-xs text-muted-foreground"><GamesStartSummary event={event} /></p>}
                <h1 className="text-2xl font-bold">{category.name}</h1>
                {organizer && <CompetitionResultsActions url={event.public_results_url} />}
                <div className="flex flex-wrap gap-2 text-sm">
                    <span className="rounded-md bg-primary/10 px-2 py-1 text-primary">
                        Campus Swiss
                    </span>
                    <span className="rounded-md bg-muted px-2 py-1 capitalize">
                        {t.status}
                    </span>
                    <span className="self-center text-muted-foreground">
                        {t.completed_rounds} / {t.configuration.round_count}{' '}
                        rounds completed
                    </span>
                </div>
                {t.early_finish && (
                    <p className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                        Completed early — {t.completed_rounds} of{' '}
                        {t.configuration.round_count} rounds. {t.finish_reason}
                    </p>
                )}
                {organizer && !canManage && (
                    <p className="text-sm text-muted-foreground">
                        Tournament changes are unavailable.
                    </p>
                )}
            </header>
            {Object.keys(errors).length > 0 && (
                <div
                    id="swiss-errors"
                    tabIndex={-1}
                    role="alert"
                    className="space-y-1 rounded-lg border border-destructive/40 bg-destructive/5 p-4"
                >
                    {Object.entries(errors).map(([key, text]) => (
                        <p key={key} className="text-sm text-destructive">
                            {text}
                        </p>
                    ))}
                </div>
            )}
            <nav
                aria-label="Swiss competition views"
                className="flex gap-1 overflow-x-auto border-b"
            >
                {(organizer
                    ? ['Players', 'Rounds', standingsTab, 'Rules']
                    : ['Rounds', standingsTab, 'Rules']
                ).map((tab) => (
                    <Button
                        key={tab}
                        variant="ghost"
                        className={
                            view === tab
                                ? 'rounded-b-none border-b-2 border-primary bg-primary/10'
                                : ''
                        }
                        aria-current={view === tab ? 'page' : undefined}
                        onClick={() => setView(tab)}
                    >
                        {tab}
                    </Button>
                ))}
            </nav>
            {view === 'Players' && organizer && (
                <section className="space-y-4">
                    <div>
                        <h2 className="font-semibold">
                            Players and initial seed order
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Select confirmed event registrants. Multiple
                            students from the same department are allowed. Each
                            student can enter once in this category.
                        </p>
                    </div>
                    {!t.locked && (
                        <div className="flex flex-wrap gap-2">
                            <select
                                aria-label="Confirmed event registrant"
                                className="h-9 max-w-full min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"
                                disabled={disabled}
                                value={studentId}
                                onChange={(e) => setStudentId(e.target.value)}
                            >
                                <option value="">
                                    Select a confirmed registrant
                                </option>
                                {registrants
                                    .filter(
                                        (s) =>
                                            !t.players.some(
                                                (p) => p.student_id === s.id,
                                            ),
                                    )
                                    .map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name} · {s.department}
                                        </option>
                                    ))}
                            </select>
                            <Button
                                disabled={disabled || !studentId}
                                onClick={() =>
                                    send(tournamentRoutes.players(args), {
                                        student_id: Number(studentId),
                                    })
                                }
                            >
                                Add player
                            </Button>
                        </div>
                    )}
                    <p className="text-sm text-muted-foreground">
                        {t.players.length} / {t.configuration.max_players}{' '}
                        players.{' '}
                        {t.locked
                            ? 'Additions and seed changes are locked; withdraw players to retain their history.'
                            : 'Even rosters support up to N−1 rounds; odd rosters support up to N rounds with unique byes.'}
                    </p>
                    {t.players.length === 0 && (
                        <p className="rounded-lg border border-dashed p-6 text-center text-muted-foreground">
                            No players yet.
                        </p>
                    )}
                    {t.players.map((p, index) => (
                        <div
                            key={p.id}
                            className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3"
                        >
                            <span className="text-sm font-semibold text-primary">
                                #{p.seed}
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="font-medium">{p.name}</p>
                                <p className="text-xs text-muted-foreground">
                                    {p.department}
                                    {p.withdrawn ? ' · Withdrawn' : ''}
                                </p>
                            </div>
                            {!t.locked ? (
                                <div className="flex gap-1">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={disabled || index === 0}
                                        aria-label={'Move ' + p.name + ' up'}
                                        onClick={() =>
                                            send(tournamentRoutes.seeds(args), {
                                                player_ids: moveSwissItem(
                                                    t.players.map((p) => p.id),
                                                    index,
                                                    -1,
                                                ),
                                            })
                                        }
                                    >
                                        Up
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={
                                            disabled ||
                                            index === t.players.length - 1
                                        }
                                        aria-label={'Move ' + p.name + ' down'}
                                        onClick={() =>
                                            send(tournamentRoutes.seeds(args), {
                                                player_ids: moveSwissItem(
                                                    t.players.map((p) => p.id),
                                                    index,
                                                    1,
                                                ),
                                            })
                                        }
                                    >
                                        Down
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        disabled={disabled}
                                        onClick={() =>
                                            send(
                                                tournamentRoutes.remove({
                                                    ...args,
                                                    player: p.id,
                                                }),
                                            )
                                        }
                                    >
                                        Remove
                                    </Button>
                                </div>
                            ) : (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={disabled}
                                    onClick={() =>
                                        send(
                                            tournamentRoutes.withdraw({
                                                ...args,
                                                player: p.id,
                                            }),
                                            { withdrawn: !p.withdrawn },
                                        )
                                    }
                                >
                                    {p.withdrawn
                                        ? 'Restore player'
                                        : 'Withdraw'}
                                </Button>
                            )}
                        </div>
                    ))}
                </section>
            )}
            {view === 'Rounds' && (
                <section className="space-y-5">
                    {organizer && !finalized && (
                        <div className="space-y-3 rounded-xl border bg-card p-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h2 className="font-semibold">
                                    Pairing review
                                </h2>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        disabled={disabled}
                                        onClick={() =>
                                            send(tournamentRoutes.draft(args))
                                        }
                                    >
                                        Generate next round draft
                                    </Button>
                                    <Button
                                        variant="outline"
                                        disabled={disabled}
                                        onClick={() =>
                                            setManual(
                                                Array.from(
                                                    {
                                                        length: Math.ceil(
                                                            active.length / 2,
                                                        ),
                                                    },
                                                    () => ({
                                                        white_player_id: null,
                                                        black_player_id: null,
                                                        bye_player_id: null,
                                                    }),
                                                ),
                                            )
                                        }
                                    >
                                        Enter manual pairings
                                    </Button>
                                </div>
                            </div>
                            <p className="text-sm text-muted-foreground">
                                Resolve the previous round first. Generation
                                searches up to 100,000 states and never relaxes
                                opponent or bye constraints. Review and save
                                adjustments before publishing.
                            </p>
                            {manual.map((_, index) => (
                                <div
                                    key={index}
                                    className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[4rem_1fr_1fr_1fr]"
                                >
                                    <span className="self-center text-sm">
                                        #{index + 1}
                                    </span>
                                    {playerSelect(
                                        index,
                                        'white_player_id',
                                        'White',
                                    )}
                                    {playerSelect(
                                        index,
                                        'black_player_id',
                                        'Black',
                                    )}
                                    {playerSelect(
                                        index,
                                        'bye_player_id',
                                        'Pairing bye (optional)',
                                    )}
                                </div>
                            ))}
                            {manual.length > 0 && (
                                <Button
                                    variant="outline"
                                    disabled={disabled || !dirty}
                                    onClick={() =>
                                        send(tournamentRoutes.draft(args), {
                                            pairings: simplePairs(manual),
                                        })
                                    }
                                >
                                    Save pairing draft
                                </Button>
                            )}
                            {draft && (
                                <div className="flex flex-wrap items-center gap-3">
                                    <Button
                                        disabled={disabled || dirty}
                                        onClick={() =>
                                            send(
                                                tournamentRoutes.publish({
                                                    ...args,
                                                    round: draft.id,
                                                }),
                                            )
                                        }
                                    >
                                        Publish Round {draft.number}
                                    </Button>
                                    <p className="text-xs text-muted-foreground">
                                        Publishing freezes the roster and
                                        settings. Pairing byes receive their
                                        configured points automatically.
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                    {t.rounds.filter((r) => r.status !== 'draft').length ===
                        0 && (
                        <p className="rounded-lg border border-dashed p-6 text-muted-foreground">
                            No published rounds yet.
                        </p>
                    )}
                    {t.rounds
                        .filter((r) => r.status !== 'draft')
                        .map((round) => (
                            <article
                                key={round.id}
                                className="space-y-3 rounded-xl border bg-card p-4"
                            >
                                <div className="flex flex-wrap justify-between gap-2">
                                    <h2 className="font-semibold">
                                        Round {round.number}
                                    </h2>
                                    <span className="text-sm text-muted-foreground capitalize">
                                        {round.status}
                                    </span>
                                </div>
                                {t.configuration.round_schedule.find(
                                    (s) => s.number === round.number,
                                )?.scheduled_at && (
                                    <p className="text-sm text-muted-foreground">
                                        {new Date(
                                            t.configuration.round_schedule.find(
                                                (s) =>
                                                    s.number === round.number,
                                            )!.scheduled_at,
                                        ).toLocaleString()}{' '}
                                        ·{' '}
                                        {
                                            t.configuration.round_schedule.find(
                                                (s) =>
                                                    s.number === round.number,
                                            )?.venue
                                        }
                                    </p>
                                )}
                                {round.pairings.map((pair) => (
                                    <div
                                        key={pair.id}
                                        className="space-y-2 border-t pt-3"
                                    >
                                        <p className="text-sm">
                                            <span className="mr-2 text-muted-foreground">
                                                Board {pair.board}
                                            </span>
                                            {pair.bye_player_id
                                                ? pair.bye_name +
                                                  ' — Pairing bye'
                                                : pair.white_name +
                                                  ' (White) vs ' +
                                                  pair.black_name +
                                                  ' (Black)'}
                                        </p>
                                        <p className="text-sm font-medium text-primary">
                                            {pair.result
                                                ? swissResults[pair.result]
                                                : 'Awaiting result'}
                                        </p>
                                        {organizer && !pair.bye_player_id && (
                                            <ResultEditor
                                                key={
                                                    pair.id + '-' + pair.result
                                                }
                                                pair={pair}
                                                send={send}
                                                resultRoute={(pairing) =>
                                                    tournamentRoutes.result({
                                                        ...args,
                                                        pairing,
                                                    })
                                                }
                                                disabled={disabled}
                                            />
                                        )}
                                    </div>
                                ))}
                            </article>
                        ))}
                </section>
            )}
            {view === standingsTab && (
                <section className="space-y-5">
                    {sportRankings && showRankingRows && (
                        <p className="text-sm font-medium text-muted-foreground">
                            {finalized ? 'Final rankings' : 'Provisional rankings'}
                        </p>
                    )}
                    <div className="overflow-x-auto rounded-xl border">
                        <table className="w-full text-left text-sm">
                            <caption className="sr-only">
                                Campus Swiss {standingsTab.toLowerCase()}
                            </caption>
                            <thead className="bg-muted">
                                <tr>
                                    {[
                                        'Rank',
                                        'Player',
                                        'Points',
                                        ...t.configuration.tie_breakers.map(
                                            (key) => swissTieLabels[key],
                                        ),
                                    ].map((label) => (
                                        <th
                                            key={label}
                                            className="p-3 whitespace-nowrap"
                                        >
                                            {label}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {!showRankingRows && (
                                    <tr className="border-t">
                                        <td colSpan={3 + t.configuration.tie_breakers.length} className="p-6 text-center text-muted-foreground">
                                            Rankings will appear after results are recorded.
                                        </td>
                                    </tr>
                                )}
                                {showRankingRows && t.standings.map((row) => (
                                    <tr key={row.id} className="border-t">
                                        <td className="p-3">
                                            {row.rank}
                                            {row.tied ? ' =' : ''}
                                        </td>
                                        <td className="p-3">
                                            <p className="font-medium">
                                                {row.name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                #{row.seed} · {row.department}
                                                {row.withdrawn
                                                    ? ' · Withdrawn'
                                                    : ''}
                                            </p>
                                        </td>
                                        <td className="p-3 font-semibold">
                                            {row.points}
                                        </td>
                                        {t.configuration.tie_breakers.map(
                                            (key) => (
                                                <td key={key} className="p-3">
                                                    {
                                                        row[
                                                            key as
                                                                | 'buchholz'
                                                                | 'sonneborn_berger'
                                                                | 'wins'
                                                        ]
                                                    }
                                                </td>
                                            ),
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p className="text-sm text-muted-foreground">
                        “=” indicates an unresolved final tie. Seed order only
                        stabilizes the display; it does not decide final
                        placing.
                    </p>
                    {organizer && !finalized && decisions.length > 0 && (
                        <div className="space-y-4 rounded-xl border bg-card p-4">
                            <h2 className="font-semibold">
                                Organizer tie decisions
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Arrange each tied group in final placing order
                                and record a reason. Save every group before
                                finalization.
                            </p>
                            {decisions.map((decision, group) => (
                                <div
                                    key={group}
                                    className="space-y-2 rounded-lg border p-3"
                                >
                                    {decision.player_ids.map((id, index) => (
                                        <div
                                            key={id}
                                            className="flex items-center gap-2"
                                        >
                                            <span className="flex-1 text-sm">
                                                {index + 1}.{' '}
                                                {
                                                    t.standings.find(
                                                        (p) => p.id === id,
                                                    )?.name
                                                }
                                            </span>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                disabled={
                                                    disabled || index === 0
                                                }
                                                onClick={() =>
                                                    setDecisions(
                                                        decisions.map((v, i) =>
                                                            i === group
                                                                ? {
                                                                      ...v,
                                                                      player_ids:
                                                                          moveSwissItem(
                                                                              v.player_ids,
                                                                              index,
                                                                              -1,
                                                                          ),
                                                                  }
                                                                : v,
                                                        ),
                                                    )
                                                }
                                            >
                                                Up
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                disabled={
                                                    disabled ||
                                                    index ===
                                                        decision.player_ids
                                                            .length -
                                                            1
                                                }
                                                onClick={() =>
                                                    setDecisions(
                                                        decisions.map((v, i) =>
                                                            i === group
                                                                ? {
                                                                      ...v,
                                                                      player_ids:
                                                                          moveSwissItem(
                                                                              v.player_ids,
                                                                              index,
                                                                              1,
                                                                          ),
                                                                  }
                                                                : v,
                                                        ),
                                                    )
                                                }
                                            >
                                                Down
                                            </Button>
                                        </div>
                                    ))}
                                    <Input
                                        aria-label={
                                            'Reason for tied group ' +
                                            (group + 1)
                                        }
                                        placeholder="Reason for this placing order"
                                        value={decision.reason}
                                        maxLength={5000}
                                        disabled={disabled}
                                        onChange={(e) =>
                                            setDecisions(
                                                decisions.map((v, i) =>
                                                    i === group
                                                        ? {
                                                              ...v,
                                                              reason: e.target
                                                                  .value,
                                                          }
                                                        : v,
                                                ),
                                            )
                                        }
                                    />
                                </div>
                            ))}
                            <Button
                                disabled={
                                    disabled ||
                                    decisions.some(
                                        (d) => d.reason.trim().length < 5,
                                    )
                                }
                                onClick={() =>
                                    send(tournamentRoutes.ties(args), {
                                        decisions,
                                    })
                                }
                            >
                                Save tie decisions
                            </Button>
                        </div>
                    )}
                    {organizer && (
                        <div className="space-y-3 rounded-xl border bg-card p-4">
                            <h2 className="font-semibold">
                                {finalized
                                    ? 'Reopen tournament'
                                    : 'Finalize tournament'}
                            </h2>
                            <Label htmlFor="finish-reason">
                                {finalized
                                    ? 'Reopening reason (required)'
                                    : 'Early completion reason (required when ending before the planned rounds)'}
                            </Label>
                            <Textarea
                                id="finish-reason"
                                name="reason"
                                value={reason}
                                maxLength={5000}
                                disabled={busy || !canManage}
                                onChange={(e) => setReason(e.target.value)}
                            />
                            <Button
                                disabled={
                                    busy ||
                                    !canManage ||
                                    (finalized && reason.trim().length < 5)
                                }
                                onClick={() =>
                                    send(
                                        finalized
                                            ? tournamentRoutes.reopen(args)
                                            : tournamentRoutes.finalize(args),
                                        { reason: reason || null },
                                    )
                                }
                            >
                                {finalized
                                    ? 'Reopen with audit record'
                                    : 'Finalize standings'}
                            </Button>
                        </div>
                    )}
                </section>
            )}
            {view === 'Rules' && (
                <section className="space-y-5">
                    {organizer ? (
                        <fieldset
                            disabled={disabled}
                            className="space-y-5 rounded-xl border bg-card p-4"
                        >
                            <SwissSettingsEditor
                                value={settings}
                                onChange={setSettings}
                                locked={t.locked}
                                errors={errors}
                            />
                            <div className="space-y-2">
                                <Label htmlFor="rules_guidelines">
                                    Written rules
                                </Label>
                                <Textarea
                                    id="rules_guidelines"
                                    name="rules_guidelines"
                                    rows={8}
                                    maxLength={10000}
                                    value={rules}
                                    onChange={(e) => setRules(e.target.value)}
                                />
                            </div>
                            <Button
                                disabled={disabled}
                                onClick={() =>
                                    send(tournamentRoutes.configuration(args), {
                                        swiss: settings,
                                        rules_guidelines: rules,
                                    })
                                }
                            >
                                Save rules and settings
                            </Button>
                        </fieldset>
                    ) : (
                        <article className="space-y-4 rounded-xl border bg-card p-5">
                            <h2 className="font-semibold">
                                Rules and settings
                            </h2>
                            <p className="text-sm leading-relaxed whitespace-pre-wrap">
                                {rules}
                            </p>
                            <p className="text-sm">
                                {t.configuration.round_count} rounds · Up to{' '}
                                {t.configuration.max_players} players · Win{' '}
                                {t.configuration.win_points} / Draw{' '}
                                {t.configuration.draw_points} / Loss{' '}
                                {t.configuration.loss_points} / Bye{' '}
                                {t.configuration.bye_points}
                            </p>
                            <p className="text-sm">
                                {t.configuration.time_control ||
                                    'No time control description provided.'}
                            </p>
                            <p className="text-sm">
                                Tie-break order:{' '}
                                {t.configuration.tie_breakers
                                    .map((k) => swissTieLabels[k])
                                    .join(' → ') || 'Total points only'}
                            </p>
                        </article>
                    )}
                    <p className="text-sm leading-relaxed text-muted-foreground">
                        Campus Swiss is a campus tournament format. Buchholz
                        sums assigned opponents’ scores. Sonneborn–Berger sums
                        opponents’ scores multiplied by points earned against
                        them. Byes contribute zero to both. Match wins include
                        wins by forfeit, excluding pairing byes. Gameplay and
                        chess clocks are handled outside EventHub.
                    </p>
                    {organizer && (
                        <details className="rounded-xl border bg-card p-4">
                            <summary className="cursor-pointer font-semibold">
                                Internal audit history
                            </summary>
                            <div className="mt-3 space-y-3">
                                {t.audits.map((audit) => (
                                    <details
                                        key={audit.id}
                                        className="rounded-lg border p-3 text-sm"
                                    >
                                        <summary className="cursor-pointer">
                                            {audit.action.replaceAll('_', ' ')}{' '}
                                            · {audit.actor_name} ·{' '}
                                            {new Date(
                                                audit.created_at,
                                            ).toLocaleString()}
                                        </summary>
                                        {audit.reason && (
                                            <p className="mt-2">
                                                {audit.reason}
                                            </p>
                                        )}
                                        <pre className="mt-2 overflow-x-auto text-xs whitespace-pre-wrap">
                                            {JSON.stringify(
                                                {
                                                    before: audit.before,
                                                    after: audit.after,
                                                },
                                                null,
                                                2,
                                            )}
                                        </pre>
                                    </details>
                                ))}
                            </div>
                        </details>
                    )}
                </section>
            )}
        </div>
        </CompetitionLiveRegion>
    );
}
