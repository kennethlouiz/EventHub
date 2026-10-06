import { Head, useForm } from '@inertiajs/react';
import { GripVertical, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';

import { edit as evaluationFormEdit, update as evaluationFormUpdate } from '@/actions/App/Http/Controllers/Organization/EvaluationFormController';
import { index as eventsIndex, show } from '@/actions/App/Http/Controllers/Organization/EventController';
import InputError from '@/components/input-error';
import LastActorNote from '@/components/last-actor-note';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import type {
    BreadcrumbItem,
    EvaluationFormResource,
    EvaluationQuestionResource,
    EvaluationQuestionType,
    EventResource,
} from '@/types';

interface QuestionDraft {
    key: string;
    id: number | null;
    question_text: string;
    type: EvaluationQuestionType;
    options: string[];
    is_required: boolean;
}

interface EvaluationFormPageProps {
    event: { data: EventResource };
    form: { data: EvaluationFormResource };
    questionTypes: EvaluationQuestionType[];
}

interface EvaluationFormData {
    title: string;
    description: string;
    is_active: boolean;
    questions: Array<{
        id: number | null;
        question_text: string;
        type: EvaluationQuestionType;
        options: string[];
        is_required: boolean;
        order: number;
    }>;
}

function createDraft(overrides: Partial<QuestionDraft> = {}): QuestionDraft {
    return {
        key: crypto.randomUUID(),
        id: null,
        question_text: '',
        type: 'rating',
        options: ['', ''],
        is_required: true,
        ...overrides,
    };
}

function draftsFromQuestions(questions: EvaluationQuestionResource[]): QuestionDraft[] {
    return questions.map((question) =>
        createDraft({
            id: question.id,
            question_text: question.question_text,
            type: question.type,
            options:
                question.type === 'multiple_choice'
                    ? question.options.length > 0
                        ? question.options
                        : ['', '']
                    : ['', ''],
            is_required: question.is_required,
        }),
    );
}

export default function EvaluationFormPage({ event: eventProp, form: formProp }: EvaluationFormPageProps) {
    const event = eventProp.data;
    const form = formProp.data;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: show.url(event.id) },
        { title: 'Evaluation Form', href: evaluationFormEdit.url(event.id) },
    ];

    const { data, setData, put, processing, errors, transform } = useForm<EvaluationFormData>({
        title: form.title,
        description: form.description ?? '',
        is_active: form.is_active,
        questions: draftsFromQuestions(form.questions ?? []).map((question, order) => ({
            id: question.id,
            question_text: question.question_text,
            type: question.type,
            options: question.options,
            is_required: question.is_required,
            order,
        })),
    });

    const drafts = useMemo(() => {
        return data.questions.map((question, index) => ({
            key: `q-${question.id ?? 'new'}-${index}`,
            id: question.id,
            question_text: question.question_text,
            type: question.type,
            options: question.options,
            is_required: question.is_required,
        }));
    }, [data.questions]);

    const updateQuestion = (index: number, patch: Partial<QuestionDraft>) => {
        setData(
            'questions',
            data.questions.map((question, i) =>
                i === index
                    ? {
                          ...question,
                          ...patch,
                          options: patch.options ?? question.options,
                      }
                    : question,
            ),
        );
    };

    const addQuestion = () => {
        setData('questions', [
            ...data.questions,
            {
                id: null,
                question_text: '',
                type: 'rating',
                options: ['', ''],
                is_required: true,
                order: data.questions.length,
            },
        ]);
    };

    const removeQuestion = (index: number) => {
        setData(
            'questions',
            data.questions
                .filter((_, i) => i !== index)
                .map((question, order) => ({
                    ...question,
                    order,
                })),
        );
    };

    const moveQuestion = (index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= data.questions.length) {
            return;
        }

        const next = [...data.questions];
        const [item] = next.splice(index, 1);
        next.splice(target, 0, item);
        setData(
            'questions',
            next.map((question, order) => ({ ...question, order })),
        );
    };

    const updateOption = (questionIndex: number, optionIndex: number, value: string) => {
        const options = [...data.questions[questionIndex].options];
        options[optionIndex] = value;
        updateQuestion(questionIndex, { options });
    };

    const addOption = (questionIndex: number) => {
        updateQuestion(questionIndex, {
            options: [...data.questions[questionIndex].options, ''],
        });
    };

    const removeOption = (questionIndex: number, optionIndex: number) => {
        const options = data.questions[questionIndex].options.filter((_, i) => i !== optionIndex);
        updateQuestion(questionIndex, {
            options: options.length >= 2 ? options : [...options, ''],
        });
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        transform((formData) => ({
            title: formData.title,
            description: formData.description,
            is_active: formData.is_active,
            questions: formData.questions.map((question, order) => ({
                id: question.id,
                question_text: question.question_text,
                type: question.type,
                options:
                    question.type === 'multiple_choice'
                        ? question.options.map((option) => option.trim()).filter(Boolean)
                        : [],
                is_required: question.is_required,
                order,
            })),
        }));

        put(evaluationFormUpdate.url(event.id), {
            preserveScroll: true,
        });
    };

    const fieldError = (index: number, field: string): string | undefined => {
        return errors[`questions.${index}.${field}` as keyof typeof errors] as string | undefined;
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.title} · Evaluation Form`} />
            <EventWorkspaceLayout event={event}>
                <form onSubmit={submit} className="space-y-6">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                            <h3 className="text-lg font-semibold tracking-tight">Evaluation Form</h3>
                            <p className="text-sm text-muted-foreground">
                                Draft questions during the event. Students can answer after the event starts, until you turn accepting responses off.
                            </p>
                            <LastActorNote actor={form.last_actor} />
                        </div>
                        <Button type="button" variant="outline" size="sm" onClick={addQuestion}>
                            <Plus className="mr-1 h-4 w-4" />
                            Add question
                        </Button>
                    </div>

                    <div className="space-y-4 rounded-xl border border-border/70 bg-card p-4 md:p-5">
                        <div className="space-y-2">
                            <Label htmlFor="evaluation-title">Title</Label>
                            <Input
                                id="evaluation-title"
                                value={data.title}
                                maxLength={255}
                                onChange={(e) => setData('title', e.target.value)}
                            />
                            <InputError message={errors.title} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="evaluation-description">Description</Label>
                            <Textarea
                                id="evaluation-description"
                                value={data.description}
                                maxLength={5000}
                                onChange={(e) => setData('description', e.target.value)}
                                rows={2}
                                placeholder="Optional instructions for students"
                            />
                            <InputError message={errors.description} />
                        </div>
                        <label className="flex items-start gap-2 text-sm">
                            <Checkbox
                                checked={data.is_active}
                                onCheckedChange={(checked) => setData('is_active', checked === true)}
                                className="mt-0.5"
                            />
                            <span>
                                <span className="font-medium">Accepting responses.</span>
                                <span className="block text-muted-foreground">
                                    Students can answer after the event starts, until you turn this off.
                                </span>
                            </span>
                        </label>
                        <InputError message={errors.is_active} />
                    </div>

                    {drafts.length === 0 && (
                        <div className="rounded-xl border border-dashed border-border/70 px-6 py-12 text-center">
                            <p className="text-sm text-muted-foreground">
                                No evaluation questions yet. Add rating, text, or multiple choice questions.
                            </p>
                            <Button type="button" className="mt-4" variant="secondary" onClick={addQuestion}>
                                <Plus className="mr-1 h-4 w-4" />
                                Add your first question
                            </Button>
                        </div>
                    )}

                    <div className="space-y-4">
                        {drafts.map((question, index) => (
                            <div
                                key={question.key}
                                className="space-y-4 rounded-xl border border-border/70 bg-card p-4 md:p-5"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                                        <GripVertical className="h-4 w-4" />
                                        Question {index + 1}
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            disabled={index === 0}
                                            onClick={() => moveQuestion(index, -1)}
                                        >
                                            Up
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            disabled={index === drafts.length - 1}
                                            onClick={() => moveQuestion(index, 1)}
                                        >
                                            Down
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="text-destructive"
                                            onClick={() => removeQuestion(index)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor={`question-text-${index}`}>Question</Label>
                                    <Textarea
                                        id={`question-text-${index}`}
                                        value={question.question_text}
                                        maxLength={1000}
                                        onChange={(e) =>
                                            updateQuestion(index, { question_text: e.target.value })
                                        }
                                        placeholder="What should attendees answer?"
                                        rows={2}
                                    />
                                    <InputError message={fieldError(index, 'question_text')} />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-2">
                                        <Label>Type</Label>
                                        <Select
                                            value={question.type}
                                            onValueChange={(value: EvaluationQuestionType) =>
                                                updateQuestion(index, {
                                                    type: value,
                                                    options:
                                                        value === 'multiple_choice'
                                                            ? question.options.length >= 2
                                                                ? question.options
                                                                : ['', '']
                                                            : question.options,
                                                })
                                            }
                                        >
                                            <SelectTrigger className="w-full">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="rating">Rating (1–5)</SelectItem>
                                                <SelectItem value="text">Short / long text</SelectItem>
                                                <SelectItem value="multiple_choice">
                                                    Multiple choice
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <InputError message={fieldError(index, 'type')} />
                                    </div>

                                    <div className="flex items-end pb-2">
                                        <label className="flex items-center gap-2 text-sm">
                                            <Checkbox
                                                checked={question.is_required}
                                                onCheckedChange={(checked) =>
                                                    updateQuestion(index, {
                                                        is_required: checked === true,
                                                    })
                                                }
                                            />
                                            Required
                                        </label>
                                    </div>
                                </div>

                                {question.type === 'multiple_choice' && (
                                    <div className="space-y-3">
                                        <Label>Options</Label>
                                        {question.options.map((option, optionIndex) => (
                                            <div key={optionIndex} className="flex items-center gap-2">
                                                <Input
                                                    value={option}
                                                    maxLength={255}
                                                    onChange={(e) =>
                                                        updateOption(index, optionIndex, e.target.value)
                                                    }
                                                    placeholder={`Option ${optionIndex + 1}`}
                                                />
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    disabled={question.options.length <= 2}
                                                    onClick={() => removeOption(index, optionIndex)}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        ))}
                                        <InputError message={fieldError(index, 'options')} />
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => addOption(index)}
                                        >
                                            <Plus className="mr-1 h-4 w-4" />
                                            Add option
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-end gap-3 border-t border-border pt-4">
                        <Button type="submit" disabled={processing}>
                            {processing ? 'Saving...' : 'Save evaluation form'}
                        </Button>
                    </div>
                </form>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
