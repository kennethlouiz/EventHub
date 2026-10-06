import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    Calendar,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    Download,
    FileText,
    MapPin,
    MessageSquare,
    Search,
    Sparkles,
    Star,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import {
    download as downloadEvaluations,
    index as evaluationsIndex,
    updateStatus,
} from '@/actions/App/Http/Controllers/Organization/EvaluationController';
import { edit as evaluationFormEdit } from '@/actions/App/Http/Controllers/Organization/EvaluationFormController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppLayout from '@/layouts/app-layout';
import { isEventCompleted } from '@/lib/event-registration';
import type { BreadcrumbItem } from '@/types';

interface EvaluationEventOption {
    id: number;
    title: string;
    status: string;
    start_datetime?: string | null;
    end_datetime?: string | null;
    category?: string | null;
    competition_kind?: string | null;
    venue?: string | null;
    has_form?: boolean;
    is_active?: boolean;
    questions_count?: number;
    responses_count?: number;
    average_rating?: number | null;
    has_concluded?: boolean;
}

interface SelectedEvaluation {
    id: number;
    title: string;
    status?: string;
    start_datetime?: string | null;
    end_datetime?: string | null;
    category?: string | null;
    venue?: string | null;
    has_concluded?: boolean;
    form: {
        id: number;
        title: string;
        description: string | null;
        is_active: boolean;
        questions: Array<{
            id: number;
            question_text: string;
            type: string;
            options: string[];
            is_required: boolean;
            order: number;
        }>;
        aggregates: Array<{
            question_id: number;
            question_text: string;
            type: string;
            average_rating: number | null;
            rating_counts: Record<string, number>;
            option_counts: Record<string, number>;
            text_answers: string[];
        }>;
        responses: Array<{
            id: number;
            submitted_at: string | null;
            student: {
                id?: number;
                name?: string;
                student_number?: string;
                department?: string;
            };
            answers: Array<{
                question_id: number;
                answer_text: string | null;
                answer_rating: number | null;
            }>;
        }>;
    } | null;
}

interface EvaluationsPageProps {
    events: EvaluationEventOption[];
    selectedEventId: number | null;
    selected: SelectedEvaluation | null;
}

function formatDate(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Date(iso).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

function formatEventDate(start?: string | null, end?: string | null): string {
    if (!start) {
        if (!end) return 'Schedule TBA';
        return `Until ${new Date(end).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }

    const startDate = new Date(start);
    const dateStr = startDate.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
    const timeStr = startDate.toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
    });

    if (!end) {
        return `${dateStr} · ${timeStr}`;
    }

    const endDate = new Date(end);
    const isSameDay = startDate.toDateString() === endDate.toDateString();
    const endTimeStr = endDate.toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
    });

    if (isSameDay) {
        return `${dateStr} · ${timeStr} – ${endTimeStr}`;
    }

    const endDateStr = endDate.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });

    return `${dateStr} – ${endDateStr}`;
}

function formatDateTime(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Date(iso).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function countFor(counts: Record<string, number>, score: number): number {
    return counts[String(score)] ?? 0;
}

function CountBar({
    label,
    count,
    total,
}: {
    label: string;
    count: number;
    total: number;
}) {
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;

    return (
        <div className="flex items-center gap-3 text-sm">
            <span className="w-16 shrink-0 text-muted-foreground">{label}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${pct}%` }}
                />
            </div>
            <span className="w-12 shrink-0 text-right text-xs text-muted-foreground">
                {count} ({pct}%)
            </span>
        </div>
    );
}

export default function Evaluations({ events, selectedEventId, selected }: EvaluationsPageProps) {
    const [statusFilter, setStatusFilter] = useState<'all' | 'ongoing' | 'upcoming' | 'concluded'>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [responseQuery, setResponseQuery] = useState('');

    const selectEvent = (eventId: string | number) => {
        router.get(
            evaluationsIndex.url({ query: { event: eventId } }),
            {},
            { preserveScroll: true },
        );
    };

    const backToEvents = () => {
        router.get(
            evaluationsIndex.url(),
            {},
            { preserveScroll: true },
        );
    };

    const toggleAccepting = (checked: boolean) => {
        if (!selected) {
            return;
        }

        router.patch(
            updateStatus.url(selected.id),
            { is_active: checked },
            { preserveScroll: true },
        );
    };

    const filteredResponses = useMemo(() => {
        const responses = selected?.form?.responses ?? [];
        const query = responseQuery.trim().toLowerCase();

        if (query === '') {
            return responses;
        }

        return responses.filter((response) => {
            const haystack = `${response.student.name ?? ''} ${response.student.student_number ?? ''} ${response.student.department ?? ''}`.toLowerCase();

            return haystack.includes(query);
        });
    }, [selected?.form?.responses, responseQuery]);

    const filteredEvents = useMemo(() => {
        return events.filter((event) => {
            const isConcluded = event.has_concluded || event.status === 'completed';

            if (statusFilter === 'ongoing' && event.status !== 'ongoing') {
                return false;
            }
            if (statusFilter === 'upcoming' && (event.status !== 'published' || isConcluded)) {
                return false;
            }
            if (statusFilter === 'concluded' && !isConcluded) {
                return false;
            }

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const matchTitle = event.title.toLowerCase().includes(q);
                const matchVenue = (event.venue ?? '').toLowerCase().includes(q);
                const matchCategory = (event.category ?? '').toLowerCase().includes(q);

                return matchTitle || matchVenue || matchCategory;
            }

            return true;
        });
    }, [events, statusFilter, searchQuery]);

    const ongoingCount = events.filter((e) => e.status === 'ongoing').length;
    const upcomingCount = events.filter((e) => e.status === 'published' && !e.has_concluded).length;
    const concludedCount = events.filter((e) => e.has_concluded || e.status === 'completed').length;
    const activeCount = events.filter((e) => e.is_active).length;
    const totalResponsesCount = events.reduce((acc, e) => acc + (e.responses_count ?? 0), 0);

    const eventConcluded = selected
        ? selected.status === 'completed' || selected.has_concluded
        : false;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Evaluations', href: '/organization/evaluations' },
        ...(selected ? [{ title: selected.title, href: evaluationsIndex.url({ query: { event: selected.id } }) }] : []),
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={selected ? `${selected.title} · Evaluations` : 'Evaluations'} />

            <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 md:p-8">
                {/* When an event is selected: show active evaluation console */}
                {selected ? (
                    <div className="space-y-6">
                        {/* Top bar with back navigation and event switcher */}
                        <div className="flex flex-col gap-4 rounded-xl border bg-card/60 p-4 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-3">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={backToEvents}
                                    className="gap-1.5 h-9"
                                >
                                    <ArrowLeft className="size-4" />
                                    <span>All Events</span>
                                </Button>
                                <div className="h-4 w-px bg-border hidden sm:block" />
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                                            {selected.title}
                                        </h2>
                                        {eventConcluded ? (
                                            <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-500 gap-1 text-xs">
                                                <Clock className="size-3" />
                                                Concluded
                                            </Badge>
                                        ) : selected.status === 'ongoing' ? (
                                            <Badge className="border-emerald-500/30 bg-emerald-500/15 text-emerald-500 gap-1.5 text-xs">
                                                <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                                                Ongoing
                                            </Badge>
                                        ) : (
                                            <Badge variant="secondary" className="text-xs">
                                                Upcoming
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        {formatEventDate(selected.start_datetime, selected.end_datetime)}
                                        {selected.venue ? ` · ${selected.venue}` : ''}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 w-full sm:w-72">
                                <Select
                                    value={String(selected.id)}
                                    onValueChange={selectEvent}
                                    disabled={events.length <= 1}
                                >
                                    <SelectTrigger className="w-full h-9 text-xs sm:text-sm">
                                        <SelectValue placeholder="Switch event" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {events.map((ev) => (
                                            <SelectItem key={ev.id} value={String(ev.id)}>
                                                <span className="truncate">{ev.title}</span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {/* Top 3 Summary Stats Cards */}
                        <div className="grid gap-4 sm:grid-cols-3">
                            <Card className="bg-card/60 backdrop-blur-sm">
                                <CardHeader className="pb-2">
                                    <CardDescription className="flex items-center gap-1.5">
                                        <Users className="size-3.5 text-primary" /> Responses
                                    </CardDescription>
                                    <CardTitle className="text-3xl">
                                        {selected.form?.responses.length ?? 0}
                                    </CardTitle>
                                </CardHeader>
                            </Card>
                            <Card className="bg-card/60 backdrop-blur-sm">
                                <CardHeader className="pb-2">
                                    <CardDescription className="flex items-center gap-1.5">
                                        <Star className="size-3.5 fill-amber-400 text-amber-400" /> Average Rating
                                    </CardDescription>
                                    <CardTitle className="text-3xl">
                                        {events.find((event) => event.id === selected.id)?.average_rating
                                            ? `${events.find((event) => event.id === selected.id)?.average_rating} / 5`
                                            : '—'}
                                    </CardTitle>
                                </CardHeader>
                            </Card>
                            <Card className="bg-card/60 backdrop-blur-sm">
                                <CardHeader className="pb-2">
                                    <CardDescription className="flex items-center gap-1.5">
                                        <ClipboardCheck className="size-3.5 text-primary" /> Status
                                    </CardDescription>
                                    <CardTitle className="text-xl">
                                        {selected.form === null ? (
                                            <span className="text-muted-foreground">No form</span>
                                        ) : selected.form.is_active ? (
                                            <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 text-lg">
                                                <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                                                Accepting responses
                                            </span>
                                        ) : (
                                            <span className="text-muted-foreground text-lg">
                                                Closed
                                            </span>
                                        )}
                                    </CardTitle>
                                </CardHeader>
                            </Card>
                        </div>

                        {/* Main Event Evaluation Card */}
                        <Card className="bg-card/80 backdrop-blur-sm">
                            <CardHeader className="flex flex-col gap-4">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <CardTitle>{selected.title}</CardTitle>
                                            {selected.status && selected.status !== 'completed' && (
                                                <Badge variant="outline" className="text-xs uppercase font-bold py-0.5 px-2 border-blue-500/40 text-blue-500 bg-blue-500/5">
                                                    {selected.status}
                                                </Badge>
                                            )}
                                        </div>
                                        <CardDescription>
                                            {selected.status === 'completed'
                                                ? `Ended ${formatDate(selected.end_datetime ?? null)}`
                                                : `Scheduled until ${formatDate(selected.end_datetime ?? null)}`}
                                        </CardDescription>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {selected.form && (
                                            <Button asChild variant="outline">
                                                <a href={downloadEvaluations.url(selected.id)}>
                                                    <Download className="mr-2 size-4" />
                                                    Download CSV
                                                </a>
                                            </Button>
                                        )}
                                        <Button asChild variant="outline">
                                            <Link href={evaluationFormEdit.url(selected.id)}>
                                                Manage evaluation form
                                            </Link>
                                        </Button>
                                    </div>
                                </div>
                                {selected.form && (
                                    <label className="flex items-start gap-2.5 text-sm cursor-pointer select-none">
                                        <Checkbox
                                            checked={selected.form.is_active}
                                            onCheckedChange={(checked) =>
                                                toggleAccepting(checked === true)
                                            }
                                            className="mt-0.5"
                                        />
                                        <span>
                                            <span className="font-medium text-foreground">Accept Responses</span>
                                            <span className="block text-xs text-muted-foreground mt-0.5">
                                                Students can answer after the event starts, until you turn
                                                this off.
                                            </span>
                                        </span>
                                    </label>
                                )}
                            </CardHeader>
                            <CardContent>
                                {!selected.form ? (
                                    <p className="text-sm text-muted-foreground">
                                        No evaluation form yet. Open the form builder to add questions and
                                        enable evaluation.
                                    </p>
                                ) : (
                                    <Tabs defaultValue="summary" className="gap-4">
                                        <TabsList className="grid h-auto w-full max-w-md grid-cols-2">
                                            <TabsTrigger value="summary">Summary</TabsTrigger>
                                            <TabsTrigger value="individual" className="gap-2">
                                                <MessageSquare className="size-4" />
                                                Individual
                                                <Badge variant="secondary">
                                                    {selected.form.responses.length}
                                                </Badge>
                                            </TabsTrigger>
                                        </TabsList>

                                        <TabsContent value="summary" className="space-y-4">
                                            {selected.form.aggregates.length === 0 ? (
                                                <p className="text-sm text-muted-foreground">
                                                    Add questions in the form builder to see a summary.
                                                </p>
                                            ) : (
                                                selected.form.aggregates.map((aggregate) => {
                                                    const ratingTotal = [1, 2, 3, 4, 5].reduce(
                                                        (sum, score) =>
                                                            sum +
                                                            countFor(aggregate.rating_counts ?? {}, score),
                                                        0,
                                                    );
                                                    const optionTotal = Object.values(
                                                        aggregate.option_counts,
                                                    ).reduce((sum, count) => sum + count, 0);

                                                    return (
                                                        <div
                                                            key={aggregate.question_id}
                                                            className="space-y-3 rounded-lg border p-4 bg-card/50"
                                                        >
                                                            <div>
                                                                <p className="font-medium">
                                                                    {aggregate.question_text}
                                                                </p>
                                                                <p className="mt-1 text-xs uppercase tracking-wide text-muted-foreground">
                                                                    {aggregate.type.replace('_', ' ')}
                                                                </p>
                                                            </div>
                                                            {aggregate.type === 'rating' && (
                                                                <div className="space-y-2">
                                                                    <p className="text-sm">
                                                                        Average:{' '}
                                                                        <span className="font-semibold">
                                                                            {aggregate.average_rating ??
                                                                                '—'}
                                                                        </span>
                                                                    </p>
                                                                    {[5, 4, 3, 2, 1].map((score) => (
                                                                        <CountBar
                                                                            key={score}
                                                                            label={`${score} ★`}
                                                                            count={countFor(
                                                                                aggregate.rating_counts ??
                                                                                    {},
                                                                                score,
                                                                            )}
                                                                            total={ratingTotal}
                                                                        />
                                                                    ))}
                                                                </div>
                                                            )}
                                                            {aggregate.type === 'multiple_choice' && (
                                                                <div className="space-y-2">
                                                                    {Object.entries(
                                                                        aggregate.option_counts,
                                                                    ).map(([option, count]) => (
                                                                        <CountBar
                                                                            key={option}
                                                                            label={option}
                                                                            count={count}
                                                                            total={optionTotal}
                                                                        />
                                                                    ))}
                                                                </div>
                                                            )}
                                                            {aggregate.type === 'text' && (
                                                                <div className="max-h-72 space-y-2 overflow-y-auto">
                                                                    {aggregate.text_answers.length ===
                                                                    0 ? (
                                                                        <p className="text-sm text-muted-foreground">
                                                                            No text answers yet.
                                                                        </p>
                                                                    ) : (
                                                                        aggregate.text_answers.map(
                                                                            (answer, index) => (
                                                                                <p
                                                                                    key={`${aggregate.question_id}-${index}`}
                                                                                    className="rounded-md bg-muted/50 p-2 text-sm"
                                                                                >
                                                                                    {answer}
                                                                                </p>
                                                                            ),
                                                                        )
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })
                                            )}
                                        </TabsContent>

                                        <TabsContent value="individual" className="space-y-4">
                                            <div className="relative w-full md:w-80">
                                                <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                                <Input
                                                    placeholder="Search by name or student number..."
                                                    className="pl-10"
                                                    value={responseQuery}
                                                    onChange={(e) => setResponseQuery(e.target.value)}
                                                />
                                            </div>
                                            {filteredResponses.length === 0 ? (
                                                <p className="text-sm text-muted-foreground">
                                                    {selected.form.responses.length === 0
                                                        ? 'No responses submitted yet.'
                                                        : 'No responses match your search.'}
                                                </p>
                                            ) : (
                                                filteredResponses.map((response) => (
                                                    <div
                                                        key={response.id}
                                                        className="space-y-2 rounded-lg border p-4 bg-card/50"
                                                    >
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <div>
                                                                <p className="font-medium">
                                                                    {response.student.name ?? 'Student'}
                                                                </p>
                                                                <p className="text-xs text-muted-foreground">
                                                                    {response.student.student_number ??
                                                                        '—'}
                                                                    {response.student.department
                                                                        ? ` · ${response.student.department}`
                                                                        : ''}
                                                                </p>
                                                            </div>
                                                            <p className="text-xs text-muted-foreground">
                                                                {formatDateTime(response.submitted_at)}
                                                            </p>
                                                        </div>
                                                        <ul className="space-y-1 text-sm">
                                                            {selected.form!.questions.map((question) => {
                                                                const answer = response.answers.find(
                                                                    (item) =>
                                                                        item.question_id === question.id,
                                                                );

                                                                return (
                                                                    <li key={question.id}>
                                                                        <span className="text-muted-foreground">
                                                                            {question.question_text}:{' '}
                                                                        </span>
                                                                        {answer?.answer_rating != null
                                                                            ? `${answer.answer_rating}/5`
                                                                            : (answer?.answer_text ??
                                                                              '—')}
                                                                    </li>
                                                                );
                                                            })}
                                                        </ul>
                                                    </div>
                                                ))
                                            )}
                                        </TabsContent>
                                    </Tabs>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                ) : (
                    /* Initial View: Event Cards Selection Hub */
                    <div className="space-y-6">
                        {/* Page Header */}
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                                    <ClipboardCheck className="size-6" />
                                </div>
                                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                                    Evaluations
                                </h1>
                            </div>
                            <p className="text-sm sm:text-base text-muted-foreground">
                                Select an event below to review student feedback, analyze rating summaries, download CSV reports, and manage form response acceptance.
                            </p>
                        </div>

                        {/* Stats Summary Highlights */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <Card className="p-4 bg-card/60 backdrop-blur-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground">Eligible Events</p>
                                        <p className="text-2xl font-bold mt-1">{events.length}</p>
                                    </div>
                                    <div className="rounded-full bg-primary/10 p-2.5 text-primary">
                                        <Calendar className="size-5" />
                                    </div>
                                </div>
                            </Card>
                            <Card className="p-4 bg-card/60 backdrop-blur-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground">Accepting Responses</p>
                                        <p className="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
                                            {activeCount}
                                        </p>
                                    </div>
                                    <div className="rounded-full bg-emerald-500/10 p-2.5 text-emerald-600 dark:text-emerald-400">
                                        <Sparkles className="size-5" />
                                    </div>
                                </div>
                            </Card>
                            <Card className="p-4 bg-card/60 backdrop-blur-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground">Total Responses</p>
                                        <p className="text-2xl font-bold mt-1 text-primary">
                                            {totalResponsesCount}
                                        </p>
                                    </div>
                                    <div className="rounded-full bg-primary/10 p-2.5 text-primary">
                                        <MessageSquare className="size-5" />
                                    </div>
                                </div>
                            </Card>
                        </div>

                        {/* Search and Filter Row */}
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            {/* Filter Chips */}
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                                <Button
                                    variant={statusFilter === 'all' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setStatusFilter('all')}
                                    className="h-8 text-xs shrink-0"
                                >
                                    All ({events.length})
                                </Button>
                                <Button
                                    variant={statusFilter === 'ongoing' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setStatusFilter('ongoing')}
                                    className="h-8 text-xs shrink-0 gap-1.5"
                                >
                                    <span className="size-1.5 rounded-full bg-emerald-500" />
                                    Ongoing ({ongoingCount})
                                </Button>
                                <Button
                                    variant={statusFilter === 'upcoming' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setStatusFilter('upcoming')}
                                    className="h-8 text-xs shrink-0"
                                >
                                    Upcoming ({upcomingCount})
                                </Button>
                                <Button
                                    variant={statusFilter === 'concluded' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setStatusFilter('concluded')}
                                    className="h-8 text-xs shrink-0"
                                >
                                    Concluded ({concludedCount})
                                </Button>
                            </div>

                            {/* Search Bar */}
                            <div className="relative w-full sm:w-72">
                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                                <Input
                                    type="text"
                                    placeholder="Search by title, venue..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="h-9 pl-8 text-xs sm:text-sm"
                                />
                            </div>
                        </div>

                        {/* Events Grid */}
                        {filteredEvents.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                {filteredEvents.map((event) => {
                                    const isConcluded = event.has_concluded || event.status === 'completed';

                                    return (
                                        <Card
                                            key={event.id}
                                            className="group flex flex-col justify-between border transition-all duration-200 hover:shadow-md hover:border-primary/40 bg-card/80 backdrop-blur-sm overflow-hidden"
                                        >
                                            <CardHeader className="p-4 sm:p-5 pb-3">
                                                <div className="flex items-center justify-between gap-2">
                                                    <Badge variant="outline" className="text-xs uppercase tracking-wider font-semibold">
                                                        {event.category || 'General'}
                                                    </Badge>
                                                    {isConcluded ? (
                                                        <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-500 gap-1 text-xs">
                                                            <Clock className="size-3" />
                                                            Concluded
                                                        </Badge>
                                                    ) : event.status === 'ongoing' ? (
                                                        <Badge className="border-emerald-500/30 bg-emerald-500/15 text-emerald-500 gap-1.5 text-xs">
                                                            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                                                            Ongoing
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="secondary" className="text-xs">
                                                            Upcoming
                                                        </Badge>
                                                    )}
                                                </div>

                                                <CardTitle className="text-base sm:text-lg font-semibold line-clamp-2 mt-2 group-hover:text-primary transition-colors">
                                                    {event.title}
                                                </CardTitle>

                                                <CardDescription className="space-y-1 text-xs pt-1">
                                                    <div className="flex items-center gap-1.5 text-muted-foreground">
                                                        <Calendar className="size-3.5 shrink-0 text-muted-foreground/80" />
                                                        <span className="truncate">{formatEventDate(event.start_datetime, event.end_datetime)}</span>
                                                    </div>
                                                    {event.venue && (
                                                        <div className="flex items-center gap-1.5 text-muted-foreground">
                                                            <MapPin className="size-3.5 shrink-0 text-muted-foreground/80" />
                                                            <span className="truncate">{event.venue}</span>
                                                        </div>
                                                    )}
                                                </CardDescription>
                                            </CardHeader>

                                            <CardContent className="p-4 sm:p-5 pt-0 space-y-3">
                                                {/* Form Status Badge */}
                                                <div className="flex flex-wrap items-center gap-2">
                                                    {event.is_active ? (
                                                        <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 gap-1 text-[11px] font-normal">
                                                            <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                                                            Accepting Responses
                                                        </Badge>
                                                    ) : event.has_form ? (
                                                        <Badge variant="outline" className="text-muted-foreground gap-1 text-[11px] font-normal">
                                                            <Clock className="size-3" />
                                                            Responses Closed
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="outline" className="text-muted-foreground border-dashed gap-1 text-[11px] font-normal">
                                                            <AlertCircle className="size-3" />
                                                            No Form Created
                                                        </Badge>
                                                    )}
                                                </div>

                                                {/* Responses Count & Average Rating */}
                                                <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-3">
                                                    <span className="flex items-center gap-1.5">
                                                        <Users className="size-3.5 text-primary" />
                                                        <strong>{event.responses_count ?? 0}</strong> response{event.responses_count !== 1 ? 's' : ''}
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                        <Star className="size-3.5 fill-amber-400 text-amber-400" />
                                                        {event.average_rating ? `${event.average_rating} / 5` : 'No ratings'}
                                                    </span>
                                                </div>
                                            </CardContent>

                                            <CardFooter className="p-4 sm:p-5 pt-0 gap-2">
                                                <Button
                                                    onClick={() => selectEvent(event.id)}
                                                    className="w-full gap-1.5 text-xs sm:text-sm h-9"
                                                >
                                                    <span>View Evaluations</span>
                                                    <ArrowRight className="size-4" />
                                                </Button>

                                                {(event.responses_count ?? 0) > 0 && (
                                                    <Button
                                                        asChild
                                                        variant="outline"
                                                        size="icon"
                                                        className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
                                                        title="Download CSV"
                                                    >
                                                        <a href={downloadEvaluations.url(event.id)}>
                                                            <Download className="size-4" />
                                                        </a>
                                                    </Button>
                                                )}
                                            </CardFooter>
                                        </Card>
                                    );
                                })}
                            </div>
                        ) : (
                            /* Empty State */
                            <Card className="flex flex-col items-center justify-center p-8 sm:p-12 text-center border-dashed">
                                <div className="rounded-full bg-muted p-3 text-muted-foreground mb-3">
                                    <ClipboardCheck className="size-8" />
                                </div>
                                <h3 className="text-base sm:text-lg font-semibold">No events found</h3>
                                <p className="text-xs sm:text-sm text-muted-foreground max-w-sm mt-1 mb-4">
                                    {searchQuery || statusFilter !== 'all'
                                        ? 'No events matched your current search or filter criteria. Try resetting your filters.'
                                        : 'You have no published or completed events eligible for evaluations at this time.'}
                                </p>
                                {(searchQuery || statusFilter !== 'all') && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            setSearchQuery('');
                                            setStatusFilter('all');
                                        }}
                                        className="text-xs"
                                    >
                                        Reset Filters
                                    </Button>
                                )}
                            </Card>
                        )}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
