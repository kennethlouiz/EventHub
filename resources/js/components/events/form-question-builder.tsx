import { useForm } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Layers, Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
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
import { useSidebar } from '@/components/ui/sidebar';
import { Textarea } from '@/components/ui/textarea';
import {
    formDrafts,
    hasQuestionOptions,
    orderQuestions,
} from '@/lib/form-builder';
import type {
    FormQuestion,
    QuestionDraft,
    QuestionType,
    SectionDraft,
} from '@/lib/form-builder';
import { cn } from '@/lib/utils';
import type {
    EvaluationFormResource,
    EventResource,
    FormSectionResource,
    RegistrationQuestionResource,
} from '@/types';

type BuilderData = {
    title: string;
    description: string;
    is_active: boolean;
    allows_evaluation_without_attendance: boolean;
    sections: SectionDraft[];
    questions: QuestionDraft[];
};

const QUESTION_LABELS: Record<QuestionType, string> = {
    text: 'Short / long text',
    rating: 'Rating (1-5)',
    multiple_choice: 'Multiple choice (single select)',
    dropdown: 'Dropdown (single select)',
    checkbox: 'Checkboxes (multi-select)',
};

function focusField(element: HTMLElement | null) {
    if (!element) return;
    element.focus({ preventScroll: true });
    element.scrollIntoView({
        block: 'center',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
    });
}

/**
 * Edit registration/evaluation questions without replacing persistent identities.
 *
 * Local keys stabilize React editing and reference sections before server IDs
 * exist. Reordering/deletion is submitted as a complete draft; backend
 * SyncFormQuestions owns persistence, section-removal rules and final limits.
 * Registration-only Other options must stay compatible with answer validation.
 */
export function FormQuestionBuilder({
    mode,
    questions,
    sections = [],
    evaluationForm,
    action,
    disabled = false,
}: {
    mode: 'registration' | 'evaluation';
    questions: FormQuestion[];
    sections?: FormSectionResource[];
    evaluationForm?: EvaluationFormResource;
    action: string;
    disabled?: boolean;
}) {
    const { state: sidebarState } = useSidebar();
    const editorRef = useRef<HTMLFormElement>(null);
    const pendingFocus = useRef<string | null>(null);
    const initialDrafts = formDrafts(questions, sections);
    const {
        data,
        setData,
        put,
        processing,
        errors,
        clearErrors,
        setDefaults,
        transform,
        isDirty,
    } = useForm<BuilderData>({
        ...initialDrafts,
        title: evaluationForm?.title ?? '',
        description: evaluationForm?.description ?? '',
        is_active: evaluationForm?.is_active ?? false,
        allows_evaluation_without_attendance:
            evaluationForm?.allows_evaluation_without_attendance ?? false,
    });
    const [activeSection, setActiveSection] = useState<string | null>(
        initialDrafts.sections.length
            ? initialDrafts.sections[initialDrafts.sections.length - 1].key
            : null,
    );
    const locked = disabled || processing;
    const fieldErrors = errors as Record<string, string>;
    const questionTypes: QuestionType[] =
        mode === 'registration'
            ? ['text', 'multiple_choice', 'dropdown', 'checkbox']
            : ['rating', 'text', 'multiple_choice'];
    const activeTitle =
        data.sections.find((section) => section.key === activeSection)?.title ||
        (activeSection === null ? 'Ungrouped questions' : 'Untitled section');

    useEffect(() => {
        if (!pendingFocus.current) return;
        focusField(document.getElementById(pendingFocus.current));
        pendingFocus.current = null;
    }, [data.questions, data.sections]);

    useEffect(() => {
        const invalid = Array.from(
            editorRef.current?.querySelectorAll<HTMLElement>('[data-field]') ??
                [],
        ).find((node) => {
            const field = node.dataset.field ?? '';
            return (
                Boolean(fieldErrors[field]) ||
                (field.endsWith('.options') &&
                    Object.keys(fieldErrors).some((key) =>
                        key.startsWith(field + '.'),
                    ))
            );
        });
        if (invalid) {
            focusField(
                invalid.matches('input, textarea, button, select')
                    ? invalid
                    : (invalid.querySelector<HTMLElement>(
                          'input, textarea, button, select',
                      ) ?? invalid),
            );
        }
    }, [errors]);

    const updateStructure = (
        nextQuestions: QuestionDraft[],
        nextSections = data.sections,
    ) => {
        if (locked) return;
        clearErrors();
        setData({
            ...data,
            sections: nextSections,
            questions: orderQuestions(nextQuestions, nextSections),
        });
    };

    const addQuestion = () => {
        if (locked || data.questions.length >= 50) return;
        const key = crypto.randomUUID();
        pendingFocus.current = 'question-' + key;
        updateStructure([
            ...data.questions,
            {
                key,
                id: null,
                section_key: activeSection,
                question_text: '',
                type: mode === 'registration' ? 'text' : 'rating',
                options: ['', ''],
                is_required: true,
            },
        ]);
    };

    const addSection = () => {
        if (locked || data.sections.length >= 50) return;
        const key = crypto.randomUUID();
        pendingFocus.current = 'section-' + key;
        setActiveSection(key);
        updateStructure(data.questions, [
            ...data.sections,
            { key, id: null, title: '', description: '' },
        ]);
    };

    const updateSection = (key: string, patch: Partial<SectionDraft>) => {
        if (locked) return;
        setData(
            'sections',
            data.sections.map((section) =>
                section.key === key ? { ...section, ...patch } : section,
            ),
        );
    };

    const moveSection = (index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (locked || target < 0 || target >= data.sections.length) return;
        const next = [...data.sections];
        const [section] = next.splice(index, 1);
        next.splice(target, 0, section);
        pendingFocus.current = 'section-' + section.key;
        updateStructure(data.questions, next);
    };

    const removeSection = (index: number) => {
        if (locked) return;
        const removed = data.sections[index];
        const previous = data.sections[index - 1]?.key ?? null;
        const moving = data.questions
            .filter((question) => question.section_key === removed.key)
            .map((question) => ({ ...question, section_key: previous }));
        const remaining = data.questions.filter(
            (question) => question.section_key !== removed.key,
        );
        setActiveSection(previous);
        updateStructure(
            [...remaining, ...moving],
            data.sections.filter((section) => section.key !== removed.key),
        );
    };

    const updateQuestion = (key: string, patch: Partial<QuestionDraft>) => {
        if (locked) return;
        setData(
            'questions',
            data.questions.map((question) =>
                question.key === key ? { ...question, ...patch } : question,
            ),
        );
    };

    const moveQuestion = (question: QuestionDraft, direction: -1 | 1) => {
        const siblings = data.questions.filter(
            (item) => item.section_key === question.section_key,
        );
        const index = siblings.findIndex((item) => item.key === question.key);
        const target = siblings[index + direction];
        if (locked || !target) return;
        const next = [...data.questions];
        const from = next.findIndex((item) => item.key === question.key);
        const to = next.findIndex((item) => item.key === target.key);
        [next[from], next[to]] = [next[to], next[from]];
        pendingFocus.current = 'question-' + question.key;
        updateStructure(next);
    };

    const changeSection = (
        question: QuestionDraft,
        sectionKey: string | null,
    ) => {
        if (locked) return;
        setActiveSection(sectionKey);
        pendingFocus.current = 'question-' + question.key;
        updateStructure([
            ...data.questions.filter((item) => item.key !== question.key),
            { ...question, section_key: sectionKey },
        ]);
    };

    // Persistence boundary: submit identities/order together; the server reconciles deletions.
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (locked) return;
        transform((values) => ({
            ...(mode === 'evaluation'
                ? {
                      title: values.title,
                      description: values.description,
                      is_active: values.is_active,
                      allows_evaluation_without_attendance:
                          values.allows_evaluation_without_attendance,
                  }
                : {}),
            sections: values.sections.map((section, order) => ({
                ...section,
                order,
            })),
            questions: values.questions.map((question, order) => ({
                id: question.id,
                section_key: question.section_key,
                question_text: question.question_text,
                type: question.type,
                options: hasQuestionOptions(question.type)
                    ? question.options
                          .map((option) => option.trim())
                          .filter(Boolean)
                    : [],
                is_required: question.is_required,
                ...(mode === 'registration'
                    ? {
                          allows_other:
                              ['multiple_choice', 'checkbox'].includes(
                                  question.type,
                              ) && Boolean(question.allows_other),
                      }
                    : {}),
                order,
            })),
        }));
        put(action, {
            preserveScroll: true,
            onSuccess: (page) => {
                const saved = page.props as unknown as {
                    event: { data: EventResource };
                    questions: { data: RegistrationQuestionResource[] };
                    form: { data: EvaluationFormResource };
                };
                const savedForm =
                    mode === 'evaluation' ? saved.form.data : null;
                const next: BuilderData = {
                    ...data,
                    ...formDrafts(
                        savedForm
                            ? (savedForm.questions ?? [])
                            : saved.questions.data,
                        savedForm
                            ? (savedForm.sections ?? [])
                            : (saved.event.data.registration_sections ?? []),
                        data,
                    ),
                    ...(savedForm
                        ? {
                              title: savedForm.title,
                              description: savedForm.description ?? '',
                              is_active: savedForm.is_active,
                              allows_evaluation_without_attendance:
                                  savedForm.allows_evaluation_without_attendance,
                          }
                        : {}),
                };
                setData(next);
                setDefaults(next);
                clearErrors();
            },
        });
    };

    const groups = [
        { key: null, section: null, index: -1 },
        ...data.sections.map((section, index) => ({
            key: section.key,
            section,
            index,
        })),
    ];

    return (
        <form
            ref={editorRef}
            onSubmit={submit}
            className="space-y-6 pb-40 md:pb-28"
            noValidate
        >
            {mode === 'evaluation' && (
                <fieldset
                    disabled={locked}
                    className="space-y-4 rounded-xl border border-border/70 bg-card p-4 md:p-5"
                >
                    <div className="space-y-2">
                        <Label htmlFor="evaluation-title">Title</Label>
                        <Input
                            id="evaluation-title"
                            data-field="title"
                            value={data.title}
                            maxLength={255}
                            onChange={(event) =>
                                setData('title', event.target.value)
                            }
                            aria-invalid={Boolean(errors.title)}
                        />
                        <InputError message={errors.title} />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="evaluation-description">
                            Description
                        </Label>
                        <Textarea
                            id="evaluation-description"
                            data-field="description"
                            value={data.description}
                            maxLength={5000}
                            onChange={(event) =>
                                setData('description', event.target.value)
                            }
                            placeholder="Optional instructions for students"
                        />
                        <InputError message={errors.description} />
                    </div>
                    <label className="flex items-start gap-2 text-sm">
                        <Checkbox
                            checked={data.is_active}
                            disabled={locked}
                            data-field="is_active"
                            onCheckedChange={(value) =>
                                setData('is_active', value === true)
                            }
                        />
                        <span>
                            <span className="font-medium">
                                Accepting responses
                            </span>
                            <span className="block text-muted-foreground">
                                Students can answer after the event starts,
                                until you turn this off.
                            </span>
                        </span>
                    </label>
                    <InputError message={errors.is_active} />
                    <div className="space-y-2">
                        <div className="flex items-start justify-between gap-4 text-sm">
                            <div>
                                <Label htmlFor="evaluation-attendance-override">
                                    Allow evaluations without recorded
                                    attendance
                                </Label>
                                <p
                                    id="evaluation-attendance-help"
                                    className="text-muted-foreground"
                                >
                                    Registered students can respond without
                                    checking in. Certificates still require
                                    recorded attendance.
                                </p>
                            </div>
                            <button
                                id="evaluation-attendance-override"
                                type="button"
                                role="switch"
                                aria-checked={
                                    data.allows_evaluation_without_attendance
                                }
                                aria-describedby="evaluation-attendance-help"
                                aria-invalid={Boolean(
                                    errors.allows_evaluation_without_attendance,
                                )}
                                data-field="allows_evaluation_without_attendance"
                                disabled={locked}
                                onClick={() =>
                                    setData(
                                        'allows_evaluation_without_attendance',
                                        !data.allows_evaluation_without_attendance,
                                    )
                                }
                                className={cn(
                                    'inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
                                    data.allows_evaluation_without_attendance
                                        ? 'bg-primary'
                                        : 'bg-muted-foreground/40',
                                )}
                            >
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        'size-5 rounded-full bg-white shadow transition-transform',
                                        data.allows_evaluation_without_attendance
                                            ? 'translate-x-5'
                                            : 'translate-x-0',
                                    )}
                                />
                            </button>
                        </div>
                        <InputError
                            message={
                                errors.allows_evaluation_without_attendance
                            }
                        />
                    </div>
                </fieldset>
            )}
            <div data-field="questions" tabIndex={-1}>
                <InputError message={fieldErrors.questions} />
            </div>
            <div data-field="sections" tabIndex={-1}>
                <InputError message={fieldErrors.sections} />
            </div>

            {groups.map((group) => {
                const groupedQuestions = data.questions.filter(
                    (question) => question.section_key === group.key,
                );
                return (
                    <section
                        key={group.key ?? 'ungrouped'}
                        aria-label={
                            group.section?.title ||
                            (group.section
                                ? 'Untitled section'
                                : 'Ungrouped questions')
                        }
                        onPointerDownCapture={() => setActiveSection(group.key)}
                        onFocusCapture={() => setActiveSection(group.key)}
                        className={cn(
                            'space-y-4 rounded-xl border p-3 transition-colors sm:p-4',
                            activeSection === group.key
                                ? 'border-primary/50 bg-primary/5'
                                : 'border-border/70',
                        )}
                    >
                        {group.section ? (
                            <div className="space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-sm font-semibold">
                                        Section {group.index + 1}
                                    </span>
                                    <div className="flex items-center gap-1">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            disabled={
                                                locked || group.index === 0
                                            }
                                            onClick={() =>
                                                moveSection(group.index, -1)
                                            }
                                            aria-label={
                                                'Move section ' +
                                                (group.index + 1) +
                                                ' up'
                                            }
                                        >
                                            <ArrowUp className="size-4" /> Up
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            disabled={
                                                locked ||
                                                group.index ===
                                                    data.sections.length - 1
                                            }
                                            onClick={() =>
                                                moveSection(group.index, 1)
                                            }
                                            aria-label={
                                                'Move section ' +
                                                (group.index + 1) +
                                                ' down'
                                            }
                                        >
                                            <ArrowDown className="size-4" />{' '}
                                            Down
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="text-destructive"
                                            disabled={locked}
                                            onClick={() =>
                                                removeSection(group.index)
                                            }
                                            aria-label={
                                                'Remove section ' +
                                                (group.index + 1) +
                                                ', keep questions'
                                            }
                                            title="Remove section, keep its questions"
                                        >
                                            <Trash2 className="size-4" />
                                        </Button>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor={'section-' + group.key}>
                                        Section title
                                    </Label>
                                    <Input
                                        id={'section-' + group.key}
                                        data-field={
                                            'sections.' + group.index + '.title'
                                        }
                                        className="scroll-mt-40"
                                        value={group.section.title}
                                        disabled={locked}
                                        maxLength={255}
                                        onChange={(event) =>
                                            updateSection(group.section!.key, {
                                                title: event.target.value,
                                            })
                                        }
                                        placeholder="e.g. Event experience"
                                        aria-invalid={Boolean(
                                            fieldErrors[
                                                'sections.' +
                                                    group.index +
                                                    '.title'
                                            ],
                                        )}
                                    />
                                    <InputError
                                        message={
                                            fieldErrors[
                                                'sections.' +
                                                    group.index +
                                                    '.title'
                                            ]
                                        }
                                    />
                                    <InputError
                                        message={
                                            fieldErrors[
                                                'sections.' +
                                                    group.index +
                                                    '.id'
                                            ]
                                        }
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label
                                        htmlFor={
                                            'section-description-' + group.key
                                        }
                                    >
                                        Description{' '}
                                        <span className="font-normal text-muted-foreground">
                                            (optional)
                                        </span>
                                    </Label>
                                    <Textarea
                                        id={'section-description-' + group.key}
                                        data-field={
                                            'sections.' +
                                            group.index +
                                            '.description'
                                        }
                                        value={group.section.description}
                                        disabled={locked}
                                        maxLength={5000}
                                        onChange={(event) =>
                                            updateSection(group.section!.key, {
                                                description: event.target.value,
                                            })
                                        }
                                        placeholder="Explain what these questions are about."
                                    />
                                    <InputError
                                        message={
                                            fieldErrors[
                                                'sections.' +
                                                    group.index +
                                                    '.description'
                                            ]
                                        }
                                    />
                                </div>
                            </div>
                        ) : (
                            <button
                                type="button"
                                className="text-left text-sm font-semibold focus-visible:outline-ring"
                                onClick={() => setActiveSection(null)}
                            >
                                Ungrouped questions
                            </button>
                        )}

                        {groupedQuestions.length === 0 && (
                            <p className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                                {data.questions.length === 0 &&
                                data.sections.length === 0
                                    ? 'No questions yet. Use Add question or Add section below to get started.'
                                    : 'No questions in this section. Select it and use Add question below.'}
                            </p>
                        )}

                        {groupedQuestions.map((question, localIndex) => {
                            const index = data.questions.findIndex(
                                (item) => item.key === question.key,
                            );
                            const prefix = 'questions.' + index + '.';
                            return (
                                <fieldset
                                    key={question.key}
                                    disabled={locked}
                                    className="min-w-0 space-y-4 rounded-xl border border-border/70 bg-card p-4 md:p-5"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-sm font-medium text-muted-foreground">
                                            Question {index + 1}
                                        </span>
                                        <div className="flex items-center gap-1">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                disabled={
                                                    locked || localIndex === 0
                                                }
                                                onClick={() =>
                                                    moveQuestion(question, -1)
                                                }
                                                aria-label={
                                                    'Move question ' +
                                                    (index + 1) +
                                                    ' up'
                                                }
                                            >
                                                Up
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                disabled={
                                                    locked ||
                                                    localIndex ===
                                                        groupedQuestions.length -
                                                            1
                                                }
                                                onClick={() =>
                                                    moveQuestion(question, 1)
                                                }
                                                aria-label={
                                                    'Move question ' +
                                                    (index + 1) +
                                                    ' down'
                                                }
                                            >
                                                Down
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="text-destructive"
                                                disabled={locked}
                                                onClick={() =>
                                                    updateStructure(
                                                        data.questions.filter(
                                                            (item) =>
                                                                item.key !==
                                                                question.key,
                                                        ),
                                                    )
                                                }
                                                aria-label={
                                                    'Remove question ' +
                                                    (index + 1)
                                                }
                                            >
                                                <Trash2 className="size-4" />
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label
                                            htmlFor={'question-' + question.key}
                                        >
                                            Question
                                        </Label>
                                        <Textarea
                                            id={'question-' + question.key}
                                            data-field={
                                                prefix + 'question_text'
                                            }
                                            className="scroll-mt-40"
                                            value={question.question_text}
                                            maxLength={1000}
                                            onChange={(event) =>
                                                updateQuestion(question.key, {
                                                    question_text:
                                                        event.target.value,
                                                })
                                            }
                                            placeholder={
                                                mode === 'registration'
                                                    ? 'What should students answer?'
                                                    : 'What should attendees answer?'
                                            }
                                            aria-invalid={Boolean(
                                                fieldErrors[
                                                    prefix + 'question_text'
                                                ],
                                            )}
                                        />
                                        <InputError
                                            message={
                                                fieldErrors[
                                                    prefix + 'question_text'
                                                ]
                                            }
                                        />
                                        <InputError
                                            message={fieldErrors[prefix + 'id']}
                                        />
                                    </div>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="space-y-2">
                                            <Label
                                                htmlFor={
                                                    'question-type-' +
                                                    question.key
                                                }
                                            >
                                                Type
                                            </Label>
                                            <Select
                                                value={question.type}
                                                disabled={locked}
                                                onValueChange={(
                                                    value: QuestionType,
                                                ) =>
                                                    updateQuestion(
                                                        question.key,
                                                        {
                                                            type: value,
                                                            allows_other:
                                                                [
                                                                    'multiple_choice',
                                                                    'checkbox',
                                                                ].includes(
                                                                    value,
                                                                ) &&
                                                                question.allows_other,
                                                        },
                                                    )
                                                }
                                            >
                                                <SelectTrigger
                                                    id={
                                                        'question-type-' +
                                                        question.key
                                                    }
                                                    data-field={prefix + 'type'}
                                                    className="w-full"
                                                >
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {questionTypes.map(
                                                        (type) => (
                                                            <SelectItem
                                                                key={type}
                                                                value={type}
                                                            >
                                                                {
                                                                    QUESTION_LABELS[
                                                                        type
                                                                    ]
                                                                }
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={
                                                    fieldErrors[prefix + 'type']
                                                }
                                            />
                                        </div>
                                        <label className="flex items-center gap-2 self-end py-2 text-sm">
                                            <Checkbox
                                                checked={question.is_required}
                                                disabled={locked}
                                                data-field={
                                                    prefix + 'is_required'
                                                }
                                                onCheckedChange={(value) =>
                                                    updateQuestion(
                                                        question.key,
                                                        {
                                                            is_required:
                                                                value === true,
                                                        },
                                                    )
                                                }
                                            />
                                            Required
                                        </label>
                                    </div>
                                    {data.sections.length > 0 && (
                                        <div className="space-y-2">
                                            <Label
                                                htmlFor={
                                                    'question-section-' +
                                                    question.key
                                                }
                                            >
                                                Move to section
                                            </Label>
                                            <Select
                                                value={
                                                    question.section_key ??
                                                    'ungrouped'
                                                }
                                                disabled={locked}
                                                onValueChange={(value) =>
                                                    changeSection(
                                                        question,
                                                        value === 'ungrouped'
                                                            ? null
                                                            : value,
                                                    )
                                                }
                                            >
                                                <SelectTrigger
                                                    id={
                                                        'question-section-' +
                                                        question.key
                                                    }
                                                    data-field={
                                                        prefix + 'section_key'
                                                    }
                                                    className="w-full"
                                                >
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="ungrouped">
                                                        Ungrouped questions
                                                    </SelectItem>
                                                    {data.sections.map(
                                                        (
                                                            section,
                                                            sectionIndex,
                                                        ) => (
                                                            <SelectItem
                                                                key={
                                                                    section.key
                                                                }
                                                                value={
                                                                    section.key
                                                                }
                                                            >
                                                                {section.title ||
                                                                    'Untitled section ' +
                                                                        (sectionIndex +
                                                                            1)}
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={
                                                    fieldErrors[
                                                        prefix + 'section_key'
                                                    ]
                                                }
                                            />
                                        </div>
                                    )}
                                    {hasQuestionOptions(question.type) && (
                                        <div
                                            className="space-y-3"
                                            data-field={prefix + 'options'}
                                        >
                                            <Label>Options</Label>
                                            {question.options.map(
                                                (option, optionIndex) => (
                                                    <div
                                                        key={optionIndex}
                                                        className="space-y-1"
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <span
                                                                aria-hidden="true"
                                                                className={
                                                                    'size-4 shrink-0 border-2 border-muted-foreground/40 ' +
                                                                    (question.type ===
                                                                    'checkbox'
                                                                        ? 'rounded-sm'
                                                                        : question.type ===
                                                                            'dropdown'
                                                                          ? 'rounded-sm'
                                                                          : 'rounded-full')
                                                                }
                                                            />
                                                            <Input
                                                                value={option}
                                                                aria-label={
                                                                    'Question ' +
                                                                    (index +
                                                                        1) +
                                                                    ' option ' +
                                                                    (optionIndex +
                                                                        1)
                                                                }
                                                                maxLength={255}
                                                                onChange={(
                                                                    event,
                                                                ) =>
                                                                    updateQuestion(
                                                                        question.key,
                                                                        {
                                                                            options:
                                                                                question.options.map(
                                                                                    (
                                                                                        value,
                                                                                        i,
                                                                                    ) =>
                                                                                        i ===
                                                                                        optionIndex
                                                                                            ? event
                                                                                                  .target
                                                                                                  .value
                                                                                            : value,
                                                                                ),
                                                                        },
                                                                    )
                                                                }
                                                                placeholder={
                                                                    'Option ' +
                                                                    (optionIndex +
                                                                        1)
                                                                }
                                                            />
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon"
                                                                disabled={
                                                                    locked ||
                                                                    question
                                                                        .options
                                                                        .length <=
                                                                        2
                                                                }
                                                                onClick={() =>
                                                                    updateQuestion(
                                                                        question.key,
                                                                        {
                                                                            options:
                                                                                question.options.filter(
                                                                                    (
                                                                                        _,
                                                                                        i,
                                                                                    ) =>
                                                                                        i !==
                                                                                        optionIndex,
                                                                                ),
                                                                        },
                                                                    )
                                                                }
                                                                aria-label={
                                                                    'Remove option ' +
                                                                    (optionIndex +
                                                                        1)
                                                                }
                                                            >
                                                                <Trash2 className="size-4" />
                                                            </Button>
                                                        </div>
                                                        <InputError
                                                            message={
                                                                fieldErrors[
                                                                    prefix +
                                                                        'options.' +
                                                                        optionIndex
                                                                ]
                                                            }
                                                        />
                                                    </div>
                                                ),
                                            )}
                                            <InputError
                                                message={
                                                    fieldErrors[
                                                        prefix + 'options'
                                                    ]
                                                }
                                            />
                                            {mode === 'registration' &&
                                                question.allows_other &&
                                                [
                                                    'multiple_choice',
                                                    'checkbox',
                                                ].includes(question.type) && (
                                                    <div className="flex items-start gap-3 rounded-lg border border-dashed border-primary/30 bg-primary/5 p-3">
                                                        <span
                                                            aria-hidden="true"
                                                            className={
                                                                'mt-1 size-4 shrink-0 border-2 border-primary/50 ' +
                                                                (question.type ===
                                                                'checkbox'
                                                                    ? 'rounded-sm'
                                                                    : 'rounded-full')
                                                            }
                                                        />
                                                        <div className="min-w-0 flex-1 space-y-1">
                                                            <p className="text-sm font-medium">
                                                                Other
                                                            </p>
                                                            <p className="max-w-md border-b border-dashed border-muted-foreground/40 pb-1 text-sm text-muted-foreground">
                                                                Respondent's own
                                                                answer
                                                            </p>
                                                            <p className="pt-1 text-xs text-muted-foreground">
                                                                A text field
                                                                appears when
                                                                this option is
                                                                selected.
                                                            </p>
                                                        </div>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                                                            disabled={locked}
                                                            onClick={() =>
                                                                updateQuestion(
                                                                    question.key,
                                                                    {
                                                                        allows_other: false,
                                                                    },
                                                                )
                                                            }
                                                            aria-label={
                                                                'Remove Other from question ' +
                                                                (index + 1)
                                                            }
                                                        >
                                                            <Trash2 className="size-4" />
                                                        </Button>
                                                    </div>
                                                )}
                                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={locked}
                                                    onClick={() =>
                                                        updateQuestion(
                                                            question.key,
                                                            {
                                                                options: [
                                                                    ...question.options,
                                                                    '',
                                                                ],
                                                            },
                                                        )
                                                    }
                                                >
                                                    <Plus className="size-4" />
                                                    Add option
                                                </Button>
                                                {mode === 'registration' &&
                                                    [
                                                        'multiple_choice',
                                                        'checkbox',
                                                    ].includes(question.type) &&
                                                    !question.allows_other && (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            className="text-primary"
                                                            disabled={locked}
                                                            onClick={() =>
                                                                updateQuestion(
                                                                    question.key,
                                                                    {
                                                                        allows_other: true,
                                                                    },
                                                                )
                                                            }
                                                        >
                                                            <Plus className="size-4" />
                                                            Add "Other"
                                                        </Button>
                                                    )}
                                            </div>
                                            <InputError
                                                message={
                                                    fieldErrors[
                                                        prefix + 'allows_other'
                                                    ]
                                                }
                                            />
                                        </div>
                                    )}
                                </fieldset>
                            );
                        })}
                    </section>
                );
            })}

            <div
                className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur-md md:left-(--builder-sidebar-offset)"
                style={
                    {
                        '--builder-sidebar-offset':
                            sidebarState === 'expanded'
                                ? 'var(--sidebar-width)'
                                : 'calc(var(--sidebar-width-icon) + 1rem)',
                    } as CSSProperties
                }
                data-testid="form-builder-toolbar"
            >
                <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-8">
                    <div className="min-w-0 text-xs">
                        <p className="truncate">
                            <span className="text-muted-foreground">
                                Adding to:{' '}
                            </span>
                            <span className="font-semibold">{activeTitle}</span>
                        </p>
                        <p className="mt-1 text-muted-foreground" role="status">
                            {data.questions.length}/50 questions -{' '}
                            {disabled
                                ? 'Read only'
                                : processing
                                  ? 'Saving...'
                                  : isDirty
                                    ? 'Unsaved changes'
                                    : 'All changes saved'}
                        </p>
                    </div>
                    <div className="grid grid-cols-[1fr_1fr_auto] gap-2 md:flex">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="text-xs sm:text-sm"
                            onClick={addQuestion}
                            disabled={locked || data.questions.length >= 50}
                        >
                            <Plus className="size-4" /> Add question
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="text-xs sm:text-sm"
                            onClick={addSection}
                            disabled={locked || data.sections.length >= 50}
                        >
                            <Layers className="size-4" /> Add section
                        </Button>
                        <Button
                            type="submit"
                            size="sm"
                            disabled={locked}
                            aria-label={'Save ' + mode + ' form'}
                        >
                            <Save className="size-4" />{' '}
                            {processing ? 'Saving?' : 'Save'}
                        </Button>
                    </div>
                </div>
            </div>
        </form>
    );
}
