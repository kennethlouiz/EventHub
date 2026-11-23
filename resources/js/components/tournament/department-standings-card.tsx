import { Trophy, Flame, ChevronUp, Minus, Medal, Info, Shield, List } from 'lucide-react';
import { useState } from 'react';

import { CompetitionTeamAvatar } from '@/components/competition/competition-team-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { DepartmentStandingRow, OverallDepartmentStandings } from '@/types/models';

interface Props {
    standings: OverallDepartmentStandings;
    titleOverride?: string;
}

export function DepartmentStandingsCard(props: Props) {
    const { event_id, overall_scoring_mode } = props.standings;

    return <DepartmentStandingsCardContent key={`${event_id}:${overall_scoring_mode}`} {...props} />;
}

function DepartmentStandingsCardContent({ standings, titleOverride }: Props) {
    const isMedalMode = standings?.overall_scoring_mode === 'medals';
    const [viewMode, setViewMode] = useState<'points' | 'medals' | 'breakdown'>(
        isMedalMode ? 'medals' : 'points',
    );
    const [expandedDepartment, setExpandedDepartment] = useState<string | null>(null);

    const title = titleOverride || standings.event_title || 'TEAM STANDINGS';

    if (!standings || !standings.departments || standings.departments.length === 0) {
        return (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center backdrop-blur-md">
                <Shield className="mx-auto h-12 w-12 text-slate-500/60 mb-3" />
                <h3 className="text-lg font-semibold text-slate-300">No Department Standings Available</h3>
                <p className="mt-1 text-sm text-slate-500">
                    Standings will automatically calculate once department teams participate in sports matches.
                </p>
            </div>
        );
    }

    return (
        <div className="relative overflow-hidden rounded-3xl border border-blue-500/20 bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 p-4 sm:p-7 shadow-2xl text-white">
            {/* Background Ambient Glows */}
            <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-blue-600/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-purple-600/15 blur-3xl" />

            {/* Poster Header */}
            <div className="relative z-10 flex flex-col items-center text-center pb-6 border-b border-slate-800/80 mb-6">
                {/* Emblem Top Icons */}
                <div className="flex items-center justify-center gap-4 mb-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-200 p-0.5 shadow-lg shadow-amber-500/20">
                        <div className="flex h-full w-full items-center justify-center rounded-[14px] bg-slate-950">
                            <Flame className="h-6 w-6 text-amber-400 animate-pulse" />
                        </div>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-500 to-cyan-400 p-0.5 shadow-md shadow-cyan-500/20">
                        <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-slate-950">
                            <Trophy className="h-5 w-5 text-cyan-400" />
                        </div>
                    </div>
                </div>

                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight uppercase bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent drop-shadow-sm">
                    {title}
                </h2>

                {(standings.is_intramurals || standings.is_partial) && (
                    <p className="mt-1.5 text-sm font-medium text-slate-400">
                        Partial and Unofficial Tally
                    </p>
                )}

                {/* Subtitle Timestamp Badge */}
                <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-950/60 px-4 py-1.5 text-xs font-semibold text-cyan-300 backdrop-blur-md shadow-inner">
                    <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500"></span>
                    </span>
                    Tally as of {standings.last_updated}
                </div>

                {/* View Switcher Controls */}
                <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-slate-900/90 p-1 border border-slate-800 backdrop-blur-md">
                    <Button
                        size="sm"
                        variant={viewMode === 'points' ? 'default' : 'ghost'}
                        className={`h-8 text-xs font-semibold rounded-lg transition-all ${viewMode === 'points'
                                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md'
                                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                            }`}
                        onClick={() => setViewMode('points')}
                    >
                        <Trophy className="h-3.5 w-3.5 mr-1.5 text-amber-400" />
                        Overall Points
                    </Button>
                    <Button
                        size="sm"
                        variant={viewMode === 'medals' ? 'default' : 'ghost'}
                        className={`h-8 text-xs font-semibold rounded-lg transition-all ${viewMode === 'medals'
                                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md'
                                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                            }`}
                        onClick={() => setViewMode('medals')}
                    >
                        <Medal className="h-3.5 w-3.5 mr-1.5 text-yellow-400" />
                        Medals Tally
                    </Button>
                    <Button
                        size="sm"
                        variant={viewMode === 'breakdown' ? 'default' : 'ghost'}
                        className={`h-8 text-xs font-semibold rounded-lg transition-all ${viewMode === 'breakdown'
                                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md'
                                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                            }`}
                        onClick={() => setViewMode('breakdown')}
                    >
                        <List className="h-3.5 w-3.5 mr-1.5 text-cyan-400" />
                        Sport Breakdown
                    </Button>
                </div>
            </div>

            {/* Table Header Labels */}
            <div className="relative z-10 hidden sm:flex items-center justify-between px-6 py-2 text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                <div className="flex items-center gap-8">
                    <span className="w-12 text-center">Rank</span>
                    <span>Department / Team</span>
                </div>
                <div className="flex items-center gap-10">
                    {viewMode === 'medals' ? (
                        <>
                            <span className="w-12 text-center text-yellow-400">Gold</span>
                            <span className="w-12 text-center text-slate-300">Silver</span>
                            <span className="w-12 text-center text-amber-600">Bronze</span>
                        </>
                    ) : (
                        <>
                            <span className="w-16 text-center">Matches</span>
                            <span className="w-20 text-right">Points</span>
                            <span className="w-14 text-right">Change</span>
                        </>
                    )}
                </div>
            </div>

            {/* Department Cards List */}
            <div className="relative z-10 space-y-3">
                {standings.departments.map((dept: DepartmentStandingRow) => (
                    <div
                        key={dept.department_code}
                        className={`group relative overflow-hidden rounded-2xl border transition-all duration-300 hover:scale-[1.01] shadow-lg ${dept.border_color || 'border-slate-700/60'
                            }`}
                    >
                        {/* Background Slanted Gradient Bar */}
                        <div
                            className={`absolute inset-0 bg-gradient-to-r ${dept.gradient || 'from-slate-900 via-slate-800 to-zinc-900'
                                } opacity-90 transition-opacity group-hover:opacity-100`}
                        />

                        {/* Card Content Row */}
                        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between p-3.5 sm:px-6 sm:py-4 gap-3">
                            {/* Left Side: Trend + Rank + Team Name */}
                            <div className="flex items-center gap-3.5">
                                {/* Trend Indicator Icon */}
                                <div className="flex items-center justify-center w-5">
                                    {dept.trend === 'up' ? (
                                        <ChevronUp className="h-5 w-5 text-emerald-400 animate-bounce" />
                                    ) : (
                                        <Minus className="h-4 w-4 text-slate-500" />
                                    )}
                                </div>

                                {/* Rank Badge Box */}
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950/80 border border-white/10 shadow-inner font-extrabold text-xl">
                                    <span
                                        className={
                                            dept.rank === 1
                                                ? 'text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                                                : dept.rank === 2
                                                    ? 'text-slate-300'
                                                    : dept.rank === 3
                                                        ? 'text-amber-600'
                                                        : 'text-white'
                                        }
                                    >
                                        {dept.rank}
                                    </span>
                                </div>

                                {/* Team / Department Name & Details */}
                                <CompetitionTeamAvatar name={dept.team_name} code={dept.department_code} logoUrl={dept.logo_url} className="size-8 sm:size-10" />
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-extrabold text-base sm:text-lg tracking-wide text-white group-hover:text-cyan-300 transition-colors">
                                            {dept.team_name}
                                        </h3>
                                        {dept.department_code &&
                                            dept.department_code !==
                                            dept.team_name && (
                                                <Badge
                                                    variant="outline"
                                                    className="border-white/20 bg-slate-950/40 text-[10px] uppercase font-bold text-slate-300"
                                                >
                                                    {dept.department_code}
                                                </Badge>
                                            )}
                                    </div>
                                    <p className="text-xs text-slate-300/80 font-medium">
                                        {standings.is_intramurals
                                            ? `${dept.sports_breakdown?.length ?? 0} competition entries · ${isMedalMode ? 'Medal-based scoring' : 'Placement-based scoring'}`
                                            : `${dept.wins} Wins · ${dept.losses} Losses · ${dept.draws} Draws (${dept.played} games)`}
                                    </p>
                                </div>
                            </div>

                            {/* Right Side: Points & Change / Medals */}
                            <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-6 border-t sm:border-t-0 border-white/10 pt-2 sm:pt-0">
                                {viewMode === 'medals' ? (
                                    <div className="flex items-center gap-4">
                                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold text-sm">
                                            🥇 <span>{dept.gold_medals}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-300/20 border border-slate-300/40 text-slate-200 font-bold text-sm">
                                            🥈 <span>{dept.silver_medals}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-700/20 border border-amber-700/40 text-amber-500 font-bold text-sm">
                                            🥉 <span>{dept.bronze_medals}</span>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        {/* Points Box */}
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-12 w-20 flex-col items-center justify-center rounded-xl bg-slate-950/90 border border-white/15 shadow-inner">
                                                <span className="text-xs text-slate-400 font-semibold uppercase tracking-tighter">
                                                    Points
                                                </span>
                                                <span className="text-xl font-black text-white tracking-tight">
                                                    {dept.total_points}
                                                </span>
                                            </div>

                                            {/* Points Change Pill */}
                                            <div className="flex h-9 items-center justify-center rounded-xl bg-black/40 border border-white/10 px-3 font-extrabold text-sm text-emerald-400 shadow-sm">
                                                +{dept.recent_points_change}
                                            </div>
                                        </div>

                                        {/* Toggle Sports Breakdown Expand */}
                                        {viewMode === 'breakdown' && dept.sports_breakdown && (
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="h-8 text-xs text-slate-300 hover:text-white"
                                                onClick={() =>
                                                    setExpandedDepartment(
                                                        expandedDepartment === dept.department_code
                                                            ? null
                                                            : dept.department_code
                                                    )
                                                }
                                            >
                                                <Info className="h-4 w-4 mr-1" />
                                                Details
                                            </Button>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Expandable Sub-Sport Breakdown Details */}
                        {viewMode === 'breakdown' &&
                            expandedDepartment === dept.department_code &&
                            dept.sports_breakdown && (
                                <div className="relative z-10 border-t border-white/10 bg-slate-950/80 p-4 space-y-2">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-400 mb-2">
                                        Sport Sub-Event Performance:
                                    </h4>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                        {dept.sports_breakdown.map((sb, idx) => (
                                            <div
                                                key={idx}
                                                className="rounded-lg bg-slate-900 p-2.5 border border-slate-800 text-xs flex justify-between items-center"
                                            >
                                                <div>
                                                    <span className="font-bold text-white capitalize">
                                                        {sb.sport_type.replace(/_/g, ' ')}
                                                    </span>
                                                    <p className="text-[10px] text-slate-400">
                                                        {sb.wins} W ({sb.played} Played)
                                                    </p>
                                                </div>
                                                <div className="text-right font-extrabold text-amber-400">
                                                    +{sb.points} pts
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                    </div>
                ))}
            </div>

            {/* Footer Watermark */}
            <div className="relative z-10 mt-6 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
                <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-blue-500" />
                    <span className="font-semibold text-slate-400">EventHub Official Intramural Tally</span>
                </div>
                <span>Total Participating Sports: {standings.total_sports}</span>
            </div>
        </div>
    );
}
