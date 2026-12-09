import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    Award,
    CalendarDays,
    ClipboardCheck,
    FileSpreadsheet,
    FileText,
    MapPin,
    Medal,
    MessageSquare,
    Music2,
    Star,
    Trophy,
    Users,
} from 'lucide-react';
import {
    CartesianGrid,
    Cell,
    Line,
    LineChart,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip as RechartsTooltip,
} from 'recharts';
import {
    exportEventCsv,
    exportEventPdf,
} from '@/actions/App/Http/Controllers/Organization/ReportController';
import { DepartmentStandingsCard } from '@/components/tournament/department-standings-card';
import { EmptyState } from '@/components/reports/empty-state';
import {
    CHART_TOOLTIP_STYLE,
    fmtDate,
    fmtDateTime,
    num,
    pct,
    STATUS_META,
} from '@/components/reports/format';
import { RatingDistribution } from '@/components/reports/rating-distribution';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatMatchSideScore } from '@/lib/chess-scoring';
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
import AppLayout from '@/layouts/app-layout';
import { formatEventScheduleDetails } from '@/lib/event-datetime';
import type { BreadcrumbItem } from '@/types';
import type { EventReportProps, ReportBreakdown } from '@/types/reports';

interface PageProps {
    report: EventReportProps;
}

const EVENT_STATUS_VARIANT: Record<string, string> = {
    draft: 'bg-muted text-muted-foreground',
    published: 'bg-blue-500/15 text-blue-500',
    ongoing: 'bg-emerald-500/15 text-emerald-500',
    completed: 'bg-violet-500/15 text-violet-400',
    cancelled: 'bg-red-500/15 text-red-400',
};

const MATCH_STATUS_VARIANT: Record<string, string> = {
    scheduled: 'bg-blue-500/15 text-blue-400',
    in_progress: 'bg-amber-500/15 text-amber-400',
    completed: 'bg-emerald-500/15 text-emerald-400',
    cancelled: 'bg-red-500/15 text-red-400',
};

/** A completed BYE match has an empty slot that is a BYE, not a pending TBD. */
function emptySlotLabel(match: { status: string; result_type: string | null }): string {
    return match.status === 'completed' && match.result_type === 'bye' ? 'BYE' : 'TBD';
}

/**
 * Present a single event's authoritative report and exportable sections.
 *
 * Competition results, attendance and evaluation metrics retain their distinct
 * units/populations; absence of a rating is not a zero rating.
 */
export default function EventReport({ report }: PageProps) {
    const {
        event,
        summary,
        registration,
        attendance,
        demographics,
        evaluation,
        sports,
        overall_department_standings,
        cultural,
    } = report;
    const attendanceDetail = attendance.by_event[0] ?? null;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Reports & Analytics', href: '/organization/reports' },
        {
            title: event.title,
            href: `/organization/reports/events/${event.id}`,
        },
    ];

    const ratingTotals = aggregateRatingDistribution(
        evaluation.rating_questions,
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.title} · Report`} />
            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div className="space-y-2">
                        <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="-ml-2 gap-1 text-muted-foreground"
                        >
                            <Link href="/organization/reports">
                                <ArrowLeft className="size-4" /> Back to Reports
                            </Link>
                        </Button>
                        <h2 className="text-2xl font-bold tracking-tight">
                            {event.title}
                        </h2>
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                variant="outline"
                                className="border-transparent bg-primary/10 capitalize"
                            >
                                {event.category}
                            </Badge>
                            {event.competition_kind !== null && (
                                <Badge
                                    variant="outline"
                                    className="border-transparent bg-violet-500/10 capitalize"
                                >
                                    {event.competition_kind.replace(/_/g, ' ')}
                                </Badge>
                            )}
                            <Badge
                                variant="outline"
                                className={`border-transparent capitalize ${EVENT_STATUS_VARIANT[event.status] ?? ''}`}
                            >
                                {event.status}
                            </Badge>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Button asChild variant="outline" className="gap-2">
                            <a
                                href={exportEventCsv.url({ event: event.id })}
                                download
                            >
                                <FileSpreadsheet className="size-4" /> CSV
                            </a>
                        </Button>
                        <Button
                            asChild
                            className="gap-2 shadow-lg shadow-primary/20"
                        >
                            <a href={exportEventPdf.url({ event: event.id })}>
                                <FileText className="size-4" /> Export PDF
                            </a>
                        </Button>
                    </div>
                </div>

                {/* Event information */}
                <Card className="border-border shadow-sm">
                    <CardHeader>
                        <CardTitle>Event Information</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <InfoBlock icon={CalendarDays} label="Date & time">
                            {formatEventScheduleDetails(event).map((line) => <p key={line}>{line}</p>)}
                        </InfoBlock>
                        <InfoBlock icon={MapPin} label="Venue">
                            {event.venue ?? 'Not set'}
                        </InfoBlock>
                        <InfoBlock icon={Users} label="Organized by">
                            {event.organization ?? 'Unknown organization'}
                        </InfoBlock>
                        <InfoBlock icon={ClipboardCheck} label="Description">
                            <span className="line-clamp-3">
                                {event.description ??
                                    'No description provided.'}
                            </span>
                        </InfoBlock>
                    </CardContent>
                </Card>

                {/* Registration summary */}
                <Card className="border-border shadow-sm">
                    <CardHeader>
                        <CardTitle>Registration Summary</CardTitle>
                        <CardDescription>
                            Status of all registration records for this event.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                            <MiniStat
                                label="Total registrations"
                                value={num(registration.total)}
                            />
                            <MiniStat
                                label="Confirmed"
                                value={num(registration.confirmed)}
                                tone="text-emerald-400"
                            />
                            <MiniStat
                                label="Pending"
                                value={num(registration.waitlisted)}
                                tone="text-amber-400"
                            />
                            <MiniStat
                                label="Cancelled"
                                value={num(registration.cancelled)}
                                tone="text-red-400"
                            />
                            <MiniStat
                                label="Fee paid"
                                value={num(registration.fee_paid)}
                            />
                        </div>
                        {registration.status_distribution.some(
                            (row) => row.total > 0,
                        ) ? (
                            <div className="flex flex-col items-center gap-6 sm:flex-row">
                                <div className="size-40 shrink-0">
                                    <ResponsiveContainer
                                        width="100%"
                                        height="100%"
                                    >
                                        <PieChart>
                                            <Pie
                                                data={registration.status_distribution.filter(
                                                    (row) => row.total > 0,
                                                )}
                                                dataKey="total"
                                                nameKey="label"
                                                innerRadius="60%"
                                                outerRadius="92%"
                                                stroke="var(--card)"
                                                strokeWidth={2}
                                            >
                                                {registration.status_distribution
                                                    .filter(
                                                        (row) => row.total > 0,
                                                    )
                                                    .map((row) => (
                                                        <Cell
                                                            key={row.status}
                                                            fill={
                                                                STATUS_META[
                                                                    row.status
                                                                ]?.color ??
                                                                'var(--primary)'
                                                            }
                                                        />
                                                    ))}
                                            </Pie>
                                            <RechartsTooltip
                                                contentStyle={
                                                    CHART_TOOLTIP_STYLE
                                                }
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                <ul className="w-full max-w-xs space-y-2">
                                    {registration.status_distribution.map(
                                        (row) => (
                                            <li
                                                key={row.status}
                                                className="flex items-center justify-between gap-3 text-sm"
                                            >
                                                <span className="flex min-w-0 items-center gap-2">
                                                    <span
                                                        className="size-2.5 shrink-0 rounded-full"
                                                        style={{
                                                            background:
                                                                STATUS_META[
                                                                    row.status
                                                                ]?.color,
                                                        }}
                                                    />
                                                    {STATUS_META[row.status]
                                                        ?.label ?? row.label}
                                                </span>
                                                <span className="font-semibold tabular-nums">
                                                    {num(row.total)}
                                                    {registration.total > 0 && (
                                                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                                                            (
                                                            {Math.round(
                                                                (row.total /
                                                                    registration.total) *
                                                                    100,
                                                            )}
                                                            %)
                                                        </span>
                                                    )}
                                                </span>
                                            </li>
                                        ),
                                    )}
                                </ul>
                            </div>
                        ) : (
                            <EmptyState
                                icon={Users}
                                title="No registration data available."
                            />
                        )}
                    </CardContent>
                </Card>

                {/* Attendance summary */}
                <Card className="border-border shadow-sm">
                    <CardHeader>
                        <CardTitle>Attendance Summary</CardTitle>
                        <CardDescription>
                            Based on QR check-in records.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <MiniStat
                                label="Eligible participants"
                                value={num(summary.eligible)}
                                hint="Confirmed or waitlisted unique participants"
                            />
                            <MiniStat
                                label="Attended"
                                value={num(attendance.distinct_attendees)}
                                tone="text-emerald-400"
                                hint="Unique check-ins recorded"
                            />
                            <MiniStat
                                label="Absent"
                                value={num(Math.max(0, attendance.no_shows))}
                                tone="text-red-400"
                                hint="Eligible participants without a check-in"
                            />
                            <MiniStat
                                label="Attendance rate"
                                value={pct(summary.attendance_rate)}
                                tone="text-sky-400"
                                hint="Attended ÷ eligible × 100"
                            />
                        </div>
                        {attendance.trend.length > 1 ? (
                            <div className="h-56 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart
                                        data={attendance.trend}
                                        margin={{
                                            top: 8,
                                            right: 16,
                                            bottom: 0,
                                            left: -16,
                                        }}
                                    >
                                        <CartesianGrid
                                            stroke="var(--border)"
                                            strokeDasharray="3 3"
                                            vertical={false}
                                        />
                                        <RechartsTooltip
                                            contentStyle={CHART_TOOLTIP_STYLE}
                                            formatter={(value) => [
                                                `${value} check-ins`,
                                                'Attended',
                                            ]}
                                            labelFormatter={(label) =>
                                                fmtDate(String(label))
                                            }
                                        />
                                        <Line
                                            type="monotone"
                                            dataKey="attended"
                                            stroke="var(--primary)"
                                            strokeWidth={2.5}
                                            dot={{
                                                r: 3,
                                                fill: 'var(--primary)',
                                            }}
                                        />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        ) : (
                            attendanceDetail !== null && (
                                <p className="text-sm text-muted-foreground">
                                    Check-ins are recorded per session; a trend
                                    chart appears once multiple days have
                                    check-ins.
                                </p>
                            )
                        )}
                    </CardContent>
                </Card>

                {/* Evaluation summary */}
                <Card className="border-border shadow-sm">
                    <CardHeader>
                        <CardTitle>Evaluation Summary</CardTitle>
                        <CardDescription>
                            Results computed from submitted evaluation forms.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <MiniStat
                                label="Responses"
                                value={num(evaluation.responses)}
                            />
                            <MiniStat
                                label="Response rate"
                                value={pct(evaluation.response_rate)}
                                tone="text-sky-400"
                                hint="Responses ÷ eligible × 100"
                            />
                            <MiniStat
                                label="Average rating"
                                value={
                                    evaluation.average_rating === null
                                        ? 'No ratings'
                                        : `${evaluation.average_rating.toFixed(2)} / 5`
                                }
                                tone="text-amber-400"
                            />
                            <MiniStat
                                label="Written comments"
                                value={num(evaluation.comments.length)}
                            />
                        </div>

                        {ratingTotals !== null && (
                            <div className="max-w-md space-y-1.5">
                                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                    Rating breakdown (all criteria)
                                </p>
                                {[5, 4, 3, 2, 1].map((star) => {
                                    const count =
                                        ratingTotals[String(star)] ?? 0;
                                    const total = Object.values(
                                        ratingTotals,
                                    ).reduce((sum, value) => sum + value, 0);

                                    return (
                                        <div
                                            key={star}
                                            className="flex items-center gap-2 text-xs"
                                        >
                                            <span className="flex w-12 shrink-0 items-center gap-0.5 text-muted-foreground">
                                                {star}{' '}
                                                <Star className="size-3 fill-amber-400 text-amber-400" />
                                            </span>
                                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className="h-full rounded-full bg-primary"
                                                    style={{
                                                        width: `${total === 0 ? 0 : Math.max((count / total) * 100, count > 0 ? 3 : 0)}%`,
                                                    }}
                                                />
                                            </div>
                                            <span className="w-8 text-right text-muted-foreground tabular-nums">
                                                {count}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {evaluation.rating_questions.length > 0 ? (
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>
                                                Evaluation criterion
                                            </TableHead>
                                            <TableHead className="w-44">
                                                Distribution
                                            </TableHead>
                                            <TableHead className="text-right">
                                                Average
                                            </TableHead>
                                            <TableHead className="text-right">
                                                Responses
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {evaluation.rating_questions.map(
                                            (question) => (
                                                <TableRow
                                                    key={question.question_id}
                                                >
                                                    <TableCell className="max-w-md font-medium">
                                                        <span
                                                            className="line-clamp-2"
                                                            title={
                                                                question.question
                                                            }
                                                        >
                                                            {question.question}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="w-44">
                                                        <RatingDistribution
                                                            distribution={
                                                                question.distribution
                                                            }
                                                        />
                                                    </TableCell>
                                                    <TableCell className="text-right font-bold tabular-nums">
                                                        {question.average.toFixed(
                                                            2,
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-right tabular-nums">
                                                        {question.responses}
                                                    </TableCell>
                                                </TableRow>
                                            ),
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <EmptyState
                                icon={Star}
                                title="No evaluation responses yet."
                                hint="Participants can submit once the evaluation form is active."
                            />
                        )}

                        {evaluation.comments.length > 0 && (
                            <div className="space-y-2">
                                <p className="flex items-center gap-1.5 text-sm font-semibold">
                                    <MessageSquare className="size-4" />{' '}
                                    Participant feedback
                                </p>
                                <div className="max-h-64 space-y-3 overflow-y-auto pr-2">
                                    {evaluation.comments.map(
                                        (comment, index) => (
                                            <blockquote
                                                key={index}
                                                className="rounded-lg border bg-muted/30 p-3 text-sm"
                                            >
                                                <p>
                                                    &ldquo;{comment.comment}
                                                    &rdquo;
                                                </p>
                                                <footer className="mt-1 text-xs text-muted-foreground">
                                                    {comment.question}
                                                    {comment.submitted_at !==
                                                        null &&
                                                        ` · ${fmtDate(comment.submitted_at)}`}
                                                </footer>
                                            </blockquote>
                                        ),
                                    )}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Participant breakdown */}
                <Card className="border-border shadow-sm">
                    <CardHeader>
                        <CardTitle>Participant Breakdown</CardTitle>
                        <CardDescription>
                            Distribution of eligible participants by
                            demographic.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-8 md:grid-cols-3">
                        <BreakdownList
                            title="Department"
                            rows={demographics.departments}
                        />
                        <BreakdownList
                            title="Course / program"
                            rows={demographics.courses}
                        />
                        <BreakdownList
                            title="Year level"
                            rows={demographics.year_levels}
                        />
                    </CardContent>
                </Card>

                {/* Sports results */}
                {sports.length > 0 && (
                    <div className="space-y-6">
                        {overall_department_standings && (
                            <DepartmentStandingsCard standings={overall_department_standings} />
                        )}
                        <Card className="border-border shadow-sm">
                            <CardHeader>
                                <CardTitle>Sports Tournament Results</CardTitle>
                                <CardDescription>
                                    Tournament progress, standings, and match
                                    outcomes.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-10">
                                {sports.map((sport) => (
                                    <SportSection key={sport.id} sport={sport} />
                                ))}
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* Cultural section */}
                {cultural.disciplines.length > 0 && (
                    <Card className="border-border shadow-sm">
                        <CardHeader>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <CardTitle>Cultural Competition Results</CardTitle>
                                    <CardDescription>
                                        {cultural.message}
                                    </CardDescription>
                                </div>
                                {cultural.scored_results_available && (
                                    <Badge
                                        variant="secondary"
                                        className="w-fit border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                    >
                                        Results Finalized
                                    </Badge>
                                )}
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {cultural.disciplines.map((discipline) => (
                                <CulturalDisciplineSection
                                    key={discipline.id}
                                    discipline={discipline}
                                />
                            ))}
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}

function InfoBlock({
    icon: Icon,
    label,
    children,
}: {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="rounded-lg border bg-muted/20 p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                <Icon className="size-3.5" /> {label}
            </p>
            <div className="mt-1 text-sm">{children}</div>
        </div>
    );
}

function MiniStat({
    label,
    value,
    tone,
    hint,
}: {
    label: string;
    value: string;
    tone?: string;
    hint?: string;
}) {
    return (
        <div className="rounded-lg border p-3" title={hint}>
            <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                {label}
            </p>
            <p
                className={`mt-1 truncate text-xl font-black tabular-nums ${tone ?? ''}`}
                title={value}
            >
                {value}
            </p>
        </div>
    );
}

function BreakdownList({
    title,
    rows,
}: {
    title: string;
    rows: ReportBreakdown[];
}) {
    const max = Math.max(...rows.map((row) => row.total), 1);

    if (rows.length === 0) {
        return (
            <EmptyState
                icon={Users}
                title={`No ${title.toLowerCase()} data.`}
            />
        );
    }

    return (
        <div className="space-y-3">
            <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                {title}
            </p>
            {rows.map((row) => (
                <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                            className="min-w-0 truncate font-medium"
                            title={row.label}
                        >
                            {row.label}
                        </span>
                        <span className="shrink-0 text-muted-foreground tabular-nums">
                            {row.total}
                        </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                            className="h-full rounded-full bg-primary/80"
                            style={{
                                width: `${Math.max((row.total / max) * 100, 3)}%`,
                            }}
                        />
                    </div>
                </div>
            ))}
        </div>
    );
}

function SportSection({
    sport,
}: {
    sport: EventReportProps['sports'][number];
}) {
    const progress =
        sport.matches_count === 0
            ? 0
            : Math.round(
                  (sport.completed_matches_count / sport.matches_count) * 100,
              );

    return (
        <section className="space-y-5 first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 className="text-lg font-bold capitalize">
                        {sport.sport_type.replace(/_/g, ' ')}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        <span className="capitalize">{sport.format}</span> ·{' '}
                        {sport.bracket_format?.replace(/_/g, ' ') ??
                            'no bracket'}
                    </p>
                </div>
                {sport.champion !== null && (
                    <Badge className="gap-1.5 bg-amber-500/15 px-3 py-1.5 text-amber-300">
                        <Medal className="size-4" /> Champion:{' '}
                        {sport.champion.name}
                    </Badge>
                )}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <MiniStat label="Teams" value={num(sport.teams_count)} />
                <MiniStat
                    label="Participants"
                    value={num(sport.participants_count)}
                    hint="Unique students across team rosters"
                />
                <MiniStat
                    label="Matches scheduled"
                    value={num(sport.matches_count)}
                />
                <MiniStat
                    label="Completed"
                    value={num(sport.completed_matches_count)}
                    tone="text-emerald-400"
                />
                <MiniStat
                    label="Remaining"
                    value={num(sport.remaining_matches_count)}
                    tone="text-amber-400"
                />
            </div>

            <div className="space-y-1">
                <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Tournament progress</span>
                    <span>{progress}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                    <div
                        className="h-full rounded-full bg-emerald-500/80 transition-all"
                        style={{ width: `${progress}%` }}
                    />
                </div>
            </div>

            {sport.standings.length > 0 && (
                <div className="overflow-x-auto">
                    <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                        <Award className="size-4" /> Standings
                    </p>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-14">#</TableHead>
                                <TableHead>Team</TableHead>
                                <TableHead className="text-right">P</TableHead>
                                <TableHead className="text-right">W</TableHead>
                                <TableHead className="text-right">D</TableHead>
                                <TableHead className="text-right">L</TableHead>
                                <TableHead className="text-right">
                                    Pts
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {sport.standings.map((standing) => (
                                <TableRow key={standing.team_id}>
                                    <TableCell className="font-bold tabular-nums">
                                        {standing.rank}
                                    </TableCell>
                                    <TableCell className="font-medium">
                                        {standing.team_name}
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        {standing.played}
                                    </TableCell>
                                    <TableCell className="text-right text-emerald-400 tabular-nums">
                                        {standing.wins}
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        {standing.draws}
                                    </TableCell>
                                    <TableCell className="text-right text-red-400 tabular-nums">
                                        {standing.losses}
                                    </TableCell>
                                    <TableCell className="text-right font-bold tabular-nums">
                                        {standing.points}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            )}

            {sport.matches.length > 0 && (
                <div className="overflow-x-auto">
                    <p className="mb-2 text-sm font-semibold">Match results</p>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Fixture</TableHead>
                                <TableHead className="w-24 text-center">
                                    Score
                                </TableHead>
                                <TableHead>Phase / round</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Schedule</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {sport.matches.map((match) => (
                                <TableRow key={match.id}>
                                    <TableCell className="font-medium whitespace-nowrap">
                                        {match.home_team?.name ?? emptySlotLabel(match)} vs{' '}
                                        {match.away_team?.name ?? emptySlotLabel(match)}
                                    </TableCell>
                                    <TableCell className="text-center font-bold tabular-nums">
                                        {match.home_score === null ||
                                        match.away_score === null
                                            ? '—'
                                            : `${formatMatchSideScore({ ...match, home_team_id: match.home_team?.id ?? null, away_team_id: match.away_team?.id ?? null, sport_type: sport.sport_type }, 'home', 0)} : ${formatMatchSideScore({ ...match, home_team_id: match.home_team?.id ?? null, away_team_id: match.away_team?.id ?? null, sport_type: sport.sport_type }, 'away', 0)}`}
                                    </TableCell>
                                    <TableCell className="text-xs text-muted-foreground">
                                        {[
                                            match.phase?.replace(/_/g, ' '),
                                            match.round !== null
                                                ? `R${match.round}`
                                                : null,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </TableCell>
                                    <TableCell>
                                        <Badge
                                            variant="outline"
                                            className={`border-transparent text-xs capitalize ${MATCH_STATUS_VARIANT[match.status] ?? ''}`}
                                        >
                                            {match.status.replace(/_/g, ' ')}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                                        {match.scheduled_at === null
                                            ? 'Not scheduled'
                                            : fmtDateTime(match.scheduled_at)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            )}

            {sport.teams.length === 0 && sport.matches.length === 0 && (
                <EmptyState
                    icon={Users}
                    title="No tournament data available."
                    hint="Add teams and generate fixtures to see results."
                />
            )}
        </section>
    );
}

function CulturalDisciplineSection({
    discipline,
}: {
    discipline: EventReportProps['cultural']['disciplines'][number];
}) {
    return (
        <div className="space-y-4 rounded-xl border border-border/70 bg-card p-5 shadow-xs">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <Music2 className="size-4" />
                        </span>
                        <h4 className="text-base font-bold capitalize">
                            {discipline.cultural_type_label ??
                                discipline.cultural_type.replace(/_/g, ' ')}
                        </h4>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                            <MapPin className="size-3" />
                            {discipline.venue ?? 'Venue not set'}
                        </span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                            <CalendarDays className="size-3" />
                            {discipline.schedule
                                ? fmtDateTime(discipline.schedule)
                                : 'Schedule not set'}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                        {discipline.entries.length}{' '}
                        {discipline.entries.length === 1 ? 'entry' : 'entries'}
                    </Badge>
                    {discipline.has_scored_results && (
                        <Badge
                            variant="secondary"
                            className="border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-600 dark:text-emerald-400"
                        >
                            {discipline.is_finalized ? 'Results finalized' : 'Supporting scores recorded'}
                        </Badge>
                    )}
                </div>
            </div>

            {discipline.entries.length > 0 ? (
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Result</TableHead>
                                <TableHead className="w-28">Department</TableHead>
                                <TableHead>Contestant / Performer</TableHead>
                                <TableHead className="text-right">Deductions</TableHead>
                                <TableHead className="text-right">Scorecards</TableHead>
                                <TableHead className="w-28 text-right font-bold">
                                    Final Score
                                </TableHead>
                                <TableHead className="text-right">Points</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {discipline.entries.map((entry) => {
                                const isTop1 = entry.rank === 1;
                                const isTop2 = entry.rank === 2;
                                const isTop3 = entry.rank === 3;

                                return (
                                    <TableRow
                                        key={entry.id}
                                        className={isTop1 ? 'bg-amber-500/5' : undefined}
                                    >
                                        <TableCell>
                                            {entry.rank !== null ? (
                                                <div className="flex items-center gap-1 font-bold">
                                                    {isTop1 && (
                                                        <Trophy className="size-4 text-amber-500" />
                                                    )}
                                                    {isTop2 && (
                                                        <Medal className="size-4 text-slate-400" />
                                                    )}
                                                    {isTop3 && (
                                                        <Award className="size-4 text-amber-700 dark:text-amber-600" />
                                                    )}
                                                    <span
                                                        className={
                                                            isTop1
                                                                ? 'font-extrabold text-amber-500'
                                                                : ''
                                                        }
                                                    >
                                                        #{entry.rank}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-muted-foreground">{entry.result_label}</span>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant="secondary"
                                                className="text-xs font-semibold"
                                            >
                                                {entry.department}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <p className="text-sm font-semibold leading-tight">
                                                {entry.contestant_name}
                                            </p>
                                            {entry.students.length > 0 && (
                                                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                                                    {entry.students
                                                        .map((s) => s.name)
                                                        .join(', ')}
                                                </p>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {entry.deductions > 0 ? (
                                                <span className="font-medium text-red-500">
                                                    -{entry.deductions.toFixed(2)}
                                                </span>
                                            ) : (
                                                <span className="text-muted-foreground">0.00</span>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right text-xs text-muted-foreground">
                                            {entry.scores.length > 0 ? (
                                                <span>
                                                    {entry.scores.length}{' '}
                                                    {entry.scores.length === 1
                                                        ? 'judge score'
                                                        : 'judges scored'}
                                                </span>
                                            ) : (
                                                <span>No scorecards yet</span>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {entry.final_score !== null ? (
                                                <span
                                                    className={`text-base font-black ${isTop1 ? 'text-amber-500' : ''}`}
                                                >
                                                    {entry.final_score.toFixed(2)}
                                                </span>
                                            ) : (
                                                <Badge
                                                    variant="outline"
                                                    className="text-[11px] text-muted-foreground"
                                                >
                                                    No score recorded
                                                </Badge>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">{entry.points}</TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </div>
            ) : (
                <div className="rounded-lg bg-muted/20 py-6 text-center text-xs text-muted-foreground">
                    No department entries registered yet for this discipline.
                </div>
            )}
        </div>
    );
}

function aggregateRatingDistribution(
    questions: EventReportProps['evaluation']['rating_questions'],
): Record<string, number> | null {
    const totals: Record<string, number> = {};
    let any = false;

    questions.forEach((question) => {
        Object.entries(question.distribution).forEach(([star, count]) => {
            totals[star] = (totals[star] ?? 0) + count;
            if (count > 0) {
                any = true;
            }
        });
    });

    return any ? totals : null;
}
