import { Head, Link, router } from '@inertiajs/react';
import { ClipboardCheck, Download, MessageSquare, Search, Star, Users } from 'lucide-react';
import { useMemo, useState } from 'react';

import {
    download as downloadEvaluations,
    index as evaluationsIndex,
    updateStatus,
} from '@/actions/App/Http/Controllers/Organization/EvaluationController';
import { edit as evaluationFormEdit } from '@/actions/App/Http/Controllers/Organization/EvaluationFormController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Evaluation Results', href: '/organization/evaluations' },
];

interface EvaluationEventSummary {
    id: number;
    title: string;
    status?: string;
    end_datetime: string | null;
    has_form: boolean;
    is_active: boolean;
    questions_count: number;
    responses_count: number;
    average_rating: number | null;
}

interface SelectedEvaluation {
    id: number;
    title: string;
    status?: string;
    end_datetime: string | null;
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
                id: number | null;
                name: string | null;
                student_number: string | null;
                department: string | null;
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
    events: EvaluationEventSummary[];
    selectedEventId: number | null;
    selected: SelectedEvaluation | null;
}

function formatDate(value: string | null): string {
    if (!value) {
        return '—';
    }

    return new Date(value).toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

function formatDateTime(value: string | null): string {
    if (!value) {
        return '—';
    }

    return new Date(value).toLocaleString();
}

function countFor(counts: Record<string, number>, key: number | string): number {
    return counts[key] ?? counts[String(key)] ?? 0;
}

function CountBar({ label, count, total }: { label: string; count: number; total: number }) {
    const width = total > 0 ? Math.round((count / total) * 100) : 0;

    return (
        <div className="flex items-center gap-3 text-sm">
            <span className="w-16 shrink-0 truncate sm:w-24">{label}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div className="bg-primary h-2 rounded-full" style={{ width: `${width}%` }} />
            </div>
            <span className="w-8 text-right text-muted-foreground">{count}</span>
        </div>
    );
}

export default function Evaluations({ events, selectedEventId, selected }: EvaluationsPageProps) {
    const [responseQuery, setResponseQuery] = useState('');

    const selectEvent = (eventId: string) => {
        router.get(
            evaluationsIndex.url({ query: { event: eventId } }),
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

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Evaluation Results" />
            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Evaluation Results</h2>
                        <p className="text-muted-foreground">
                            Review summaries, individual responses, and download a spreadsheet. Accepting
                            responses stays on until you turn it off.
                        </p>
                    </div>
                    {events.length > 0 && (
                        <div className="w-full md:w-80">
                            <Select
                                value={selectedEventId ? String(selectedEventId) : undefined}
                                onValueChange={selectEvent}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select an event" />
                                </SelectTrigger>
                                <SelectContent>
                                    {events.map((event) => (
                                        <SelectItem key={event.id} value={String(event.id)}>
                                            <div className="flex items-center gap-2">
                                                <span className="truncate">{event.title}</span>
                                                {event.status && event.status !== 'completed' && (
                                                    <Badge variant="outline" className="text-[10px] uppercase font-bold py-0 px-1.5 border-blue-500/40 text-blue-500 bg-blue-500/5 shrink-0">
                                                        {event.status}
                                                    </Badge>
                                                )}
                                            </div>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}
                </div>

                {events.length === 0 ? (
                    <Card>
                        <CardHeader>
                            <CardTitle>No evaluation results yet</CardTitle>
                            <CardDescription>
                                Evaluation results will appear here once an event is completed or responses are received.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                ) : selected === null ? null : (
                    <div className="space-y-6">
                        <div className="grid gap-4 sm:grid-cols-3">
                            <Card>
                                <CardHeader className="pb-2">
                                    <CardDescription className="flex items-center gap-1.5">
                                        <Users className="size-3.5" /> Responses
                                    </CardDescription>
                                    <CardTitle className="text-3xl">
                                        {selected.form?.responses.length ?? 0}
                                    </CardTitle>
                                </CardHeader>
                            </Card>
                            <Card>
                                <CardHeader className="pb-2">
                                    <CardDescription className="flex items-center gap-1.5">
                                        <Star className="size-3.5" /> Average rating
                                    </CardDescription>
                                    <CardTitle className="text-3xl">
                                        {events.find((event) => event.id === selected.id)?.average_rating ??
                                            '—'}
                                    </CardTitle>
                                </CardHeader>
                            </Card>
                            <Card>
                                <CardHeader className="pb-2">
                                    <CardDescription className="flex items-center gap-1.5">
                                        <ClipboardCheck className="size-3.5" /> Status
                                    </CardDescription>
                                    <CardTitle className="text-xl">
                                        {selected.form === null ? (
                                            'No form'
                                        ) : selected.form.is_active ? (
                                            <span className="text-green-600 dark:text-green-400">
                                                Accepting responses
                                            </span>
                                        ) : (
                                            <span className="text-muted-foreground">
                                                Closed
                                            </span>
                                        )}
                                    </CardTitle>
                                </CardHeader>
                            </Card>
                        </div>

                        <Card>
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
                                                ? `Ended ${formatDate(selected.end_datetime)}`
                                                : `Scheduled until ${formatDate(selected.end_datetime)}`}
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
                                    <label className="flex items-start gap-2 text-sm">
                                        <Checkbox
                                            checked={selected.form.is_active}
                                            onCheckedChange={(checked) =>
                                                toggleAccepting(checked === true)
                                            }
                                            className="mt-0.5"
                                        />
                                        <span>
                                            <span className="font-medium">Accepting responses.</span>
                                            <span className="block text-muted-foreground">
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
                                                            className="space-y-3 rounded-lg border p-4"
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
                                                        className="space-y-2 rounded-lg border p-4"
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
                )}
            </div>
        </AppLayout>
    );
}
