import {
    ChevronRight,
    Clock,
    MapPin,
    Medal,
    Search,
    Sparkles,
    Trophy,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { departmentHex } from '@/components/cultural/department-hex';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { CulturalEventResource, CulturalStandings } from '@/types';

type StatusFilter = 'all' | 'final' | 'pending';

interface CulturalSectionProps {
    contests: CulturalEventResource[];
    standings?: CulturalStandings;
    officialTally?: ReactNode;
    onSelectContest: (contestId: number) => void;
}

export function CulturalSection({
    contests,
    standings,
    officialTally,
    onSelectContest,
}: CulturalSectionProps) {
    const [category, setCategory] = useState<string>('all');
    const [status, setStatus] = useState<StatusFilter>('all');
    const [search, setSearch] = useState('');

    const categories = useMemo(
        () =>
            Array.from(
                new Set(
                    contests
                        .map((contest) => contest.category)
                        .filter((value): value is string => Boolean(value)),
                ),
            ),
        [contests],
    );

    const finalizedCount = contests.filter((contest) => contest.is_finalized).length;
    const entryCount = contests.reduce(
        (total, contest) => total + (contest.entries?.length ?? 0),
        0,
    );

    const filteredContests = useMemo(
        () =>
            contests.filter((contest) => {
                if (category !== 'all' && contest.category !== category) {
                    return false;
                }
                if (status === 'final' && !contest.is_finalized) {
                    return false;
                }
                if (status === 'pending' && contest.is_finalized) {
                    return false;
                }

                return (
                    search.trim() === '' ||
                    contest.cultural_type
                        .toLowerCase()
                        .includes(search.trim().toLowerCase())
                );
            }),
        [contests, category, status, search],
    );

    const rankedDepartments = (standings?.departments ?? []).filter(
        (department) => department.contests_entered > 0,
    );

    return (
        <div className="space-y-6 animate-in duration-300 fade-in">
            <div className="grid grid-cols-3 gap-3">
                {[
                    { label: 'Contests', value: contests.length, icon: Sparkles },
                    {
                        label: 'Results posted',
                        value: `${finalizedCount}/${contests.length}`,
                        icon: Trophy,
                    },
                    { label: 'Entries', value: entryCount, icon: Users },
                ].map((stat) => (
                    <Card key={stat.label} className="border-border/70 bg-card/60 shadow-xs">
                        <CardContent className="flex items-center gap-3 p-4">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                                <stat.icon className="size-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-muted-foreground">
                                    {stat.label}
                                </p>
                                <p className="text-lg font-bold">{stat.value}</p>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {officialTally ? (
                <section id="official-tally" className="scroll-mt-24">
                    {officialTally}
                </section>
            ) : (
            <section
                id="cultural-tally"
                className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5"
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-semibold">
                        <Medal className="size-4 text-amber-500" />
                        Cultural department tally
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary" className="text-[10px]">
                            {standings?.overall_scoring_mode === 'medals'
                                ? 'Ranked by Medals'
                                : 'Ranked by Placement Points'}
                        </Badge>
                        {standings?.is_partial && finalizedCount > 0 && (
                            <Badge variant="outline" className="text-[10px]">
                                Partial · {finalizedCount} of {contests.length} contests
                            </Badge>
                        )}
                    </div>
                </div>

                {finalizedCount === 0 ? (
                    <p className="rounded-xl border border-dashed border-border/70 px-4 py-6 text-center text-xs text-muted-foreground">
                        The department tally appears once contest results are posted.
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[420px] text-xs">
                            <thead>
                                <tr className="border-b border-border/60 text-left text-[10px] tracking-wider text-muted-foreground uppercase">
                                    <th className="w-10 py-2 pr-2">#</th>
                                    <th className="py-2 pr-2">Department</th>
                                    <th className="py-2 pr-2 text-center">🥇</th>
                                    <th className="py-2 pr-2 text-center">🥈</th>
                                    <th className="py-2 pr-2 text-center">🥉</th>
                                    <th className="py-2 text-right">Points</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rankedDepartments.map((department) => (
                                    <tr
                                        key={department.department_code}
                                        className="border-b border-border/40 last:border-0"
                                    >
                                        <td className="py-2 pr-2 font-bold text-muted-foreground tabular-nums">
                                            {department.rank}
                                        </td>
                                        <td className="py-2 pr-2">
                                            <span className="flex items-center gap-2 font-semibold">
                                                <span
                                                    className="size-2.5 shrink-0 rounded-full"
                                                    style={{
                                                        backgroundColor:
                                                            department.accent_color ??
                                                            departmentHex(department.department_code),
                                                    }}
                                                />
                                                {department.department_code}
                                                {department.team_name !== department.department_code && (
                                                    <span className="hidden truncate font-normal text-muted-foreground sm:inline">
                                                        {department.team_name}
                                                    </span>
                                                )}
                                            </span>
                                        </td>
                                        <td className="py-2 pr-2 text-center tabular-nums">
                                            {department.gold_medals}
                                        </td>
                                        <td className="py-2 pr-2 text-center tabular-nums">
                                            {department.silver_medals}
                                        </td>
                                        <td className="py-2 pr-2 text-center tabular-nums">
                                            {department.bronze_medals}
                                        </td>
                                        <td className="py-2 text-right font-black tabular-nums">
                                            {department.points}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
            )}

            <section className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/60 p-1 text-xs font-medium">
                        {['all', ...categories].map((value) => (
                            <button
                                key={value}
                                type="button"
                                onClick={() => setCategory(value)}
                                className={cn(
                                    'cursor-pointer rounded-lg px-2.5 py-1 transition-all',
                                    category === value
                                        ? 'bg-background font-semibold text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {value === 'all' ? 'All categories' : value}
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 rounded-xl bg-muted/60 p-1 text-xs font-medium">
                            {(
                                [
                                    { id: 'all', label: 'All' },
                                    { id: 'final', label: 'Results posted' },
                                    { id: 'pending', label: 'Awaiting results' },
                                ] as const
                            ).map((option) => (
                                <button
                                    key={option.id}
                                    type="button"
                                    onClick={() => setStatus(option.id)}
                                    className={cn(
                                        'cursor-pointer rounded-lg px-2.5 py-1 transition-all',
                                        status === option.id
                                            ? 'bg-background font-semibold text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>
                        <div className="relative w-full sm:w-52">
                            <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                type="search"
                                placeholder="Search contests..."
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                className="h-8 rounded-lg pl-8 text-xs"
                            />
                        </div>
                    </div>
                </div>

                {filteredContests.length === 0 ? (
                    <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
                        <Sparkles className="mx-auto mb-2 size-8 text-muted-foreground/40" />
                        <p className="text-sm font-medium">No contests match your filters</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                        {filteredContests.map((contest) => {
                            const entries = contest.entries ?? [];
                            const champion = entries.find((entry) => entry.rank === 1);

                            return (
                                <Card
                                    key={contest.id}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => contest.id && onSelectContest(contest.id)}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter' || event.key === ' ') {
                                            event.preventDefault();
                                            if (contest.id) {
                                                onSelectContest(contest.id);
                                            }
                                        }
                                    }}
                                    className="group min-w-0 cursor-pointer border-border/70 bg-card/80 shadow-xs transition-all select-none hover:border-purple-500/50 hover:bg-card hover:shadow-md active:scale-[0.99]"
                                >
                                    <CardContent className="flex h-full flex-col justify-between space-y-3 p-4 sm:p-5">
                                        <div className="min-w-0 space-y-2">
                                            <div className="flex items-center justify-between gap-2">
                                                <Badge
                                                    variant="outline"
                                                    className="border-purple-500/30 bg-purple-500/10 text-[10px] font-bold tracking-wider text-purple-600 uppercase dark:text-purple-400"
                                                >
                                                    {contest.category ?? 'Cultural'}
                                                </Badge>
                                                {contest.is_finalized ? (
                                                    <Badge className="gap-1 bg-emerald-600/90 text-[10px] text-white">
                                                        <Trophy className="size-2.5" />
                                                        Results posted
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="secondary" className="text-[10px] text-muted-foreground">
                                                        Awaiting results
                                                    </Badge>
                                                )}
                                            </div>

                                            <h4 className="truncate text-sm font-bold transition-colors group-hover:text-primary">
                                                {contest.cultural_type}
                                            </h4>

                                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                                <span className="flex items-center gap-1">
                                                    <Users className="size-3" />
                                                    {entries.length}{' '}
                                                    {entries.length === 1 ? 'entry' : 'entries'}
                                                </span>
                                                {contest.venue && (
                                                    <span className="flex min-w-0 items-center gap-1">
                                                        <MapPin className="size-3 shrink-0" />
                                                        <span className="truncate">{contest.venue}</span>
                                                    </span>
                                                )}
                                                {contest.schedule && (
                                                    <span className="flex min-w-0 items-center gap-1">
                                                        <Clock className="size-3 shrink-0" />
                                                        <span className="truncate">{contest.schedule}</span>
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-3 text-xs">
                                            {champion ? (
                                                <span className="flex min-w-0 items-center gap-1.5">
                                                    <span
                                                        className="size-2 shrink-0 rounded-full"
                                                        style={{ backgroundColor: departmentHex(champion.department) }}
                                                    />
                                                    <span className="font-bold">{champion.department}</span>
                                                    <span className="truncate text-muted-foreground">
                                                        {champion.contestant_name}
                                                    </span>
                                                    {champion.points != null && (
                                                        <span className="shrink-0 font-semibold text-amber-600 dark:text-amber-400">
                                                            +{champion.points} pts
                                                        </span>
                                                    )}
                                                </span>
                                            ) : (
                                                <span className="text-muted-foreground">
                                                    {entries.length > 0
                                                        ? 'Champion to be announced'
                                                        : 'Entries are being prepared'}
                                                </span>
                                            )}
                                            <ChevronRight className="size-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}
