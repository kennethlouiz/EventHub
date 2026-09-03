import { Head, useForm } from '@inertiajs/react';
import { CheckCircle2, ChevronDown, ClipboardCheck, History, Search, Star } from 'lucide-react';
import { useMemo, useState } from 'react';

import { store as storeEvaluation } from '@/actions/App/Http/Controllers/Student/EvaluationController';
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
import { cn } from '@/lib/utils';
import type { BreadcrumbItem, EvaluationFormResource, EvaluationQuestionResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Evaluations', href: '/student/evaluations' },
];

interface PendingEvaluation {
    id: number;
    title: string;
    organization: string | null;
    end_datetime: string | null;
    form: EvaluationFormResource;
}

interface CompletedEvaluation {
    id: number;
    event_id: number | null;
    title: string | null;
    organization: string | null;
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

function matchesQuery(title: string | null, organization: string | null, query: string): boolean {
    if (query === '') {
        return true;
    }

    const haystack = `${title ?? ''} ${organization ?? ''}`.toLowerCase();

    return haystack.includes(query);
}

export default function Evaluations({ pending, completed }: EvaluationsPageProps) {
    const [selected, setSelected] = useState<PendingEvaluation | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState<'pending' | 'completed'>(
        pending.length > 0 ? 'pending' : 'completed',
    );

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm<{
        answers: Record<string, string | number>;
    }>({
        answers: {},
    });

    const query = searchQuery.trim().toLowerCase();

    const filteredPending = useMemo(
        () => pending.filter((item) => matchesQuery(item.title, item.organization, query)),
        [pending, query],
    );

    const filteredCompleted = useMemo(
        () => completed.filter((item) => matchesQuery(item.title, item.organization, query)),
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
                    value={typeof value === 'string' && value !== '' ? value : undefined}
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
                onChange={(e) => setAnswer(question.id, e.target.value)}
                rows={3}
                placeholder="Write your answer"
            />
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Evaluations" />
            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col space-y-6 p-4 md:p-8">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight">Evaluations</h2>
                    <p className="text-muted-foreground">
                        Share feedback for events you registered for after the organization enables evaluation.
                    </p>
                </div>

                <div className="relative w-full md:w-96">
                    <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        placeholder="Search events or organizations..."
                        className="pl-10"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>

                <Tabs
                    value={activeTab}
                    onValueChange={(value) => setActiveTab(value as 'pending' | 'completed')}
                    className="gap-4"
                >
                    <TabsList className="grid h-auto w-full max-w-md grid-cols-2">
                        <TabsTrigger value="pending" className="gap-2">
                            <ClipboardCheck className="size-4" />
                            Pending
                            <Badge variant="secondary">{pending.length}</Badge>
                        </TabsTrigger>
                        <TabsTrigger value="completed" className="gap-2">
                            <History className="size-4" />
                            Completed
                            <Badge variant="secondary">{completed.length}</Badge>
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="pending" className="space-y-4">
                        {filteredPending.length === 0 ? (
                            <Card>
                                <CardContent className="pt-6 text-sm text-muted-foreground">
                                    {pending.length === 0
                                        ? 'No pending evaluations right now.'
                                        : 'No pending evaluations match your search.'}
                                </CardContent>
                            </Card>
                        ) : (
                            filteredPending.map((item) => (
                                <Card key={item.id}>
                                    <CardHeader>
                                        <CardTitle>{item.title}</CardTitle>
                                        <CardDescription>
                                            {item.organization ?? 'Organization'} · Ended{' '}
                                            {formatDate(item.end_datetime)}
                                        </CardDescription>
                                    </CardHeader>
                                    <CardFooter>
                                        <Button onClick={() => openForm(item)}>Evaluate event</Button>
                                    </CardFooter>
                                </Card>
                            ))
                        )}
                    </TabsContent>

                    <TabsContent value="completed" className="space-y-3">
                        {filteredCompleted.length === 0 ? (
                            <Card>
                                <CardContent className="pt-6 text-sm text-muted-foreground">
                                    {completed.length === 0
                                        ? 'You have not submitted any evaluations yet.'
                                        : 'No completed evaluations match your search.'}
                                </CardContent>
                            </Card>
                        ) : (
                            filteredCompleted.map((item) => (
                                <Card key={item.id}>
                                    <Collapsible>
                                        <CardHeader className="pb-3">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div>
                                                    <CardTitle>{item.title}</CardTitle>
                                                    <CardDescription>
                                                        {item.organization ?? 'Organization'} · Submitted{' '}
                                                        {formatDate(item.submitted_at)}
                                                    </CardDescription>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {item.average_rating != null && (
                                                        <Badge variant="secondary" className="gap-1">
                                                            <Star className="size-3 fill-current" />
                                                            {item.average_rating}
                                                        </Badge>
                                                    )}
                                                    <CollapsibleTrigger asChild>
                                                        <Button variant="ghost" size="sm">
                                                            View answers
                                                            <ChevronDown className="ml-1 size-4" />
                                                        </Button>
                                                    </CollapsibleTrigger>
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CollapsibleContent>
                                            <CardContent className="space-y-2 pt-0 text-sm">
                                                {item.answers.map((answer) => (
                                                    <div key={answer.question_id}>
                                                        <p className="text-muted-foreground">
                                                            {answer.question_text}
                                                        </p>
                                                        <p className="font-medium">
                                                            {answer.answer_rating != null
                                                                ? `${answer.answer_rating}/5`
                                                                : (answer.answer_text ?? '—')}
                                                        </p>
                                                    </div>
                                                ))}
                                            </CardContent>
                                        </CollapsibleContent>
                                    </Collapsible>
                                </Card>
                            ))
                        )}
                    </TabsContent>
                </Tabs>
            </div>

            <Dialog open={selected !== null} onOpenChange={(open) => !open && closeForm()}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>{selected?.form.title ?? 'Evaluation'}</DialogTitle>
                        <DialogDescription>
                            {selected?.form.description ||
                                'Answer the questions below to submit your evaluation.'}
                        </DialogDescription>
                    </DialogHeader>

                    {selected && (
                        <form onSubmit={submit} className="space-y-5">
                            {(selected.form.questions ?? []).map((question) => (
                                <div key={question.id} className="space-y-2">
                                    <Label>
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
                            ))}

                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={closeForm}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={processing}>
                                    <CheckCircle2 className="mr-2 size-4" />
                                    {processing ? 'Submitting...' : 'Submit evaluation'}
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
