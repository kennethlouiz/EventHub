import { Head, useForm } from '@inertiajs/react';
import {
    Calendar,
    CheckCircle2,
    ChevronDown,
    ClipboardCheck,
    History,
    MapPin,
    Search,
    Star,
} from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';

import { store as storeEvaluation } from '@/actions/App/Http/Controllers/Student/EvaluationController';
import { EventBanner } from '@/components/events/event-banner';
import { QuestionSectionHeading } from '@/components/events/question-section-heading';
import InputError from '@/components/input-error';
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
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/app-layout';
import { formatEventDateRange } from '@/lib/event-datetime';
import { cn } from '@/lib/utils';
import type {
    BreadcrumbItem,
    EvaluationFormResource,
    EvaluationQuestionResource,
} from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Evaluations', href: '/student/evaluations' },
];

interface PendingEvaluation {
    id: number;
    title: string;
    organization: string | null;
    department: string | null;
    banner_image: string | null;
    venue: string | null;
    start_datetime: string | null;
    end_datetime: string | null;
    form: EvaluationFormResource;
}

interface CompletedEvaluation {
    id: number;
    event_id: number | null;
    title: string | null;
    organization: string | null;
    department: string | null;
    banner_image: string | null;
    venue: string | null;
    submitted_at: string | null;
    average_rating: number | null;
    answers: Array<{
        question_id: number;
        question_text: string | null;
        type: string | null;
        answer_text: string | null;
        answer_rating: number | null;
    }>;
}

interface EvaluationsPageProps {
    pending: PendingEvaluation[];
    completed: CompletedEvaluation[];
}

function StarRow({ value, size = 'size-4' }: { value: number; size?: string }) {
    return (
        <span className="inline-flex items-center gap-0.5" aria-hidden>
            {[1, 2, 3, 4, 5].map((rating) => (
                <Star
                    key={rating}
                    className={cn(
                        size,
                        value >= rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-muted-foreground/40',
                    )}
                />
            ))}
        </span>
    );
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

function matchesQuery(
    title: string | null,
    organization: string | null,
    query: string,
): boolean {
    if (query === '') {
        return true;
    }

    const haystack = `${title ?? ''} ${organization ?? ''}`.toLowerCase();

    return haystack.includes(query);
}

export default function Evaluations({
    pending,
    completed,
}: EvaluationsPageProps) {
    const [selected, setSelected] = useState<PendingEvaluation | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState<'pending' | 'completed'>(
        pending.length > 0 ? 'pending' : 'completed',
    );

    const { data, setData, post, processing, errors, reset, clearErrors } =
        useForm<{
            answers: Record<string, string | number>;
        }>({
            answers: {},
        });

    const query = searchQuery.trim().toLowerCase();

    const filteredPending = useMemo(
        () =>
            pending.filter((item) =>
                matchesQuery(item.title, item.organization, query),
            ),
        [pending, query],
    );

    const filteredCompleted = useMemo(
        () =>
            completed.filter((item) =>
                matchesQuery(item.title, item.organization, query),
            ),
        [completed, query],
    );

    const openForm = (item: PendingEvaluation) => {
        const initial: Record<string, string | number> = {};
        for (const question of item.form.questions ?? []) {
            initial[String(question.id)] = '';
        }
        setData('answers', initial);
        clearErrors();
        setSelected(item);
    };

    const closeForm = () => {
        setSelected(null);
        reset();
        clearErrors();
    };

    const setAnswer = (questionId: number, value: string | number) => {
        setData('answers', {
            ...data.answers,
            [String(questionId)]: value,
        });
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!selected) {
            return;
        }

        post(storeEvaluation.url(selected.id), {
            preserveScroll: true,
            onSuccess: () => closeForm(),
        });
    };

    const renderQuestionInput = (question: EvaluationQuestionResource) => {
        const key = String(question.id);
        const value = data.answers[key] ?? '';

        if (question.type === 'rating') {
            return (
                <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((rating) => (
                        <button
                            key={rating}
                            type="button"
                            onClick={() => setAnswer(question.id, rating)}
                            className="rounded-md p-1 transition-colors hover:bg-muted"
                            aria-label={`Rate ${rating}`}
                        >
                            <Star
                                className={cn(
                                    'size-7',
                                    Number(value) >= rating
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-muted-foreground',
                                )}
                            />
                        </button>
                    ))}
                </div>
            );
        }

        if (question.type === 'multiple_choice') {
            return (
                <Select
                    value={
                        typeof value === 'string' && value !== ''
                            ? value
                            : undefined
                    }
                    onValueChange={(next) => setAnswer(question.id, next)}
                >
                    <SelectTrigger>
                        <SelectValue placeholder="Select an option" />
                    </SelectTrigger>
                    <SelectContent>
                        {question.options.map((option) => (
                            <SelectItem key={option} value={option}>
                                {option}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            );
        }

        return (
            <Textarea
                value={typeof value === 'string' ? value : ''}
                maxLength={5000}
                onChange={(e) => setAnswer(question.id, e.target.value)}
                rows={3}
                placeholder="Write your answer"
            />
        );
    };

    const answeredCount = selected
        ? (selected.form.questions ?? []).filter((question) => {
              const value = data.answers[String(question.id)];

              return value !== '' && value !== undefined;
          }).length
        : 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Evaluations" />
            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col space-y-4 p-3 md:p-6">
                <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm md:flex-row md:items-center md:justify-between md:p-4">
                    <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-primary/10 p-2 text-primary">
                            <ClipboardCheck className="h-5 w-5" />
                        </div>
                        <div>
                            <h2 className="text-xl leading-none font-bold tracking-tight">
                                Evaluations
                            </h2>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Feedback for events you attended
                            </p>
                        </div>
                    </div>
                    <div className="relative w-full md:w-80">
                        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search events or organizations..."
                            className="h-9 rounded-xl bg-background pl-10 text-xs"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                <Tabs
                    value={activeTab}
                    onValueChange={(value) =>
                        setActiveTab(value as 'pending' | 'completed')
                    }
                    className="gap-4"
                >
                    <TabsList className="inline-flex h-11 w-full items-center justify-start rounded-xl border border-border/60 bg-muted/80 p-1 text-muted-foreground sm:w-auto">
                        <TabsTrigger
                            value="pending"
                            className="inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                        >
                            <ClipboardCheck className="size-3.5" />
                            Pending
                            <Badge variant="secondary">{pending.length}</Badge>
                        </TabsTrigger>
                        <TabsTrigger
                            value="completed"
                            className="inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                        >
                            <History className="size-3.5" />
                            Completed
                            <Badge variant="secondary">
                                {completed.length}
                            </Badge>
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="pending">
                        {filteredPending.length === 0 ? (
                            <Card>
                                <CardContent className="flex flex-col items-center py-16 text-center">
                                    <ClipboardCheck className="mb-3 size-10 text-muted-foreground/40" />
                                    <p className="font-semibold">
                                        {pending.length === 0
                                            ? 'No pending evaluations'
                                            : 'No matching evaluations'}
                                    </p>
                                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                        {pending.length === 0
                                            ? 'Forms appear here after your attendance is recorded and the organization opens evaluation.'
                                            : 'Try another event or organization name.'}
                                    </p>
                                </CardContent>
                            </Card>
                        ) : (
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                                {filteredPending.map((item) => {
                                    const questionCount =
                                        item.form.questions?.length ?? 0;

                                    return (
                                        <Card
                                            key={item.id}
                                            className="flex h-full flex-col overflow-hidden border-border transition-all hover:shadow-md"
                                        >
                                            <EventBanner
                                                src={item.banner_image}
                                                alt={item.title}
                                                department={item.department}
                                                className="h-36 w-full"
                                            />
                                            <CardHeader className="pb-2">
                                                <CardTitle className="line-clamp-2">
                                                    {item.title}
                                                </CardTitle>
                                                <CardDescription className="font-medium text-primary">
                                                    {item.organization ??
                                                        'Organization'}
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent className="flex-1 space-y-2 text-sm text-muted-foreground">
                                                <p className="flex items-center gap-2">
                                                    <Calendar className="size-4 shrink-0" />
                                                    {formatEventDateRange(
                                                        item.start_datetime,
                                                        item.end_datetime,
                                                    )}
                                                </p>
                                                <p className="flex items-center gap-2">
                                                    <MapPin className="size-4 shrink-0" />
                                                    <span className="line-clamp-1">
                                                        {item.venue ??
                                                            'Venue TBA'}
                                                    </span>
                                                </p>
                                                <Badge variant="secondary">
                                                    {questionCount}{' '}
                                                    {questionCount === 1
                                                        ? 'question'
                                                        : 'questions'}
                                                </Badge>
                                            </CardContent>
                                            <CardFooter>
                                                <Button
                                                    className="w-full"
                                                    onClick={() =>
                                                        openForm(item)
                                                    }
                                                >
                                                    Evaluate event
                                                </Button>
                                            </CardFooter>
                                        </Card>
                                    );
                                })}
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="completed" className="space-y-3">
                        {filteredCompleted.length === 0 ? (
                            <Card>
                                <CardContent className="flex flex-col items-center py-16 text-center">
                                    <History className="mb-3 size-10 text-muted-foreground/40" />
                                    <p className="font-semibold">
                                        {completed.length === 0
                                            ? 'No submitted evaluations'
                                            : 'No matching evaluations'}
                                    </p>
                                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                        {completed.length === 0
                                            ? 'Your answers will stay here after you submit a form.'
                                            : 'Try another event or organization name.'}
                                    </p>
                                </CardContent>
                            </Card>
                        ) : (
                            filteredCompleted.map((item) => (
                                <Card key={item.id} className="overflow-hidden">
                                    <Collapsible>
                                        <div className="flex flex-col sm:flex-row">
                                            <EventBanner
                                                src={item.banner_image}
                                                alt={item.title ?? 'Event'}
                                                department={item.department}
                                                className="h-28 w-full sm:h-auto sm:w-40"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <CardHeader className="pb-3">
                                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                                        <div className="min-w-0 space-y-1">
                                                            <CardTitle className="line-clamp-2">
                                                                {item.title}
                                                            </CardTitle>
                                                            <CardDescription>
                                                                {item.organization ??
                                                                    'Organization'}{' '}
                                                                · Submitted{' '}
                                                                {formatDate(
                                                                    item.submitted_at,
                                                                )}
                                                            </CardDescription>
                                                            {item.venue && (
                                                                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                                                                    <MapPin className="size-3" />
                                                                    {item.venue}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            {item.average_rating !=
                                                                null && (
                                                                <div className="flex items-center gap-2 rounded-full border border-border bg-muted/40 px-2.5 py-1">
                                                                    <StarRow
                                                                        value={
                                                                            item.average_rating
                                                                        }
                                                                    />
                                                                    <span className="text-xs font-semibold">
                                                                        {
                                                                            item.average_rating
                                                                        }
                                                                    </span>
                                                                </div>
                                                            )}
                                                            <CollapsibleTrigger
                                                                asChild
                                                            >
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                >
                                                                    Answers
                                                                    <ChevronDown className="ml-1 size-4" />
                                                                </Button>
                                                            </CollapsibleTrigger>
                                                        </div>
                                                    </div>
                                                </CardHeader>
                                                <CollapsibleContent>
                                                    <CardContent className="space-y-3 pt-0">
                                                        {item.answers.map(
                                                            (answer) => (
                                                                <div
                                                                    key={
                                                                        answer.question_id
                                                                    }
                                                                    className="rounded-xl border border-border/70 bg-muted/20 p-3"
                                                                >
                                                                    <p className="text-sm text-muted-foreground">
                                                                        {
                                                                            answer.question_text
                                                                        }
                                                                    </p>
                                                                    {answer.answer_rating !=
                                                                    null ? (
                                                                        <div className="mt-2 flex items-center gap-2">
                                                                            <StarRow
                                                                                value={
                                                                                    answer.answer_rating
                                                                                }
                                                                            />
                                                                            <span className="text-sm font-medium">
                                                                                {
                                                                                    answer.answer_rating
                                                                                }
                                                                                /5
                                                                            </span>
                                                                        </div>
                                                                    ) : (
                                                                        <p className="mt-1 text-sm font-medium">
                                                                            {answer.answer_text ??
                                                                                '—'}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            ),
                                                        )}
                                                    </CardContent>
                                                </CollapsibleContent>
                                            </div>
                                        </div>
                                    </Collapsible>
                                </Card>
                            ))
                        )}
                    </TabsContent>
                </Tabs>
            </div>

            <Dialog
                open={selected !== null}
                onOpenChange={(open) => !open && closeForm()}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>
                            {selected?.form.title ?? 'Evaluation'}
                        </DialogTitle>
                        <DialogDescription>
                            {selected?.title}
                            {selected?.organization
                                ? ` · ${selected.organization}`
                                : ''}
                            . {answeredCount} of{' '}
                            {selected?.form.questions?.length ?? 0} answered.
                        </DialogDescription>
                    </DialogHeader>

                    {selected && (
                        <form onSubmit={submit} className="space-y-4">
                            {(selected.form.questions ?? []).map(
                                (question, index) => (
                                    <Fragment key={question.id}>
                                        <QuestionSectionHeading sectionId={question.section_id} previousSectionId={selected.form.questions?.[index - 1]?.section_id} sections={selected.form.sections} />
                                    <div
                                        key={question.id}
                                        className="space-y-2 rounded-xl border border-border/70 bg-muted/20 p-3"
                                    >
                                        <Label>
                                            <span className="mr-2 text-muted-foreground">
                                                {index + 1}.
                                            </span>
                                            {question.question_text}
                                            {question.is_required ? ' *' : ''}
                                        </Label>
                                        {renderQuestionInput(question)}
                                        <InputError
                                            message={
                                                errors[
                                                    `answers.${question.id}` as keyof typeof errors
                                                ] as string | undefined
                                            }
                                        />
                                    </div>
                                    </Fragment>
                                ),
                            )}

                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={closeForm}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={processing}>
                                    <CheckCircle2 className="mr-2 size-4" />
                                    {processing
                                        ? 'Submitting...'
                                        : 'Submit evaluation'}
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
