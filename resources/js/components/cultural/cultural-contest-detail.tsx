import { Link } from '@inertiajs/react';
import { Clock, Info, MapPin, Medal, Trophy, Users } from 'lucide-react';
import { useMemo } from 'react';
import { departmentHex } from '@/components/cultural/department-hex';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { show as swissShow } from '@/routes/student/events/swiss';
import type { CulturalEntry, CulturalEventResource } from '@/types';

interface CulturalContestDetailProps {
    contest: CulturalEventResource;
}

const PODIUM_STYLES: Record<number, { label: string; className: string }> = {
    1: {
        label: 'Champion',
        className:
            'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    },
    2: {
        label: '1st Runner-up',
        className:
            'border-slate-400/40 bg-slate-400/10 text-slate-700 dark:text-slate-300',
    },
    3: {
        label: '2nd Runner-up',
        className:
            'border-orange-700/40 bg-orange-700/10 text-orange-800 dark:text-orange-400',
    },
};

function sortEntries(entries: CulturalEntry[]): CulturalEntry[] {
    return [...entries].sort(
        (first, second) =>
            (first.rank ?? Number.MAX_SAFE_INTEGER) -
                (second.rank ?? Number.MAX_SAFE_INTEGER) ||
            (first.entry_number ?? Number.MAX_SAFE_INTEGER) -
                (second.entry_number ?? Number.MAX_SAFE_INTEGER) ||
            first.department.localeCompare(second.department),
    );
}

function participantsLabel(
    participants: CulturalEventResource['participants'],
): string | null {
    if (!participants) {
        return null;
    }

    const parts = [
        participants.student
            ? `${participants.student} student${participants.student > 1 ? 's' : ''}`
            : null,
        participants.student_coach
            ? `${participants.student_coach} student coach${participants.student_coach > 1 ? 'es' : ''}`
            : null,
        participants.faculty_coach
            ? `${participants.faculty_coach} faculty coach${participants.faculty_coach > 1 ? 'es' : ''}`
            : null,
    ].filter(Boolean);

    return parts.length > 0 ? parts.join(' · ') : null;
}

export function CulturalContestDetail({ contest }: CulturalContestDetailProps) {
    const entries = useMemo(() => sortEntries(contest.entries ?? []), [contest.entries]);
    const podium = entries.filter((entry) => entry.rank != null && entry.rank <= 3);
    const isFinalized = Boolean(contest.is_finalized);
    const participants = participantsLabel(contest.participants);

    const infoRows = [
        contest.venue ? { label: 'Venue', value: contest.venue } : null,
        contest.schedule ? { label: 'Schedule', value: contest.schedule } : null,
        participants ? { label: 'Delegation per department', value: participants } : null,
        ...(contest.info ?? []),
    ].filter((row): row is { label: string; value: string } => row !== null);

    if (contest.competition_format === 'swiss' && contest.event_id && contest.id) {
        return <div className="space-y-4 rounded-xl border bg-card p-5"><h3 className="font-semibold">{contest.cultural_type} ? Campus Swiss</h3><p className="text-sm text-muted-foreground">{contest.swiss?.round_count} rounds ? Up to {contest.swiss?.max_players} players</p><p className="whitespace-pre-wrap text-sm">{contest.rules_guidelines}</p><Button asChild><Link href={swissShow([contest.event_id, contest.id])}>View published pairings and standings</Link></Button></div>;
    }

    if (contest.competition_format === 'swiss' && contest.event_id && contest.id) {
        return <div className="space-y-4 rounded-xl border bg-card p-5"><h3 className="font-semibold">{contest.cultural_type} ? Campus Swiss</h3><p className="text-sm text-muted-foreground">{contest.swiss?.round_count} rounds ? Up to {contest.swiss?.max_players} players</p><p className="whitespace-pre-wrap text-sm">{contest.rules_guidelines}</p><Button asChild><Link href={swissShow([contest.event_id, contest.id])}>View published pairings and standings</Link></Button></div>;
    }

    return (
        <div className="space-y-5 animate-in duration-300 fade-in">
            {isFinalized && podium.length > 0 && (
                <section className="space-y-2">
                    <h3 className="flex items-center gap-2 text-sm font-semibold">
                        <Trophy className="size-4 text-amber-500" />
                        Top finishers
                    </h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        {podium.map((entry) => {
                            const style = PODIUM_STYLES[entry.rank ?? 0];

                            return (
                                <div
                                    key={entry.id}
                                    className={cn('rounded-xl border p-4', style?.className)}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase">
                                            <Medal className="size-3.5" />
                                            {style?.label}
                                        </span>
                                        {entry.points != null && (
                                            <span className="text-xs font-black">+{entry.points} pts</span>
                                        )}
                                    </div>
                                    <div className="mt-2 flex items-center gap-2">
                                        <span
                                            className="size-2.5 shrink-0 rounded-full"
                                            style={{ backgroundColor: departmentHex(entry.department) }}
                                        />
                                        <span className="text-base font-black text-foreground">
                                            {entry.department}
                                        </span>
                                    </div>
                                    <p className="mt-1 truncate text-sm font-medium text-foreground">
                                        {entry.contestant_name}
                                    </p>
                                    {entry.final_score != null && (
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            Final score{' '}
                                            <span className="font-bold text-foreground tabular-nums">
                                                {entry.final_score.toFixed(2)}
                                            </span>
                                        </p>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}

            <Card className="border-border/70 shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between gap-2 p-4 pb-2 sm:p-5 sm:pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                        <Users className="size-4 text-primary" />
                        {isFinalized ? 'Official results' : 'Entries'}
                    </CardTitle>
                    {isFinalized ? (
                        <Badge className="gap-1 bg-emerald-600/90 text-[10px] text-white">
                            <Trophy className="size-2.5" />
                            Results posted
                        </Badge>
                    ) : (
                        <Badge variant="secondary" className="text-[10px] text-muted-foreground">
                            Awaiting results
                        </Badge>
                    )}
                </CardHeader>
                <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
                    {!isFinalized && (
                        <p className="mb-3 rounded-lg border border-dashed border-border/70 px-3 py-2 text-xs text-muted-foreground">
                            Results will appear here once the results of this contest are finalized.
                        </p>
                    )}

                    {entries.length === 0 ? (
                        <p className="py-6 text-center text-xs text-muted-foreground italic">
                            Entries are being prepared by college departments.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[460px] text-xs">
                                <thead>
                                    <tr className="border-b border-border/60 text-left text-[10px] tracking-wider text-muted-foreground uppercase">
                                        <th className="py-2 pr-2">{isFinalized ? 'Result' : '#'}</th>
                                        <th className="py-2 pr-2">Department</th>
                                        <th className="py-2 pr-2">Contestant</th>
                                        {isFinalized && (
                                            <>
                                                <th className="py-2 pr-2 text-right">Score</th>
                                                <th className="py-2 text-right">Points</th>
                                            </>
                                        )}
                                    </tr>
                                </thead>
                                <tbody>
                                    {entries.map((entry, index) => (
                                        <tr
                                            key={entry.id}
                                            className="border-b border-border/40 last:border-0"
                                        >
                                            <td className="py-2 pr-2 font-bold text-muted-foreground tabular-nums">
                                                {isFinalized
                                                    ? (entry.result_label ?? 'Participation')
                                                    : (entry.entry_number ?? index + 1)}
                                            </td>
                                            <td className="py-2 pr-2">
                                                <span className="flex items-center gap-2 font-semibold">
                                                    <span
                                                        className="size-2.5 shrink-0 rounded-full"
                                                        style={{ backgroundColor: departmentHex(entry.department) }}
                                                    />
                                                    {entry.department}
                                                </span>
                                            </td>
                                            <td className="py-2 pr-2">{entry.contestant_name}</td>
                                            {isFinalized && (
                                                <>
                                                    <td className="py-2 pr-2 text-right tabular-nums">
                                                        {entry.final_score != null
                                                            ? entry.final_score.toFixed(2)
                                                            : '—'}
                                                    </td>
                                                    <td className="py-2 text-right font-bold tabular-nums">
                                                        {entry.points != null ? `+${entry.points}` : '—'}
                                                    </td>
                                                </>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Card className="border-border/70 shadow-xs lg:col-span-2">
                    <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
                        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                            <Info className="size-4 text-primary" />
                            Contest information
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
                        {infoRows.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                                Details for this contest have not been published yet.
                            </p>
                        ) : (
                            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                                {infoRows.map((row) => (
                                    <div key={row.label} className="min-w-0">
                                        <dt className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                            {row.label === 'Venue' && <MapPin className="size-3" />}
                                            {row.label === 'Schedule' && <Clock className="size-3" />}
                                            {row.label}
                                        </dt>
                                        <dd className="mt-0.5 text-xs leading-relaxed text-foreground">
                                            {row.value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        )}
                    </CardContent>
                </Card>

                <Card className="border-border/70 shadow-xs">
                    <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
                        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                            <Medal className="size-4 text-amber-500" />
                            Points for departments
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
                        {(contest.points_table ?? []).length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                                No points are awarded for this contest.
                            </p>
                        ) : (
                            <ul className="divide-y divide-border/50 text-xs">
                                {(contest.points_table ?? []).map((row) => (
                                    <li
                                        key={row.label}
                                        className="flex items-center justify-between py-1.5"
                                    >
                                        <span className="text-muted-foreground">{row.label}</span>
                                        <span className="font-bold tabular-nums">{row.points} pts</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
