import { Head, useForm } from '@inertiajs/react';
import {
    CheckSquare,
    ChevronDown,
    CircleDot,
    GripVertical,
    ListFilter,
    Plus,
    Trash2,
} from 'lucide-react';
import { useMemo } from 'react';

import { index as eventsIndex, show } from '@/actions/App/Http/Controllers/Organization/EventController';
import {
    edit as registrationFormEdit,
    update as registrationFormUpdate,
} from '@/actions/App/Http/Controllers/Organization/RegistrationFormController';
import InputError from '@/components/input-error';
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
import { isEventCompleted } from '@/lib/event-registration';
import type { BreadcrumbItem, EventResource, RegistrationQuestionResource } from '@/types';

type QuestionType = 'text' | 'multiple_choice' | 'dropdown' | 'checkbox';

function hasQuestionOptions(type: QuestionType): boolean {
    return (
        type === 'multiple_choice' ||
        type === 'dropdown' ||
        type === 'checkbox'
    );
}

interface QuestionDraft {
    key: string;
    id: number | null;
    question_text: string;
    type: QuestionType;
    options: string[];
    is_required: boolean;
}

interface RegistrationFormPageProps {
    event: { data: EventResource };
    questions: { data: RegistrationQuestionResource[] };
    questionTypes: QuestionType[];
}

interface RegistrationFormData {
    questions: Array<{
        id: number | null;
        question_text: string;
        type: QuestionType;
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
        type: 'text',
        options: ['', ''],
        is_required: true,
        ...overrides,
    };
}

function draftsFromQuestions(questions: RegistrationQuestionResource[]): QuestionDraft[] {
    return questions.map((question) =>
        createDraft({
            id: question.id,
            question_text: question.question_text,
            type: question.type,
            options: hasQuestionOptions(question.type)
                ? (question.options.length > 0 ? question.options : ['', ''])
                : ['', ''],
            is_required: question.is_required,
        }),
    );
}

export default function RegistrationFormPage({
    event: eventProp,
    questions,
}: RegistrationFormPageProps) {
    const event = eventProp.data;
    const concluded = isEventCompleted(event);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: show.url(event.id) },
        { title: 'Registration Form', href: registrationFormEdit.url(event.id) },
    ];

    const { data, setData, put, processing, errors, transform } = useForm<RegistrationFormData>({
        questions: draftsFromQuestions(questions.data).map((question, order) => ({
            id: question.id,
            question_text: question.question_text,
            type: question.type,
            options: question.options,
            is_required: question.is_required,
            order,
        })),
    });

    // Keep local draft keys stable for React list rendering while syncing form payload.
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
                type: 'text',
                options: ['', ''],
                is_required: true,
                order: data.questions.length,
            },
        ]);
    };

    const removeQuestion = (index: number) => {
        setData(
            'questions',
            data.questions.filter((_, i) => i !== index).map((question, order) => ({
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
            questions: formData.questions.map((question, order) => ({
                id: question.id,
                question_text: question.question_text,
                type: question.type,
                options: hasQuestionOptions(question.type)
                    ? question.options.map((option) => option.trim()).filter(Boolean)
                    : [],
                is_required: question.is_required,
                order,
            })),
        }));

        put(registrationFormUpdate.url(event.id), {
            preserveScroll: true,
        });
    };

    const fieldError = (index: number, field: string): string | undefined => {
        return errors[`questions.${index}.${field}` as keyof typeof errors] as string | undefined;
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.title} · Registration Form`} />
            <EventWorkspaceLayout event={event}>
                <form onSubmit={submit} className="space-y-6">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                            <h3 className="text-lg font-semibold tracking-tight">Registration Form</h3>
                            <p className="text-sm text-muted-foreground">
                                {concluded
                                    ? 'This event has concluded. The registration form remains viewable.'
                                    : 'Add optional questions students answer when they register.'}
                            </p>
                        </div>
                        <Button type="button" variant="outline" size="sm" onClick={addQuestion} disabled={concluded}>
                            <Plus className="mr-1 h-4 w-4" />
                            Add question
                        </Button>
                    </div>

                    {drafts.length === 0 && (
                        <div className="rounded-xl border border-dashed border-border/70 px-6 py-12 text-center">
                            <p className="text-sm text-muted-foreground">
                                No registration questions yet. Students can register without answering anything.
                            </p>
                            <Button type="button" className="mt-4" variant="secondary" onClick={addQuestion} disabled={concluded}>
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
                                            disabled={concluded || index === 0}
                                            onClick={() => moveQuestion(index, -1)}
                                        >
                                            Up
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            disabled={concluded || index === drafts.length - 1}
                                            onClick={() => moveQuestion(index, 1)}
                                        >
                                            Down
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="text-destructive"
                                            disabled={concluded}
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
                                        placeholder="What should students answer?"
                                        rows={2}
                                        disabled={concluded}
                                    />
                                    <InputError message={fieldError(index, 'question_text')} />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-2">
                                        <Label>Type</Label>
                                        <Select
                                            value={question.type}
                                            disabled={concluded}
                                            onValueChange={(value: QuestionType) =>
                                                updateQuestion(index, {
                                                    type: value,
                                                    options: hasQuestionOptions(value)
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
                                                <SelectItem value="text">Short / long text</SelectItem>
                                                <SelectItem value="multiple_choice">
                                                    Multiple choice (single select)
                                                </SelectItem>
                                                <SelectItem value="dropdown">
                                                    Dropdown (single select)
                                                </SelectItem>
                                                <SelectItem value="checkbox">
                                                    Checkboxes (multi-select)
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <InputError message={fieldError(index, 'type')} />
                                    </div>

                                    <div className="flex items-end pb-2">
                                        <label className="flex items-center gap-2 text-sm">
                                            <Checkbox
                                                checked={question.is_required}
                                                disabled={concluded}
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

                                {hasQuestionOptions(question.type) && (
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <Label>Options</Label>
                                            <span className="text-xs text-muted-foreground">
                                                {question.type === 'multiple_choice' &&
                                                    'Single selection with radio buttons.'}
                                                {question.type === 'dropdown' &&
                                                    'Single selection from a dropdown menu.'}
                                                {question.type === 'checkbox' &&
                                                    'Students can select multiple choices.'}
                                            </span>
                                        </div>
                                        {question.options.map((option, optionIndex) => (
                                            <div key={optionIndex} className="flex items-center gap-2">
                                                <div className="text-muted-foreground/60 shrink-0">
                                                    {question.type === 'multiple_choice' && (
                                                        <CircleDot className="h-4 w-4" />
                                                    )}
                                                    {question.type === 'dropdown' && (
                                                        <ChevronDown className="h-4 w-4" />
                                                    )}
                                                    {question.type === 'checkbox' && (
                                                        <CheckSquare className="h-4 w-4" />
                                                    )}
                                                </div>
                                                <Input
                                                    value={option}
                                                    maxLength={255}
                                                    onChange={(e) =>
                                                        updateOption(index, optionIndex, e.target.value)
                                                    }
                                                    placeholder={`Option ${optionIndex + 1}`}
                                                    disabled={concluded}
                                                />
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    disabled={concluded || question.options.length <= 2}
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
                                            disabled={concluded}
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
                        <Button type="submit" disabled={processing || concluded}>
                            {processing ? 'Saving...' : 'Save registration form'}
                        </Button>
                    </div>
                </form>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
