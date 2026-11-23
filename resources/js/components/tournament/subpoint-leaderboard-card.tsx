import React from 'react';
import { Award, Flame, Info, Medal, Scale, Trophy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

import { placementPointsSummary } from '@/lib/placement-points';

export interface SubpointDepartmentRow {
    team_id: number;
    team_name: string;
    department_code: string;
    department_name: string;
    subpoints: number;
    rank: number;
    general_points: number;
    division_points: Record<string, number>;
    gold: number;
    silver: number;
    bronze: number;
    competed?: boolean;
    is_tied?: boolean;
    playoff_required?: boolean;
}

export interface SubpointPlacing {
    result_id?: number;
    place: number | null;
    status?: 'finished' | 'dnf' | 'nm' | 'dns';
    mark?: number | null;
    athlete: string | null;
    department_code: string;
    team_name: string;
    points: number;
}

export interface SubpointStandingsData {
    tier_points?: import('@/lib/placement-points').PlacementPoints;
    is_subpoint_sport: boolean;
    is_athletics?: boolean;
    is_partial?: boolean;
    recorded_disciplines?: string[];
    missing_core_disciplines?: string[];
    divisions: string[];
    division_results: Record<
        string,
        {
            first_team_id: number | null;
            second_team_id: number | null;
            third_team_id: number | null;
            points: Record<number, number>;
            placings?: SubpointPlacing[];
        }
    >;
    department_totals: SubpointDepartmentRow[];
    placements: Record<number, number>;
}

interface SubpointLeaderboardCardProps {
    sportType: string;
    subpointStandings?: SubpointStandingsData | null;
    standings?: SubpointStandingsData | null;
    onSelectDivision?: (division: string) => void;
}

export function SubpointLeaderboardCard({
    sportType,
    subpointStandings,
    standings,
    onSelectDivision,
}: SubpointLeaderboardCardProps) {
    const data = subpointStandings ?? standings;
    const divisions = data?.divisions ?? [];
    const departments = data?.department_totals ?? [];
    const divisionResults = data?.division_results ?? {};
    const generalPoints = data?.tier_points;
    const isAthletics = sportType?.toLowerCase().includes('athletics');

    return (
        <div className="space-y-6">
            {/* Header Banner */}
            <div className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-5">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <Scale className="size-5 text-primary" />
                            <h3 className="text-lg font-bold tracking-tight">
                                Official Sub-Point Championship Standings
                            </h3>
                            <Badge variant="outline" className="text-xs bg-background/80">
                                Proposal Page 11, Item 10
                            </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed max-w-3xl">
                            {isAthletics
                                ? 'Every athlete scores for their department: individual events award 5, 4, 3 and 1 pt for competing; relays award 10, 8, 6 and 2 pts for competing. Unplayed events earn nothing and a tie is settled by a playoff. The department with the most total sub-points wins the event and receives the configured General Points.'
                                : 'Each weight division awards 5 (Gold), 4 (Silver), 3 (Bronze), and 1 (Participation) sub-points. The department with the most total sub-points wins the event and receives the configured General Points.'}
                            {generalPoints && (
                                <span className="mt-1 block">
                                    {placementPointsSummary(generalPoints)}
                                </span>
                            )}
                        </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                        <div className="flex flex-col items-end rounded-xl border border-border/60 bg-background/80 px-4 py-2">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                                Champion placement points
                            </span>
                            <span className="text-lg font-black text-primary">
                                {generalPoints?.champion ?? 25} champion pts
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Department Leaderboard Table */}
            <Card className="overflow-hidden border-border/80 shadow-sm">
                <CardHeader className="border-b bg-muted/20 pb-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle className="text-base font-bold flex items-center gap-2">
                                <Trophy className="size-4 text-amber-500" />
                                Department Sub-Points &amp; Projected General Points
                            </CardTitle>
                            <CardDescription className="text-xs">
                                Real-time aggregate across all {divisions.length} official {isAthletics ? 'disciplines' : 'weight divisions'}.
                                {data?.is_partial && ' Partial standing: some events have no results yet.'}
                            </CardDescription>
                        </div>
                        <Badge variant="secondary" className="font-mono text-xs">
                            {departments.length} Departments Competing
                        </Badge>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/30">
                                    <TableHead className="w-16 text-center">Rank</TableHead>
                                    <TableHead className="min-w-[180px]">Department</TableHead>
                                    <TableHead className="text-center w-28">Medals</TableHead>
                                    <TableHead className="text-center w-28 font-bold text-foreground">
                                        Total Sub-Pts
                                    </TableHead>
                                    <TableHead className="text-center w-36 font-bold text-primary">
                                        General Pts (Tier 25)
                                    </TableHead>
                                    <TableHead className="min-w-[240px]">Divisions Breakdown</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {departments.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                                            No department results recorded yet. Generate fixtures and record match scores to see rankings.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    departments.map((dept) => {
                                        const isChampion = dept.rank === 1 && dept.subpoints > 0;
                                        const isPodium = dept.rank <= 3 && dept.subpoints > 0;

                                        return (
                                            <TableRow
                                                key={dept.team_id}
                                                className={isChampion ? 'bg-amber-500/5 hover:bg-amber-500/10' : undefined}
                                            >
                                                <TableCell className="text-center font-bold">
                                                    {isChampion ? (
                                                        <span className="inline-flex items-center justify-center size-7 rounded-full bg-amber-500 text-amber-950 font-black text-xs shadow-sm">
                                                            1
                                                        </span>
                                                    ) : dept.rank === 2 && dept.subpoints > 0 ? (
                                                        <span className="inline-flex items-center justify-center size-7 rounded-full bg-slate-300 dark:bg-slate-700 font-bold text-xs">
                                                            2
                                                        </span>
                                                    ) : dept.rank === 3 && dept.subpoints > 0 ? (
                                                        <span className="inline-flex items-center justify-center size-7 rounded-full bg-amber-700/60 text-amber-100 font-bold text-xs">
                                                            3
                                                        </span>
                                                    ) : (
                                                        <span className="text-sm text-muted-foreground">{dept.rank}</span>
                                                    )}
                                                </TableCell>

                                                <TableCell>
                                                    <div className="space-y-0.5">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-bold text-sm text-foreground">
                                                                {dept.team_name}
                                                            </span>
                                                            <Badge variant="outline" className="text-[10px] uppercase font-mono px-1.5 py-0">
                                                                {dept.department_code}
                                                            </Badge>
                                                        </div>
                                                        <p className="text-xs text-muted-foreground truncate max-w-[220px]">
                                                            {dept.department_name}
                                                        </p>
                                                    </div>
                                                </TableCell>

                                                <TableCell className="text-center">
                                                    <div className="flex items-center justify-center gap-1.5 text-xs font-mono">
                                                        <span title="Gold medals" className="inline-flex items-center text-amber-500 font-bold">
                                                            🥇{dept.gold}
                                                        </span>
                                                        <span title="Silver medals" className="inline-flex items-center text-slate-400 font-bold">
                                                            🥈{dept.silver}
                                                        </span>
                                                        <span title="Bronze medals" className="inline-flex items-center text-amber-700 font-bold">
                                                            🥉{dept.bronze}
                                                        </span>
                                                    </div>
                                                </TableCell>

                                                <TableCell className="text-center">
                                                    <span className="text-base font-black tracking-tight text-foreground">
                                                        {dept.subpoints}
                                                    </span>
                                                    <span className="text-[10px] text-muted-foreground block">
                                                        sub-points
                                                    </span>
                                                </TableCell>

                                                <TableCell className="text-center">
                                                    <div className="inline-flex flex-col items-center">
                                                        {dept.playoff_required && (
                                                            <span className="mb-0.5 text-[10px] font-semibold text-amber-600">
                                                                Tie · playoff needed
                                                            </span>
                                                        )}
                                                        <Badge
                                                            className={`font-black text-xs px-2.5 py-0.5 ${
                                                                isChampion
                                                                    ? 'bg-amber-500 text-amber-950 hover:bg-amber-500'
                                                                    : isPodium
                                                                      ? 'bg-primary text-primary-foreground'
                                                                      : 'bg-muted text-muted-foreground hover:bg-muted'
                                                            }`}
                                                        >
                                                            +{dept.general_points} pts
                                                        </Badge>
                                                        <span className="text-[10px] text-muted-foreground mt-0.5">
                                                            {dept.competed === false
                                                                ? 'Did not compete'
                                                                : dept.rank === 1
                                                                  ? 'Champion'
                                                                  : dept.rank === 2
                                                                    ? '1st Runner-Up'
                                                                    : dept.rank === 3
                                                                      ? '2nd Runner-Up'
                                                                      : 'Participation'}
                                                        </span>
                                                    </div>
                                                </TableCell>

                                                <TableCell>
                                                    <div className="flex flex-wrap gap-1 max-w-sm">
                                                        {divisions.map((div) => {
                                                            const pts = dept.division_points[div] ?? 0;
                                                            if (pts === 0) return null;

                                                            return (
                                                                <button
                                                                    key={div}
                                                                    type="button"
                                                                    onClick={() => onSelectDivision?.(div)}
                                                                    className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border transition-colors ${
                                                                        pts >= 5
                                                                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25'
                                                                            : pts === 4
                                                                              ? 'bg-slate-400/15 border-slate-400/40 text-slate-700 dark:text-slate-300 hover:bg-slate-400/25'
                                                                              : 'bg-muted border-border/80 text-muted-foreground hover:bg-muted/80'
                                                                    }`}
                                                                    title={`${div}: ${pts} sub-points`}
                                                                >
                                                                    <span>{div}:</span>
                                                                    <span>+{pts}</span>
                                                                </button>
                                                            );
                                                        })}
                                                        {Object.keys(dept.division_points).length === 0 && (
                                                            <span className="text-xs text-muted-foreground italic">
                                                                No division matches completed
                                                            </span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            {/* Division-by-Division Category Winners Summary */}
            <Card className="border-border/80">
                <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                        <Award className="size-4 text-primary" />
                        {isAthletics ? 'Disciplines Podium Winners' : 'Weight Divisions Podium Winners'}
                    </CardTitle>
                    <CardDescription className="text-xs">
                        {isAthletics
                            ? 'Click on any event to record or edit its results.'
                            : 'Click on any category to filter the tournament bracket and schedule.'}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        {divisions.map((div) => {
                            const res = divisionResults[div];
                            const firstTeam = departments.find((d) => d.team_id === res?.first_team_id);
                            const secondTeam = departments.find((d) => d.team_id === res?.second_team_id);
                            const thirdTeam = departments.find((d) => d.team_id === res?.third_team_id);

                            return (
                                <button
                                    key={div}
                                    type="button"
                                    onClick={() => onSelectDivision?.(div)}
                                    className="flex flex-col text-left p-3 rounded-xl border border-border/70 bg-card hover:border-primary hover:bg-muted/30 transition-all text-xs space-y-1.5 shadow-2xs"
                                >
                                    <div className="flex items-center justify-between w-full border-b border-border/50 pb-1">
                                        <span className="font-bold text-foreground truncate">{div}</span>
                                        <Badge variant="outline" className="text-[10px] font-mono px-1">
                                            {firstTeam ? 'Completed' : isAthletics ? 'Unplayed' : 'Pending'}
                                        </Badge>
                                    </div>
                                    {(res?.placings ?? []).some((p) => (p.status ?? 'finished') === 'finished' && p.place !== null && p.place <= 3) ? (
                                        <div className="space-y-0.5 pt-0.5">
                                            {(res?.placings ?? [])
                                                .filter((p) => (p.status ?? 'finished') === 'finished' && p.place !== null && p.place <= 3)
                                                .map((p) => (
                                                    <div key={p.result_id ?? `${div}-${p.place}-${p.department_code}`} className="flex items-center justify-between gap-2 text-muted-foreground">
                                                        <span>{p.place === 1 ? '🥇' : p.place === 2 ? '🥈' : '🥉'}</span>
                                                        <span className="truncate font-semibold text-foreground">
                                                            {p.athlete ?? p.team_name}{' '}
                                                            <span className="font-mono text-[10px] font-normal text-muted-foreground">
                                                                {p.department_code}
                                                            </span>
                                                        </span>
                                                    </div>
                                                ))}
                                        </div>
                                    ) : (
                                    <div className="space-y-0.5 pt-0.5">
                                        <div className="flex items-center justify-between text-muted-foreground">
                                            <span>🥇 1st:</span>
                                            <span className="font-semibold text-foreground truncate max-w-[120px]">
                                                {firstTeam ? firstTeam.department_code : '—'}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between text-muted-foreground">
                                            <span>🥈 2nd:</span>
                                            <span className="font-semibold text-foreground truncate max-w-[120px]">
                                                {secondTeam ? secondTeam.department_code : '—'}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between text-muted-foreground">
                                            <span>🥉 3rd:</span>
                                            <span className="font-semibold text-foreground truncate max-w-[120px]">
                                                {thirdTeam ? thirdTeam.department_code : '—'}
                                            </span>
                                        </div>
                                    </div>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
