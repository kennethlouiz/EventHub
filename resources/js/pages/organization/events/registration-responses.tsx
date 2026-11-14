import { Head, Link } from '@inertiajs/react';
import {
    BarChart3,
    ChevronLeft,
    ChevronRight,
    FileEdit,
    Layers,
    ListChecks,
    Search,
    User,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
    index as eventsIndex,
    show as eventOverview,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import { showForEvent as eventParticipants } from '@/actions/App/Http/Controllers/Organization/ParticipantController';
import { edit as registrationForm } from '@/actions/App/Http/Controllers/Organization/RegistrationFormController';
import { RegistrationAnswerContent } from '@/components/events/registration-answer-content';
import { RegistrationDownloadMenu } from '@/components/events/registration-download-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import {
    registrationAnswerParts,
    registrationQuestionTypeLabel,
    responsePercentage,
} from '@/lib/registration-responses';
import type {
    BreadcrumbItem,
    EventResource,
    FormSectionResource,
    RegistrationQuestionResource,
} from '@/types';

interface TextAnswerItem {
    answer_text: string;
    student_name: string;
    student_number: string;
    department: string | null;
    submitted_at: string | null;
}

interface QuestionAggregate {
    question_id: number;
    question_text: string;
    type: string;
    section_id: number | null;
    section_title: string | null;
    is_required: boolean;
    order: number;
    total_answers: number;
    options: string[];
    option_counts: Record<string, number>;
    text_answers: TextAnswerItem[];
}

interface IndividualAnswer {
    question_id: number;
    question_text: string;
    type: string;
    section_id: number | null;
    section_title: string | null;
    answer_text: string | null;
    selected_options: string[];
    other_text?: string | null;
}

interface IndividualResponse {
    id: number;
    registered_at: string | null;
    status: string;
    payment_status: string | null;
    is_fee_paid: boolean;
    student: {
        id: number | null;
        name: string | null;
        student_number: string | null;
        email: string | null;
        department: string | null;
        course: string | null;
        course_name: string | null;
        year_level: string | number | null;
        section: string | null;
        avatar: string | null;
    };
    answers: IndividualAnswer[];
}

interface RegistrationResponsesPageProps {
    event: { data: EventResource };
    questions: { data: RegistrationQuestionResource[] };
    sections: { data: FormSectionResource[] };
    aggregates: QuestionAggregate[];
    responses: IndividualResponse[];
    stats: {
        total_registrations: number;
        total_questions: number;
        total_sections: number;
    };
}

function formatDateTime(value: string | null, dateOnly = false): string {
    if (!value) return 'Not recorded';
    return new Date(value).toLocaleString('en-US', {
        timeZone: 'Asia/Manila',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        ...(!dateOnly
            ? { hour: 'numeric' as const, minute: '2-digit' as const }
            : {}),
    });
}

function getInitials(name?: string | null): string {
    return (
        name
            ?.split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0])
            .join('')
            .toUpperCase() || 'ST'
    );
}

function RespondentAvatar({
    student,
    className = '',
}: {
    student: IndividualResponse['student'];
    className?: string;
}) {
    return (
        <Avatar className={'size-10 shrink-0 ' + className}>
            <AvatarImage src={student.avatar ?? undefined} alt="" />
            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                {getInitials(student.name)}
            </AvatarFallback>
        </Avatar>
    );
}

function QuestionHeading({
    question,
    number,
    trailing,
}: {
    question: { question_text: string; type: string; is_required: boolean };
    number: number;
    trailing?: ReactNode;
}) {
    return (
        <div className="flex items-start gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-semibold text-muted-foreground">
                {number}
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span>{registrationQuestionTypeLabel(question.type)}</span>
                    {question.is_required && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium">
                            Required
                        </span>
                    )}
                </div>
                <h4 className="text-sm leading-relaxed font-semibold break-words whitespace-pre-wrap">
                    {question.question_text}
                </h4>
            </div>
            {trailing}
        </div>
    );
}

function TextResponses({
    answers,
    query,
    onSearch,
    isOther,
}: {
    answers: TextAnswerItem[];
    query: string;
    onSearch: (value: string) => void;
    isOther: boolean;
}) {
    const filtered = answers.filter((answer) =>
        [answer.answer_text, answer.student_name, answer.student_number]
            .join(' ')
            .toLowerCase()
            .includes(query.toLowerCase()),
    );
    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h5 className="flex items-center gap-2 text-sm font-medium">
                    {isOther ? 'Other responses' : 'Written responses'}
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        {answers.length}
                    </span>
                </h5>
                {answers.length > 3 && (
                    <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
                        <Input
                            aria-label={
                                isOther
                                    ? 'Search Other responses'
                                    : 'Search written responses'
                            }
                            placeholder="Search responses..."
                            className="h-9 pl-9 text-xs"
                            value={query}
                            onChange={(event) => onSearch(event.target.value)}
                        />
                    </div>
                )}
            </div>
            <div className="max-h-96 divide-y overflow-y-auto rounded-lg border bg-background/40">
                {filtered.length === 0 ? (
                    <p className="p-4 text-sm text-muted-foreground">
                        No responses match your search.
                    </p>
                ) : (
                    filtered.map((answer, index) => (
                        <div key={index} className="space-y-2.5 p-4">
                            <p className="text-sm leading-7 break-words whitespace-pre-wrap">
                                {answer.answer_text}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                <span className="min-w-0 break-words">
                                    <span className="font-medium text-foreground/80">
                                        {answer.student_name}
                                    </span>
                                    {answer.student_number && (
                                        <span className="ml-2">
                                            {answer.student_number}
                                        </span>
                                    )}
                                </span>
                                <time className="shrink-0">
                                    {formatDateTime(answer.submitted_at)}
                                </time>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}

export default function RegistrationResponsesPage({
    event: eventProp,
    questions: questionsProp,
    sections: sectionsProp,
    aggregates,
    responses,
    stats,
}: RegistrationResponsesPageProps) {
    const event = eventProp.data;
    const questions = questionsProp.data;
    const sections = sectionsProp.data;
    const [searchQuery, setSearchQuery] = useState('');
    const [departmentFilter, setDepartmentFilter] = useState('all');
    const [selectedResponseId, setSelectedResponseId] = useState<number | null>(
        null,
    );
    const [textSearchQueries, setTextSearchQueries] = useState<
        Record<number, string>
    >({});
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: eventOverview.url(event.id) },
        { title: 'Registration Responses', href: '#' },
    ];
    const departments = [
        ...new Set(
            responses
                .map((response) => response.student.department)
                .filter((value): value is string => Boolean(value)),
        ),
    ].sort();
    const filteredResponses = useMemo(
        () =>
            responses.filter((response) => {
                const student = response.student;
                return (
                    (departmentFilter === 'all' ||
                        student.department === departmentFilter) &&
                    [
                        student.name,
                        student.student_number,
                        student.email,
                        student.department,
                        student.course,
                        student.section,
                    ]
                        .filter(Boolean)
                        .join(' ')
                        .toLowerCase()
                        .includes(searchQuery.trim().toLowerCase())
                );
            }),
        [responses, searchQuery, departmentFilter],
    );
    const activeIndex = Math.max(
        0,
        filteredResponses.findIndex(
            (response) => response.id === selectedResponseId,
        ),
    );
    const activeResponse = filteredResponses[activeIndex];
    const groups = [null, ...sections]
        .map((section) => ({
            section,
            questions: questions.filter(
                (question) =>
                    (question.section_id ?? null) === (section?.id ?? null),
            ),
        }))
        .filter((group) => group.questions.length > 0);
    const answeredCount =
        activeResponse?.answers.filter(
            (answer) => registrationAnswerParts(answer).hasAnswer,
        ).length ?? 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={event.title + ' - Registration Responses'} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    <header className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                        <div className="space-y-2">
                            <h3 className="text-xl font-semibold tracking-tight">
                                Registration Responses
                            </h3>
                            <p className="text-sm text-muted-foreground">
                                Explore answers across your event or review an
                                individual submission.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <RegistrationDownloadMenu eventId={event.id} />
                            <Button variant="outline" size="sm" asChild>
                                <Link href={registrationForm.url(event.id)}>
                                    <FileEdit className="size-4" />
                                    Edit Form
                                </Link>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={eventParticipants.url(event.id)}>
                                    <Users className="size-4" />
                                    Participants
                                </Link>
                            </Button>
                        </div>
                    </header>
                    <div className="grid grid-cols-3 divide-x rounded-xl border bg-card">
                        {[
                            {
                                label: 'Respondents',
                                value: stats.total_registrations,
                                icon: Users,
                            },
                            {
                                label: 'Questions',
                                value: stats.total_questions,
                                icon: ListChecks,
                            },
                            {
                                label: 'Sections',
                                value: stats.total_sections,
                                icon: Layers,
                            },
                        ].map(({ label, value, icon: Icon }) => (
                            <div
                                key={label}
                                className="flex items-center gap-3 p-3 sm:p-4"
                            >
                                <Icon className="hidden size-4 text-muted-foreground sm:block" />
                                <div className="flex flex-col gap-0.5">
                                    <span className="text-lg font-semibold tabular-nums">
                                        {value}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        {label}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                    <Tabs defaultValue="summary" className="space-y-5">
                        <TabsList className="h-10 w-full sm:w-auto">
                            <TabsTrigger value="summary" className="gap-2 px-5">
                                <BarChart3 className="size-4" />
                                Summary
                            </TabsTrigger>
                            <TabsTrigger
                                value="individual"
                                className="gap-2 px-5"
                            >
                                <User className="size-4" />
                                Individual
                                <span className="rounded-full bg-background/70 px-1.5 text-xs tabular-nums">
                                    {responses.length}
                                </span>
                            </TabsTrigger>
                        </TabsList>
                        {questions.length === 0 || responses.length === 0 ? (
                            <div className="rounded-xl border border-dashed px-6 py-14 text-center">
                                <ListChecks className="mx-auto mb-3 size-8 text-muted-foreground/60" />
                                <h4 className="font-medium">
                                    {questions.length === 0
                                        ? 'No registration questions yet'
                                        : 'No responses yet'}
                                </h4>
                                <p className="mt-2 text-sm text-muted-foreground">
                                    {questions.length === 0
                                        ? 'Add questions to your registration form to start collecting answers.'
                                        : 'Student answers will appear here when they register.'}
                                </p>
                                {questions.length === 0 && (
                                    <Button
                                        variant="outline"
                                        className="mt-5"
                                        asChild
                                    >
                                        <Link
                                            href={registrationForm.url(
                                                event.id,
                                            )}
                                        >
                                            Edit registration form
                                        </Link>
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <>
                                <TabsContent
                                    value="summary"
                                    className="space-y-6"
                                >
                                    {groups.map(
                                        ({
                                            section,
                                            questions: groupQuestions,
                                        }) => (
                                            <section
                                                key={section?.id ?? 'ungrouped'}
                                                className="space-y-3"
                                            >
                                                {(section ||
                                                    sections.length > 0) && (
                                                    <div className="flex items-center gap-2 pt-2">
                                                        <Layers className="size-4 text-muted-foreground" />
                                                        <h4 className="text-sm font-semibold">
                                                            {section?.title ??
                                                                'Ungrouped questions'}
                                                        </h4>
                                                    </div>
                                                )}
                                                {groupQuestions.map(
                                                    (question) => {
                                                        const aggregate =
                                                            aggregates.find(
                                                                (item) =>
                                                                    item.question_id ===
                                                                    question.id,
                                                            );
                                                        if (!aggregate)
                                                            return null;
                                                        const options = [
                                                            ...new Set([
                                                                ...aggregate.options,
                                                                ...Object.keys(
                                                                    aggregate.option_counts,
                                                                ),
                                                            ]),
                                                        ];
                                                        return (
                                                            <article
                                                                key={
                                                                    question.id
                                                                }
                                                                className="space-y-5 rounded-xl border bg-card p-4 sm:p-5"
                                                            >
                                                                <QuestionHeading
                                                                    question={
                                                                        question
                                                                    }
                                                                    number={
                                                                        questions.findIndex(
                                                                            (
                                                                                item,
                                                                            ) =>
                                                                                item.id ===
                                                                                question.id,
                                                                        ) + 1
                                                                    }
                                                                    trailing={
                                                                        <span className="shrink-0 pt-1 text-xs text-muted-foreground tabular-nums">
                                                                            {
                                                                                aggregate.total_answers
                                                                            }{' '}
                                                                            /{' '}
                                                                            {
                                                                                stats.total_registrations
                                                                            }
                                                                            <span className="hidden sm:inline">
                                                                                {' '}
                                                                                answered
                                                                            </span>
                                                                        </span>
                                                                    }
                                                                />
                                                                {question.type !==
                                                                    'text' && (
                                                                    <div className="space-y-3 sm:pl-11">
                                                                        {question.type ===
                                                                            'checkbox' && (
                                                                            <p className="text-xs text-muted-foreground">
                                                                                Respondents
                                                                                can
                                                                                select
                                                                                more
                                                                                than
                                                                                one
                                                                                option.
                                                                            </p>
                                                                        )}
                                                                        {options.map(
                                                                            (
                                                                                option,
                                                                            ) => {
                                                                                const count =
                                                                                    aggregate
                                                                                        .option_counts[
                                                                                        option
                                                                                    ] ??
                                                                                    0;
                                                                                const percentage =
                                                                                    responsePercentage(
                                                                                        count,
                                                                                        aggregate.total_answers,
                                                                                    );
                                                                                return (
                                                                                    <div
                                                                                        key={
                                                                                            option
                                                                                        }
                                                                                        className="space-y-1.5"
                                                                                    >
                                                                                        <div className="flex items-start justify-between gap-4 text-sm">
                                                                                            <span className="min-w-0 break-words">
                                                                                                {
                                                                                                    option
                                                                                                }
                                                                                            </span>
                                                                                            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                                                                                {
                                                                                                    count
                                                                                                }{' '}
                                                                                                <span className="text-muted-foreground/70">
                                                                                                    (
                                                                                                    {
                                                                                                        percentage
                                                                                                    }
                                                                                                    %)
                                                                                                </span>
                                                                                            </span>
                                                                                        </div>
                                                                                        <div
                                                                                            role="progressbar"
                                                                                            aria-label={
                                                                                                option
                                                                                            }
                                                                                            aria-valuemin={
                                                                                                0
                                                                                            }
                                                                                            aria-valuemax={
                                                                                                100
                                                                                            }
                                                                                            aria-valuenow={
                                                                                                percentage
                                                                                            }
                                                                                            className="h-1.5 overflow-hidden rounded-full bg-muted"
                                                                                        >
                                                                                            <div
                                                                                                className="h-full rounded-full bg-primary transition-[width]"
                                                                                                style={{
                                                                                                    width:
                                                                                                        percentage +
                                                                                                        '%',
                                                                                                }}
                                                                                            />
                                                                                        </div>
                                                                                    </div>
                                                                                );
                                                                            },
                                                                        )}
                                                                    </div>
                                                                )}
                                                                {(question.type ===
                                                                    'text' ||
                                                                    aggregate
                                                                        .text_answers
                                                                        .length >
                                                                        0) && (
                                                                    <div
                                                                        className={
                                                                            question.type !==
                                                                            'text'
                                                                                ? 'border-t pt-4 sm:ml-11'
                                                                                : 'sm:ml-11'
                                                                        }
                                                                    >
                                                                        <TextResponses
                                                                            answers={
                                                                                aggregate.text_answers
                                                                            }
                                                                            query={
                                                                                textSearchQueries[
                                                                                    question
                                                                                        .id
                                                                                ] ??
                                                                                ''
                                                                            }
                                                                            onSearch={(
                                                                                value,
                                                                            ) =>
                                                                                setTextSearchQueries(
                                                                                    (
                                                                                        current,
                                                                                    ) => ({
                                                                                        ...current,
                                                                                        [question.id]:
                                                                                            value,
                                                                                    }),
                                                                                )
                                                                            }
                                                                            isOther={
                                                                                question.type !==
                                                                                'text'
                                                                            }
                                                                        />
                                                                    </div>
                                                                )}
                                                            </article>
                                                        );
                                                    },
                                                )}
                                            </section>
                                        ),
                                    )}
                                </TabsContent>
                                <TabsContent
                                    value="individual"
                                    className="space-y-4"
                                >
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                                        <div className="relative min-w-0 flex-1">
                                            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
                                            <Input
                                                aria-label="Search respondents"
                                                className="pl-9"
                                                placeholder="Search by name, student number, or course..."
                                                value={searchQuery}
                                                onChange={(event) =>
                                                    setSearchQuery(
                                                        event.target.value,
                                                    )
                                                }
                                            />
                                        </div>
                                        <Select
                                            value={departmentFilter}
                                            onValueChange={setDepartmentFilter}
                                        >
                                            <SelectTrigger
                                                aria-label="Filter by department"
                                                className="w-full sm:w-52"
                                            >
                                                <SelectValue placeholder="All departments" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">
                                                    All departments
                                                </SelectItem>
                                                {departments.map(
                                                    (department) => (
                                                        <SelectItem
                                                            key={department}
                                                            value={department}
                                                        >
                                                            {department}
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectContent>
                                        </Select>
                                        {filteredResponses.length > 0 && (
                                            <div className="flex shrink-0 items-center justify-between gap-2 rounded-lg border p-1 sm:justify-center">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="size-8"
                                                    aria-label="Previous respondent"
                                                    disabled={activeIndex === 0}
                                                    onClick={() =>
                                                        setSelectedResponseId(
                                                            filteredResponses[
                                                                activeIndex - 1
                                                            ].id,
                                                        )
                                                    }
                                                >
                                                    <ChevronLeft className="size-4" />
                                                </Button>
                                                <span className="min-w-16 text-center text-xs text-muted-foreground tabular-nums">
                                                    {activeIndex + 1} of{' '}
                                                    {filteredResponses.length}
                                                </span>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="size-8"
                                                    aria-label="Next respondent"
                                                    disabled={
                                                        activeIndex ===
                                                        filteredResponses.length -
                                                            1
                                                    }
                                                    onClick={() =>
                                                        setSelectedResponseId(
                                                            filteredResponses[
                                                                activeIndex + 1
                                                            ].id,
                                                        )
                                                    }
                                                >
                                                    <ChevronRight className="size-4" />
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                    {filteredResponses.length === 0 ? (
                                        <div className="rounded-xl border border-dashed p-10 text-center">
                                            <p className="text-sm text-muted-foreground">
                                                No respondents match these
                                                filters.
                                            </p>
                                            <Button
                                                variant="link"
                                                onClick={() => {
                                                    setSearchQuery('');
                                                    setDepartmentFilter('all');
                                                }}
                                            >
                                                Clear filters
                                            </Button>
                                        </div>
                                    ) : (
                                        <div className="grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)]">
                                            <aside className="min-w-0 rounded-xl border bg-card lg:sticky lg:top-5">
                                                <div className="flex items-center justify-between border-b px-4 py-3">
                                                    <h4 className="text-xs font-semibold">
                                                        Respondents
                                                    </h4>
                                                    <span className="text-xs text-muted-foreground">
                                                        {
                                                            filteredResponses.length
                                                        }
                                                    </span>
                                                </div>
                                                <div className="max-h-64 space-y-1 overflow-y-auto p-2 lg:max-h-[65vh]">
                                                    {filteredResponses.map(
                                                        (response) => (
                                                            <button
                                                                key={
                                                                    response.id
                                                                }
                                                                type="button"
                                                                aria-pressed={
                                                                    response.id ===
                                                                    activeResponse?.id
                                                                }
                                                                onClick={() =>
                                                                    setSelectedResponseId(
                                                                        response.id,
                                                                    )
                                                                }
                                                                className={
                                                                    'flex w-full items-start gap-3 rounded-lg border px-3 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ' +
                                                                    (response.id ===
                                                                    activeResponse?.id
                                                                        ? 'border-primary/30 bg-primary/10'
                                                                        : 'border-transparent hover:bg-muted/60')
                                                                }
                                                            >
                                                                <RespondentAvatar
                                                                    student={
                                                                        response.student
                                                                    }
                                                                    className="size-9"
                                                                />
                                                                <div className="min-w-0 flex-1 space-y-1">
                                                                    <p className="text-sm leading-5 font-medium break-words">
                                                                        {response
                                                                            .student
                                                                            .name ??
                                                                            'Student'}
                                                                    </p>
                                                                    <p className="truncate text-xs text-muted-foreground">
                                                                        {response
                                                                            .student
                                                                            .student_number ??
                                                                            'No student number'}
                                                                        {response
                                                                            .student
                                                                            .course
                                                                            ? ' / ' +
                                                                              response
                                                                                  .student
                                                                                  .course
                                                                            : ''}
                                                                    </p>
                                                                    <p className="text-[11px] text-muted-foreground/80">
                                                                        {formatDateTime(
                                                                            response.registered_at,
                                                                            true,
                                                                        )}
                                                                    </p>
                                                                </div>
                                                                {response.id ===
                                                                    activeResponse?.id && (
                                                                    <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />
                                                                )}
                                                            </button>
                                                        ),
                                                    )}
                                                </div>
                                            </aside>
                                            {activeResponse && (
                                                <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
                                                    <header className="space-y-4 border-b bg-muted/20 p-4 sm:p-5">
                                                        <div className="flex flex-wrap items-start gap-3">
                                                            <RespondentAvatar
                                                                student={
                                                                    activeResponse.student
                                                                }
                                                                className="size-11"
                                                            />
                                                            <div className="min-w-0 flex-1">
                                                                <h4 className="text-base leading-6 font-semibold break-words">
                                                                    {activeResponse
                                                                        .student
                                                                        .name ??
                                                                        'Student'}
                                                                </h4>
                                                                <p className="mt-1 text-xs text-muted-foreground">
                                                                    {activeResponse
                                                                        .student
                                                                        .student_number ??
                                                                        'No student number'}
                                                                </p>
                                                                {activeResponse
                                                                    .student
                                                                    .email && (
                                                                    <p className="mt-1 text-xs break-all text-muted-foreground">
                                                                        {
                                                                            activeResponse
                                                                                .student
                                                                                .email
                                                                        }
                                                                    </p>
                                                                )}
                                                            </div>
                                                            <Badge
                                                                variant="secondary"
                                                                className="font-normal tabular-nums"
                                                            >
                                                                {answeredCount}{' '}
                                                                /{' '}
                                                                {
                                                                    questions.length
                                                                }{' '}
                                                                answered
                                                            </Badge>
                                                        </div>
                                                        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-4">
                                                            {[
                                                                [
                                                                    'Department',
                                                                    activeResponse
                                                                        .student
                                                                        .department,
                                                                ],
                                                                [
                                                                    'Course',
                                                                    activeResponse
                                                                        .student
                                                                        .course,
                                                                ],
                                                                [
                                                                    'Year level',
                                                                    activeResponse
                                                                        .student
                                                                        .year_level,
                                                                ],
                                                                [
                                                                    'Section',
                                                                    activeResponse
                                                                        .student
                                                                        .section,
                                                                ],
                                                            ].map(
                                                                ([
                                                                    label,
                                                                    value,
                                                                ]) => (
                                                                    <div
                                                                        key={String(
                                                                            label,
                                                                        )}
                                                                        className="min-w-0"
                                                                    >
                                                                        <dt className="text-muted-foreground">
                                                                            {
                                                                                label
                                                                            }
                                                                        </dt>
                                                                        <dd className="mt-1 leading-5 font-medium break-words">
                                                                            {value ||
                                                                                'Not provided'}
                                                                        </dd>
                                                                    </div>
                                                                ),
                                                            )}
                                                        </dl>
                                                        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
                                                            <p>
                                                                Registered{' '}
                                                                {formatDateTime(
                                                                    activeResponse.registered_at,
                                                                )}
                                                            </p>
                                                            {event.fee !=
                                                                null &&
                                                                Number(
                                                                    event.fee,
                                                                ) > 0 && (
                                                                    <Badge
                                                                        variant={
                                                                            activeResponse.is_fee_paid
                                                                                ? 'default'
                                                                                : 'secondary'
                                                                        }
                                                                        className="capitalize"
                                                                    >
                                                                        Fee:{' '}
                                                                        {activeResponse.payment_status ??
                                                                            'Unpaid'}
                                                                    </Badge>
                                                                )}
                                                        </div>
                                                    </header>
                                                    <div className="divide-y">
                                                        {groups.map(
                                                            ({
                                                                section,
                                                                questions:
                                                                    groupQuestions,
                                                            }) => (
                                                                <section
                                                                    key={
                                                                        section?.id ??
                                                                        'ungrouped'
                                                                    }
                                                                >
                                                                    {(section ||
                                                                        sections.length >
                                                                            0) && (
                                                                        <div className="space-y-1 border-b bg-muted/25 px-4 py-3 sm:px-5">
                                                                            <h5 className="text-xs font-semibold">
                                                                                {section?.title ??
                                                                                    'Ungrouped questions'}
                                                                            </h5>
                                                                            {section?.description && (
                                                                                <p className="text-xs text-muted-foreground">
                                                                                    {
                                                                                        section.description
                                                                                    }
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                    <div className="divide-y">
                                                                        {groupQuestions.map(
                                                                            (
                                                                                question,
                                                                            ) => (
                                                                                <article
                                                                                    key={
                                                                                        question.id
                                                                                    }
                                                                                    className="space-y-4 p-4 sm:p-5"
                                                                                >
                                                                                    <QuestionHeading
                                                                                        question={
                                                                                            question
                                                                                        }
                                                                                        number={
                                                                                            questions.findIndex(
                                                                                                (
                                                                                                    item,
                                                                                                ) =>
                                                                                                    item.id ===
                                                                                                    question.id,
                                                                                            ) +
                                                                                            1
                                                                                        }
                                                                                    />
                                                                                    <div className="sm:pl-11">
                                                                                        <RegistrationAnswerContent
                                                                                            answer={activeResponse.answers.find(
                                                                                                (
                                                                                                    answer,
                                                                                                ) =>
                                                                                                    answer.question_id ===
                                                                                                    question.id,
                                                                                            )}
                                                                                            type={
                                                                                                question.type
                                                                                            }
                                                                                        />
                                                                                    </div>
                                                                                </article>
                                                                            ),
                                                                        )}
                                                                    </div>
                                                                </section>
                                                            ),
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </TabsContent>
                            </>
                        )}
                    </Tabs>
                </div>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
