import { Link, router } from '@inertiajs/react';
import { ClipboardCheck, MessageSquare, Star, Users } from 'lucide-react';
import { updateStatus } from '@/actions/App/Http/Controllers/Organization/EvaluationController';
import { edit as evaluationFormEdit } from '@/actions/App/Http/Controllers/Organization/EvaluationFormController';
import { EvaluationDownloadMenu } from '@/components/events/evaluation-download-menu';
import { EvaluationRatingSummary } from '@/components/events/evaluation-rating-summary';
import { EvaluationResponsesTable } from '@/components/events/evaluation-responses-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export interface SelectedEvaluation {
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
            section_id?: number | null;
            section_title?: string | null;
        }>;
        aggregates: Array<{
            question_id: number;
            question_text: string;
            type: string;
            average_rating: number | null;
            section_label?: string | null;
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

export function EvaluationConsole({
    selected,
    averageRating,
    workspace = false,
}: {
    selected: SelectedEvaluation;
    averageRating: number | null;
    workspace?: boolean;
}) {
    function toggleAccepting(checked: boolean) {
        router.patch(
            updateStatus.url(selected.id),
            {
                is_active: checked,
                ...(workspace ? { return_to: 'event' } : {}),
            },
            { preserveScroll: true },
        );
    }
    return (
        <div className="space-y-6">
            {/* Top 3 Summary Stats Cards */}
            <div className="grid gap-4 sm:grid-cols-3">
                <Card className="bg-card/60 backdrop-blur-sm">
                    <CardHeader className="pb-2">
                        <CardDescription className="flex items-center gap-1.5">
                            <Users className="size-3.5 text-primary" />{' '}
                            Responses
                        </CardDescription>
                        <CardTitle className="text-3xl">
                            {selected.form?.responses.length ?? 0}
                        </CardTitle>
                    </CardHeader>
                </Card>
                <Card className="bg-card/60 backdrop-blur-sm">
                    <CardHeader className="pb-2">
                        <CardDescription className="flex items-center gap-1.5">
                            <Star className="size-3.5 fill-amber-400 text-amber-400" />{' '}
                            Average Rating
                        </CardDescription>
                        <CardTitle className="text-3xl">
                            {averageRating ? `${averageRating} / 5` : '—'}
                        </CardTitle>
                    </CardHeader>
                </Card>
                <Card className="bg-card/60 backdrop-blur-sm">
                    <CardHeader className="pb-2">
                        <CardDescription className="flex items-center gap-1.5">
                            <ClipboardCheck className="size-3.5 text-primary" />{' '}
                            Status
                        </CardDescription>
                        <CardTitle className="text-xl">
                            {selected.form === null ? (
                                <span className="text-muted-foreground">
                                    No form
                                </span>
                            ) : selected.form.is_active ? (
                                <span className="flex items-center gap-1.5 text-lg text-emerald-600 dark:text-emerald-400">
                                    <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                                    Accepting responses
                                </span>
                            ) : (
                                <span className="text-lg text-muted-foreground">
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
                            <div className="flex flex-wrap items-center gap-2">
                                <CardTitle>{selected.title}</CardTitle>
                                {selected.status &&
                                    selected.status !== 'completed' && (
                                        <Badge
                                            variant="outline"
                                            className="border-blue-500/40 bg-blue-500/5 px-2 py-0.5 text-xs font-bold text-blue-500 uppercase"
                                        >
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
                            <EvaluationDownloadMenu
                                eventId={selected.id}
                                status={selected.status}
                                hasForm={selected.form !== null}
                                responsesCount={
                                    selected.form?.responses.length ?? 0
                                }
                            />
                            {!workspace && (
                                <Button asChild variant="outline">
                                    <Link
                                        href={evaluationFormEdit.url(
                                            selected.id,
                                        )}
                                    >
                                        Manage evaluation form
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </div>
                    {selected.form && (
                        <label className="flex cursor-pointer items-start gap-2.5 text-sm select-none">
                            <Checkbox
                                checked={selected.form.is_active}
                                onCheckedChange={(checked) =>
                                    toggleAccepting(checked === true)
                                }
                                className="mt-0.5"
                            />
                            <span>
                                <span className="font-medium text-foreground">
                                    Accept Responses
                                </span>
                                <span className="mt-0.5 block text-xs text-muted-foreground">
                                    Students can answer after the event starts,
                                    until you turn this off.
                                </span>
                            </span>
                        </label>
                    )}
                </CardHeader>
                <CardContent>
                    {!selected.form ? (
                        <p className="text-sm text-muted-foreground">
                            No evaluation form yet. Open the form builder to add
                            questions and enable evaluation.
                        </p>
                    ) : (
                        <Tabs defaultValue="summary" className="gap-4">
                            <TabsList className="grid h-auto w-full max-w-md grid-cols-2">
                                <TabsTrigger value="summary">
                                    Summary
                                </TabsTrigger>
                                <TabsTrigger
                                    value="individual"
                                    className="gap-2"
                                >
                                    <MessageSquare className="size-4" />
                                    Individual
                                    <Badge variant="secondary">
                                        {selected.form.responses.length}
                                    </Badge>
                                </TabsTrigger>
                            </TabsList>

                            <TabsContent value="summary" className="space-y-4">
                                <EvaluationRatingSummary
                                    aggregates={selected.form.aggregates}
                                    responsesCount={
                                        selected.form.responses.length
                                    }
                                    download={null}
                                />
                                {selected.form.aggregates.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                        Add questions in the form builder to see
                                        a summary.
                                    </p>
                                ) : (
                                    selected.form.aggregates.map(
                                        (aggregate) => {
                                            const ratingTotal = [
                                                1, 2, 3, 4, 5,
                                            ].reduce(
                                                (sum, score) =>
                                                    sum +
                                                    countFor(
                                                        aggregate.rating_counts ??
                                                            {},
                                                        score,
                                                    ),
                                                0,
                                            );
                                            const optionTotal = Object.values(
                                                aggregate.option_counts,
                                            ).reduce(
                                                (sum, count) => sum + count,
                                                0,
                                            );

                                            return (
                                                <div
                                                    key={aggregate.question_id}
                                                    className="space-y-3 rounded-lg border bg-card/50 p-4"
                                                >
                                                    <div>
                                                        <p className="font-medium">
                                                            {
                                                                aggregate.question_text
                                                            }
                                                        </p>
                                                        <p className="mt-1 text-xs tracking-wide text-muted-foreground uppercase">
                                                            {aggregate.type.replace(
                                                                '_',
                                                                ' ',
                                                            )}
                                                        </p>
                                                    </div>
                                                    {aggregate.type ===
                                                        'rating' && (
                                                        <div className="space-y-2">
                                                            <p className="text-sm">
                                                                Average:{' '}
                                                                <span className="font-semibold">
                                                                    {aggregate.average_rating ??
                                                                        '—'}
                                                                </span>
                                                            </p>
                                                            {[
                                                                5, 4, 3, 2, 1,
                                                            ].map((score) => (
                                                                <CountBar
                                                                    key={score}
                                                                    label={`${score} ★`}
                                                                    count={countFor(
                                                                        aggregate.rating_counts ??
                                                                            {},
                                                                        score,
                                                                    )}
                                                                    total={
                                                                        ratingTotal
                                                                    }
                                                                />
                                                            ))}
                                                        </div>
                                                    )}
                                                    {aggregate.type ===
                                                        'multiple_choice' && (
                                                        <div className="space-y-2">
                                                            {Object.entries(
                                                                aggregate.option_counts,
                                                            ).map(
                                                                ([
                                                                    option,
                                                                    count,
                                                                ]) => (
                                                                    <CountBar
                                                                        key={
                                                                            option
                                                                        }
                                                                        label={
                                                                            option
                                                                        }
                                                                        count={
                                                                            count
                                                                        }
                                                                        total={
                                                                            optionTotal
                                                                        }
                                                                    />
                                                                ),
                                                            )}
                                                        </div>
                                                    )}
                                                    {aggregate.type ===
                                                        'text' && (
                                                        <div className="max-h-72 space-y-2 overflow-y-auto">
                                                            {aggregate
                                                                .text_answers
                                                                .length ===
                                                            0 ? (
                                                                <p className="text-sm text-muted-foreground">
                                                                    No text
                                                                    answers yet.
                                                                </p>
                                                            ) : (
                                                                aggregate.text_answers.map(
                                                                    (
                                                                        answer,
                                                                        index,
                                                                    ) => (
                                                                        <p
                                                                            key={`${aggregate.question_id}-${index}`}
                                                                            className="rounded-md bg-muted/50 p-2 text-sm"
                                                                        >
                                                                            {
                                                                                answer
                                                                            }
                                                                        </p>
                                                                    ),
                                                                )
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        },
                                    )
                                )}
                            </TabsContent>

                            <TabsContent
                                value="individual"
                                className="space-y-4"
                            >
                                <EvaluationResponsesTable
                                    key={selected.id}
                                    responses={selected.form.responses}
                                    questions={selected.form.questions}
                                />
                            </TabsContent>
                        </Tabs>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
