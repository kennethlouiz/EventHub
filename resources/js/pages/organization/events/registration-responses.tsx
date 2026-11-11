import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    BarChart3,
    Calendar,
    Check,
    CheckCircle2,
    CheckSquare,
    ChevronLeft,
    ChevronRight,
    CircleDot,
    Download,
    FileEdit,
    Filter,
    HelpCircle,
    Layers,
    ListChecks,
    Mail,
    MapPin,
    MessageSquare,
    Search,
    User,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { index as eventsIndex, show as eventOverview } from '@/actions/App/Http/Controllers/Organization/EventController';
import { showForEvent as eventParticipants } from '@/actions/App/Http/Controllers/Organization/ParticipantController';
import { edit as registrationForm } from '@/actions/App/Http/Controllers/Organization/RegistrationFormController';
import { exportMethod } from '@/actions/App/Http/Controllers/Organization/RegistrationResponseController';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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

function formatDateTime(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Date(iso).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function formatDate(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

function getInitials(name?: string | null): string {
    if (!name) return 'ST';
    return name
        .split(' ')
        .map((part) => part[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase();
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
    const questions = questionsProp.data ?? [];
    const sections = sectionsProp.data ?? [];

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: eventOverview.url(event.id) },
        { title: 'Registration Responses', href: '#' },
    ];

    // Filter states for Individual View
    const [searchQuery, setSearchQuery] = useState('');
    const [departmentFilter, setDepartmentFilter] = useState('all');
    const [selectedResponseIndex, setSelectedResponseIndex] = useState(0);

    // Text answer search query per question in summary
    const [textSearchQueries, setTextSearchQueries] = useState<Record<number, string>>({});

    // Available departments from responses for filtering
    const departments = useMemo(() => {
        const set = new Set<string>();
        responses.forEach((r) => {
            if (r.student?.department) {
                set.add(r.student.department);
            }
        });
        return Array.from(set).sort();
    }, [responses]);

    // Filtered responses for Individual View
    const filteredResponses = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        return responses.filter((r) => {
            if (departmentFilter !== 'all' && r.student?.department !== departmentFilter) {
                return false;
            }
            if (!query) {
                return true;
            }
            const haystack = [
                r.student?.name,
                r.student?.student_number,
                r.student?.email,
                r.student?.department,
                r.student?.course,
                r.student?.section,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return haystack.includes(query);
        });
    }, [responses, searchQuery, departmentFilter]);

    // Keep active selected response within bounds
    const activeResponse = useMemo(() => {
        if (filteredResponses.length === 0) return null;
        const validIndex = Math.min(
            Math.max(0, selectedResponseIndex),
            filteredResponses.length - 1,
        );
        return filteredResponses[validIndex] ?? null;
    }, [filteredResponses, selectedResponseIndex]);

    // Group questions by section for rendering
    const questionsBySection = useMemo(() => {
        const grouped: Array<{
            section: FormSectionResource | null;
            questions: RegistrationQuestionResource[];
            aggregates: QuestionAggregate[];
        }> = [];

        // Add sections in order
        sections.forEach((sec) => {
            const secQuestions = questions.filter((q) => q.section_id === sec.id);
            const secAggregates = aggregates.filter((a) => a.section_id === sec.id);
            grouped.push({
                section: sec,
                questions: secQuestions,
                aggregates: secAggregates,
            });
        });

        // Ungrouped questions (section_id is null)
        const ungroupedQuestions = questions.filter((q) => !q.section_id);
        const ungroupedAggregates = aggregates.filter((a) => !a.section_id);
        if (ungroupedQuestions.length > 0 || sections.length === 0) {
            grouped.unshift({
                section: null,
                questions: ungroupedQuestions,
                aggregates: ungroupedAggregates,
            });
        }

        return grouped.filter((g) => g.questions.length > 0);
    }, [sections, questions, aggregates]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.title} — Registration Responses`} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    {/* Header Banner */}
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-xl font-bold tracking-tight">
                                    Registration Responses
                                </h3>
                                <Badge variant="secondary" className="font-semibold">
                                    {stats.total_registrations}{' '}
                                    {stats.total_registrations === 1 ? 'Response' : 'Responses'}
                                </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">
                                Review collective questionnaire summaries and detailed submissions
                                per registered attendee.
                            </p>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <a
                                    href={exportMethod.url(event.id)}
                                    download
                                    title="Export responses as a CSV spreadsheet"
                                >
                                    <Download className="mr-2 h-4 w-4" />
                                    Export CSV
                                </a>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={registrationForm.url(event.id)}>
                                    <FileEdit className="mr-2 h-4 w-4" />
                                    Edit Form
                                </Link>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={eventParticipants.url(event.id)}>
                                    <Users className="mr-2 h-4 w-4" />
                                    Participants
                                </Link>
                            </Button>
                        </div>
                    </div>

                    {/* KPI Stat Cards */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <Card className="bg-card/50">
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium text-muted-foreground">
                                    Total Respondents
                                </CardTitle>
                                <Users className="h-4 w-4 text-primary" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">
                                    {stats.total_registrations}
                                </div>
                                <p className="text-xs text-muted-foreground mt-1">
                                    Registered students with active submissions
                                </p>
                            </CardContent>
                        </Card>

                        <Card className="bg-card/50">
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium text-muted-foreground">
                                    Total Questions
                                </CardTitle>
                                <ListChecks className="h-4 w-4 text-primary" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{stats.total_questions}</div>
                                <p className="text-xs text-muted-foreground mt-1">
                                    Fields configured in registration form
                                </p>
                            </CardContent>
                        </Card>

                        <Card className="bg-card/50">
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium text-muted-foreground">
                                    Form Sections
                                </CardTitle>
                                <Layers className="h-4 w-4 text-primary" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{stats.total_sections}</div>
                                <p className="text-xs text-muted-foreground mt-1">
                                    {stats.total_sections === 0
                                        ? 'Single flat questionnaire'
                                        : 'Organized topic sections'}
                                </p>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Main Content Tabs: As a Whole (Summary) & Per Individual */}
                    <Tabs defaultValue="summary" className="space-y-6">
                        <div className="border-b pb-3">
                            <TabsList className="grid w-full max-w-md grid-cols-2">
                                <TabsTrigger value="summary" className="flex items-center gap-2">
                                    <BarChart3 className="h-4 w-4" />
                                    <span>Summary (As a Whole)</span>
                                </TabsTrigger>
                                <TabsTrigger value="individual" className="flex items-center gap-2">
                                    <User className="h-4 w-4" />
                                    <span>Individual ({responses.length})</span>
                                </TabsTrigger>
                            </TabsList>
                        </div>

                        {/* TAB 1: SUMMARY / RESPONSES AS A WHOLE */}
                        <TabsContent value="summary" className="space-y-6">
                            {questions.length === 0 ? (
                                <Card className="border-dashed p-8 text-center">
                                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                                        <ListChecks className="h-6 w-6" />
                                    </div>
                                    <h4 className="mt-4 text-lg font-semibold">
                                        No registration questions configured
                                    </h4>
                                    <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
                                        Add custom questions and sections in the Registration Form
                                        builder to collect attendee preferences and information.
                                    </p>
                                    <div className="mt-6">
                                        <Button asChild>
                                            <Link href={registrationForm.url(event.id)}>
                                                Configure Registration Form
                                            </Link>
                                        </Button>
                                    </div>
                                </Card>
                            ) : responses.length === 0 ? (
                                <Card className="border-dashed p-8 text-center">
                                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                                        <Users className="h-6 w-6" />
                                    </div>
                                    <h4 className="mt-4 text-lg font-semibold">
                                        No responses submitted yet
                                    </h4>
                                    <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
                                        Your registration questions are set up! Once students register
                                        for this event, aggregated statistics and response
                                        breakdowns will populate here in real time.
                                    </p>
                                </Card>
                            ) : (
                                <div className="space-y-8">
                                    {questionsBySection.map((group, groupIdx) => (
                                        <div key={group.section?.id ?? `ungrouped-${groupIdx}`} className="space-y-4">
                                            {/* Section Header if section exists */}
                                            {group.section ? (
                                                <div className="rounded-lg border bg-muted/30 p-4">
                                                    <div className="flex items-center gap-2">
                                                        <Layers className="h-4 w-4 text-primary" />
                                                        <h4 className="font-semibold text-base">
                                                            {group.section.title}
                                                        </h4>
                                                    </div>
                                                    {group.section.description && (
                                                        <p className="text-sm text-muted-foreground mt-1">
                                                            {group.section.description}
                                                        </p>
                                                    )}
                                                </div>
                                            ) : sections.length > 0 ? (
                                                <div className="rounded-lg border bg-muted/20 p-3">
                                                    <h4 className="font-medium text-sm text-muted-foreground">
                                                        Ungrouped questions
                                                    </h4>
                                                </div>
                                            ) : null}

                                            {/* Questions in this Section */}
                                            <div className="space-y-4">
                                                {group.aggregates.map((agg, qIdx) => {
                                                    const questionNumber =
                                                        questions.findIndex(
                                                            (q) => q.id === agg.question_id,
                                                        ) + 1;
                                                    const totalRespondents = stats.total_registrations;
                                                    const answerRate =
                                                        totalRespondents > 0
                                                            ? Math.round(
                                                                (agg.total_answers /
                                                                    totalRespondents) *
                                                                100,
                                                            )
                                                            : 0;

                                                    return (
                                                        <Card
                                                            key={agg.question_id}
                                                            className="shadow-xs bg-card/60"
                                                        >
                                                            <CardHeader className="pb-3">
                                                                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                                                    <div className="space-y-1">
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="font-mono text-xs font-semibold text-primary">
                                                                                Q{questionNumber}
                                                                            </span>
                                                                            <Badge
                                                                                variant="outline"
                                                                                className="text-xs uppercase tracking-wider font-medium"
                                                                            >
                                                                                {agg.type.replace(
                                                                                    '_',
                                                                                    ' ',
                                                                                )}
                                                                            </Badge>
                                                                            {agg.is_required && (
                                                                                <Badge
                                                                                    variant="secondary"
                                                                                    className="text-xs"
                                                                                >
                                                                                    Required
                                                                                </Badge>
                                                                            )}
                                                                        </div>
                                                                        <h4 className="text-base font-semibold text-foreground">
                                                                            {agg.question_text}
                                                                        </h4>
                                                                    </div>
                                                                    <Badge
                                                                        variant="outline"
                                                                        className="self-start text-xs text-muted-foreground"
                                                                    >
                                                                        {agg.total_answers} of{' '}
                                                                        {totalRespondents} answered (
                                                                        {answerRate}%)
                                                                    </Badge>
                                                                </div>
                                                            </CardHeader>

                                                            <CardContent className="pt-2">
                                                                {/* Choice Types: Multiple Choice, Dropdown, Checkbox */}
                                                                {(agg.type === 'multiple_choice' ||
                                                                    agg.type === 'dropdown' ||
                                                                    agg.type === 'checkbox') && (
                                                                        <div className="space-y-3">
                                                                            {agg.type === 'checkbox' && (
                                                                                <p className="text-xs text-muted-foreground italic flex items-center gap-1">
                                                                                    <CheckSquare className="h-3 w-3" />
                                                                                    Respondents can select
                                                                                    multiple options.
                                                                                </p>
                                                                            )}

                                                                            {Object.entries(
                                                                                agg.option_counts,
                                                                            ).length === 0 ? (
                                                                                <p className="text-sm text-muted-foreground italic">
                                                                                    No options recorded.
                                                                                </p>
                                                                            ) : (
                                                                                Object.entries(
                                                                                    agg.option_counts,
                                                                                ).map(([opt, count]) => {
                                                                                    const denominator =
                                                                                        agg.type ===
                                                                                            'checkbox'
                                                                                            ? Math.max(
                                                                                                1,
                                                                                                totalRespondents,
                                                                                            )
                                                                                            : Math.max(
                                                                                                1,
                                                                                                agg.total_answers,
                                                                                            );
                                                                                    const pct = Math.round(
                                                                                        (count /
                                                                                            denominator) *
                                                                                        100,
                                                                                    );

                                                                                    return (
                                                                                        <div
                                                                                            key={opt}
                                                                                            className="space-y-1.5"
                                                                                        >
                                                                                            <div className="flex items-center justify-between text-sm">
                                                                                                <span className="font-medium flex items-center gap-1.5">
                                                                                                    {agg.type ===
                                                                                                        'checkbox' ? (
                                                                                                        <CheckSquare className="h-3.5 w-3.5 text-muted-foreground" />
                                                                                                    ) : (
                                                                                                        <CircleDot className="h-3.5 w-3.5 text-muted-foreground" />
                                                                                                    )}
                                                                                                    {opt}
                                                                                                </span>
                                                                                                <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                                                                                                    {count}{' '}
                                                                                                    (
                                                                                                    {pct}
                                                                                                    %)
                                                                                                </span>
                                                                                            </div>
                                                                                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                                                                                                <div
                                                                                                    className="h-full rounded-full bg-primary transition-all duration-300"
                                                                                                    style={{
                                                                                                        width: `${pct}%`,
                                                                                                    }}
                                                                                                />
                                                                                            </div>
                                                                                        </div>
                                                                                    );
                                                                                })
                                                                            )}
                                                                        </div>
                                                                    )}

                                                                {/* Text Question Type */}
                                                                {agg.type === 'text' && (
                                                                    <div className="space-y-3">
                                                                        {agg.text_answers.length >
                                                                            4 && (
                                                                                <div className="relative max-w-sm">
                                                                                    <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                                                                                    <Input
                                                                                        placeholder="Search text answers..."
                                                                                        className="h-8 pl-8 text-xs"
                                                                                        value={
                                                                                            textSearchQueries[
                                                                                            agg.question_id
                                                                                            ] ?? ''
                                                                                        }
                                                                                        onChange={(e) =>
                                                                                            setTextSearchQueries(
                                                                                                (
                                                                                                    prev,
                                                                                                ) => ({
                                                                                                    ...prev,
                                                                                                    [agg.question_id]:
                                                                                                        e
                                                                                                            .target
                                                                                                            .value,
                                                                                                }),
                                                                                            )
                                                                                        }
                                                                                    />
                                                                                </div>
                                                                            )}

                                                                        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                                                                            {agg.text_answers.length ===
                                                                                0 ? (
                                                                                <p className="text-sm text-muted-foreground italic">
                                                                                    No text answers
                                                                                    recorded yet.
                                                                                </p>
                                                                            ) : (
                                                                                agg.text_answers
                                                                                    .filter(
                                                                                        (ans) => {
                                                                                            const q = (
                                                                                                textSearchQueries[
                                                                                                agg.question_id
                                                                                                ] ?? ''
                                                                                            )
                                                                                                .trim()
                                                                                                .toLowerCase();
                                                                                            if (!q)
                                                                                                return true;
                                                                                            return (
                                                                                                ans.answer_text
                                                                                                    .toLowerCase()
                                                                                                    .includes(
                                                                                                        q,
                                                                                                    ) ||
                                                                                                ans.student_name
                                                                                                    .toLowerCase()
                                                                                                    .includes(
                                                                                                        q,
                                                                                                    ) ||
                                                                                                ans.student_number
                                                                                                    .toLowerCase()
                                                                                                    .includes(
                                                                                                        q,
                                                                                                    )
                                                                                            );
                                                                                        },
                                                                                    )
                                                                                    .map(
                                                                                        (
                                                                                            ans,
                                                                                            idx,
                                                                                        ) => (
                                                                                            <div
                                                                                                key={`${agg.question_id}-ans-${idx}`}
                                                                                                className="rounded-md border bg-muted/40 p-3 text-sm space-y-1.5"
                                                                                            >
                                                                                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                                                                                    <span className="font-semibold text-foreground">
                                                                                                        {
                                                                                                            ans.student_name
                                                                                                        }{' '}
                                                                                                        (
                                                                                                        {
                                                                                                            ans.student_number
                                                                                                        }
                                                                                                        )
                                                                                                    </span>
                                                                                                    <span>
                                                                                                        {formatDateTime(
                                                                                                            ans.submitted_at,
                                                                                                        )}
                                                                                                    </span>
                                                                                                </div>
                                                                                                <p className="text-foreground leading-relaxed">
                                                                                                    {
                                                                                                        ans.answer_text
                                                                                                    }
                                                                                                </p>
                                                                                            </div>
                                                                                        ),
                                                                                    )
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </CardContent>
                                                        </Card>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </TabsContent>

                        {/* TAB 2: INDIVIDUAL / RESPONSES PER INDIVIDUAL */}
                        <TabsContent value="individual" className="space-y-6">
                            {responses.length === 0 ? (
                                <Card className="border-dashed p-8 text-center">
                                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                                        <Users className="h-6 w-6" />
                                    </div>
                                    <h4 className="mt-4 text-lg font-semibold">
                                        No registered respondents yet
                                    </h4>
                                    <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
                                        Individual answer sheets will appear here once attendees
                                        register and fill out the questionnaire.
                                    </p>
                                </Card>
                            ) : (
                                <div className="space-y-4">
                                    {/* Search & Filter Toolbar */}
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex flex-1 flex-wrap items-center gap-2">
                                            <div className="relative min-w-56 flex-1 sm:max-w-xs">
                                                <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                                <Input
                                                    placeholder="Search student, ID, or course..."
                                                    className="pl-9 text-sm"
                                                    value={searchQuery}
                                                    onChange={(e) => {
                                                        setSearchQuery(e.target.value);
                                                        setSelectedResponseIndex(0);
                                                    }}
                                                />
                                            </div>

                                            {departments.length > 0 && (
                                                <Select
                                                    value={departmentFilter}
                                                    onValueChange={(val) => {
                                                        setDepartmentFilter(val);
                                                        setSelectedResponseIndex(0);
                                                    }}
                                                >
                                                    <SelectTrigger className="w-48 text-sm">
                                                        <SelectValue placeholder="All Departments" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="all">
                                                            All Departments
                                                        </SelectItem>
                                                        {departments.map((dept) => (
                                                            <SelectItem key={dept} value={dept}>
                                                                {dept}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            )}
                                        </div>

                                        {/* Paginator / Quick Navigator */}
                                        {filteredResponses.length > 0 && (
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    variant="outline"
                                                    size="icon"
                                                    className="h-8 w-8"
                                                    disabled={selectedResponseIndex <= 0}
                                                    onClick={() =>
                                                        setSelectedResponseIndex((prev) =>
                                                            Math.max(0, prev - 1),
                                                        )
                                                    }
                                                    title="Previous respondent"
                                                >
                                                    <ChevronLeft className="h-4 w-4" />
                                                </Button>

                                                <span className="text-xs font-medium tabular-nums text-muted-foreground min-w-24 text-center">
                                                    {selectedResponseIndex + 1} of{' '}
                                                    {filteredResponses.length}
                                                </span>

                                                <Button
                                                    variant="outline"
                                                    size="icon"
                                                    className="h-8 w-8"
                                                    disabled={
                                                        selectedResponseIndex >=
                                                        filteredResponses.length - 1
                                                    }
                                                    onClick={() =>
                                                        setSelectedResponseIndex((prev) =>
                                                            Math.min(
                                                                filteredResponses.length - 1,
                                                                prev + 1,
                                                            ),
                                                        )
                                                    }
                                                    title="Next respondent"
                                                >
                                                    <ChevronRight className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        )}
                                    </div>

                                    {/* Main Content Layout: Respondent List + Individual Questionnaire Sheet */}
                                    {filteredResponses.length === 0 ? (
                                        <Card className="p-8 text-center border-dashed">
                                            <p className="text-sm text-muted-foreground">
                                                No respondents match your search criteria.
                                            </p>
                                        </Card>
                                    ) : (
                                        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                                            {/* Left Column: Respondent Directory Selector */}
                                            <div className="space-y-2 lg:col-span-4">
                                                <div className="flex items-center justify-between text-xs text-muted-foreground font-medium px-1">
                                                    <span>
                                                        Respondents ({filteredResponses.length})
                                                    </span>
                                                    <span>Click to inspect</span>
                                                </div>
                                                <div className="max-h-[700px] space-y-1.5 overflow-y-auto pr-1">
                                                    {filteredResponses.map((item, idx) => {
                                                        const isSelected =
                                                            idx === selectedResponseIndex;
                                                        return (
                                                            <button
                                                                key={item.id}
                                                                type="button"
                                                                onClick={() =>
                                                                    setSelectedResponseIndex(idx)
                                                                }
                                                                className={`w-full rounded-lg border p-3 text-left transition-all flex items-start gap-3 ${isSelected
                                                                        ? 'border-primary bg-primary/10 ring-1 ring-primary shadow-xs'
                                                                        : 'border-border bg-card/60 hover:bg-muted/50'
                                                                    }`}
                                                            >
                                                                <Avatar className="h-9 w-9 shrink-0">
                                                                    {item.student.avatar && (
                                                                        <AvatarImage
                                                                            src={item.student.avatar}
                                                                            alt={
                                                                                item.student.name ??
                                                                                'Student'
                                                                            }
                                                                        />
                                                                    )}
                                                                    <AvatarFallback className="text-xs font-semibold">
                                                                        {getInitials(
                                                                            item.student.name,
                                                                        )}
                                                                    </AvatarFallback>
                                                                </Avatar>
                                                                <div className="min-w-0 flex-1">
                                                                    <p className="font-semibold text-sm truncate text-foreground">
                                                                        {item.student.name ??
                                                                            'Student'}
                                                                    </p>
                                                                    <p className="text-xs text-muted-foreground truncate">
                                                                        {item.student
                                                                            .student_number ?? '—'}
                                                                        {item.student.course
                                                                            ? ` · ${item.student.course}`
                                                                            : ''}
                                                                        {item.student.section
                                                                            ? ` ${item.student.section}`
                                                                            : ''}
                                                                    </p>
                                                                    <p className="text-[11px] text-muted-foreground mt-0.5">
                                                                        {formatDate(
                                                                            item.registered_at,
                                                                        )}
                                                                    </p>
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Right Column: Complete Answer Sheet for Selected Student */}
                                            <div className="space-y-6 lg:col-span-8">
                                                {activeResponse && (
                                                    <>
                                                        {/* Student Profile Card */}
                                                        <Card className="bg-card/70 border shadow-xs">
                                                            <CardHeader className="pb-3">
                                                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                                                                    <div className="flex items-center gap-3">
                                                                        <Avatar className="h-12 w-12 border">
                                                                            {activeResponse.student
                                                                                .avatar && (
                                                                                    <AvatarImage
                                                                                        src={
                                                                                            activeResponse
                                                                                                .student
                                                                                                .avatar
                                                                                        }
                                                                                        alt={
                                                                                            activeResponse
                                                                                                .student
                                                                                                .name ??
                                                                                            'Student'
                                                                                        }
                                                                                    />
                                                                                )}
                                                                            <AvatarFallback className="font-semibold text-sm">
                                                                                {getInitials(
                                                                                    activeResponse
                                                                                        .student
                                                                                        .name,
                                                                                )}
                                                                            </AvatarFallback>
                                                                        </Avatar>
                                                                        <div>
                                                                            <h4 className="text-lg font-bold leading-tight text-foreground">
                                                                                {activeResponse
                                                                                    .student.name ??
                                                                                    'Student'}
                                                                            </h4>
                                                                            <p className="text-xs text-muted-foreground">
                                                                                {activeResponse
                                                                                    .student
                                                                                    .student_number ??
                                                                                    '—'}
                                                                                {activeResponse
                                                                                    .student.email
                                                                                    ? ` · ${activeResponse.student.email}`
                                                                                    : ''}
                                                                            </p>
                                                                        </div>
                                                                    </div>

                                                                    <div className="flex flex-wrap items-center gap-2">
                                                                        <Badge
                                                                            variant="outline"
                                                                            className="text-xs"
                                                                        >
                                                                            Registered:{' '}
                                                                            {formatDateTime(
                                                                                activeResponse.registered_at,
                                                                            )}
                                                                        </Badge>
                                                                        {event.fee &&
                                                                            Number(event.fee) >
                                                                            0 && (
                                                                                <Badge
                                                                                    variant={
                                                                                        activeResponse.is_fee_paid
                                                                                            ? 'default'
                                                                                            : 'secondary'
                                                                                    }
                                                                                    className="text-xs uppercase"
                                                                                >
                                                                                    Fee:{' '}
                                                                                    {activeResponse.payment_status ??
                                                                                        'Unpaid'}
                                                                                </Badge>
                                                                            )}
                                                                    </div>
                                                                </div>
                                                            </CardHeader>
                                                            <CardContent className="pt-0">
                                                                <div className="flex flex-wrap gap-2 text-xs">
                                                                    {activeResponse.student
                                                                        .department && (
                                                                            <Badge variant="secondary">
                                                                                {
                                                                                    activeResponse
                                                                                        .student
                                                                                        .department
                                                                                }
                                                                            </Badge>
                                                                        )}
                                                                    {activeResponse.student
                                                                        .course && (
                                                                            <Badge variant="secondary">
                                                                                Course:{' '}
                                                                                {
                                                                                    activeResponse
                                                                                        .student
                                                                                        .course
                                                                                }
                                                                            </Badge>
                                                                        )}
                                                                    {activeResponse.student
                                                                        .year_level && (
                                                                            <Badge variant="secondary">
                                                                                Year{' '}
                                                                                {
                                                                                    activeResponse
                                                                                        .student
                                                                                        .year_level
                                                                                }
                                                                            </Badge>
                                                                        )}
                                                                    {activeResponse.student
                                                                        .section && (
                                                                            <Badge variant="secondary">
                                                                                Section{' '}
                                                                                {
                                                                                    activeResponse
                                                                                        .student
                                                                                        .section
                                                                                }
                                                                            </Badge>
                                                                        )}
                                                                </div>
                                                            </CardContent>
                                                        </Card>

                                                        {/* Responses by Section */}
                                                        <div className="space-y-6">
                                                            {questionsBySection.map(
                                                                (group, groupIdx) => {
                                                                    return (
                                                                        <div
                                                                            key={
                                                                                group.section?.id ??
                                                                                `ind-group-${groupIdx}`
                                                                            }
                                                                            className="space-y-3"
                                                                        >
                                                                            {group.section ? (
                                                                                <div className="rounded-lg border bg-muted/30 p-3">
                                                                                    <div className="flex items-center gap-2">
                                                                                        <Layers className="h-4 w-4 text-primary" />
                                                                                        <h4 className="font-semibold text-sm">
                                                                                            {
                                                                                                group
                                                                                                    .section
                                                                                                    .title
                                                                                            }
                                                                                        </h4>
                                                                                    </div>
                                                                                    {group
                                                                                        .section
                                                                                        .description && (
                                                                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                                                                {
                                                                                                    group
                                                                                                        .section
                                                                                                        .description
                                                                                                }
                                                                                            </p>
                                                                                        )}
                                                                                </div>
                                                                            ) : sections.length >
                                                                                0 ? (
                                                                                <div className="rounded-lg border bg-muted/20 p-2.5">
                                                                                    <h4 className="font-medium text-xs text-muted-foreground">
                                                                                        Ungrouped
                                                                                        questions
                                                                                    </h4>
                                                                                </div>
                                                                            ) : null}

                                                                            <div className="space-y-3">
                                                                                {group.questions.map(
                                                                                    (
                                                                                        question,
                                                                                        qIdx,
                                                                                    ) => {
                                                                                        const questionGlobalIdx =
                                                                                            questions.findIndex(
                                                                                                (
                                                                                                    q,
                                                                                                ) =>
                                                                                                    q.id ===
                                                                                                    question.id,
                                                                                            ) + 1;
                                                                                        const answerItem =
                                                                                            activeResponse.answers.find(
                                                                                                (
                                                                                                    a,
                                                                                                ) =>
                                                                                                    a.question_id ===
                                                                                                    question.id,
                                                                                            );
                                                                                        const hasAnswer =
                                                                                            answerItem?.answer_text !=
                                                                                            null &&
                                                                                            answerItem.answer_text.trim() !==
                                                                                            '';

                                                                                        return (
                                                                                            <div
                                                                                                key={
                                                                                                    question.id
                                                                                                }
                                                                                                className="rounded-lg border p-4 bg-card/50 space-y-2.5"
                                                                                            >
                                                                                                <div className="flex items-center justify-between gap-2">
                                                                                                    <div className="flex items-center gap-2">
                                                                                                        <span className="font-mono text-xs font-semibold text-primary">
                                                                                                            Q
                                                                                                            {
                                                                                                                questionGlobalIdx
                                                                                                            }
                                                                                                        </span>
                                                                                                        <Badge
                                                                                                            variant="outline"
                                                                                                            className="text-[11px] uppercase tracking-wider"
                                                                                                        >
                                                                                                            {question.type.replace(
                                                                                                                '_',
                                                                                                                ' ',
                                                                                                            )}
                                                                                                        </Badge>
                                                                                                        {question.is_required && (
                                                                                                            <Badge
                                                                                                                variant="secondary"
                                                                                                                className="text-[11px]"
                                                                                                            >
                                                                                                                Required
                                                                                                            </Badge>
                                                                                                        )}
                                                                                                    </div>
                                                                                                </div>

                                                                                                <p className="font-medium text-sm text-foreground">
                                                                                                    {
                                                                                                        question.question_text
                                                                                                    }
                                                                                                </p>

                                                                                                {/* Answer Display */}
                                                                                                <div className="pt-1">
                                                                                                    {!hasAnswer ? (
                                                                                                        <p className="text-xs text-muted-foreground italic">
                                                                                                            (No
                                                                                                            answer
                                                                                                            provided)
                                                                                                        </p>
                                                                                                    ) : question.type ===
                                                                                                        'checkbox' ? (
                                                                                                        <div className="flex flex-wrap gap-1.5">
                                                                                                            {answerItem.selected_options.map(
                                                                                                                (
                                                                                                                    opt,
                                                                                                                    oIdx,
                                                                                                                ) => (
                                                                                                                    <Badge
                                                                                                                        key={
                                                                                                                            oIdx
                                                                                                                        }
                                                                                                                        variant="secondary"
                                                                                                                        className="flex items-center gap-1 text-xs py-1 px-2.5"
                                                                                                                    >
                                                                                                                        <Check className="h-3 w-3 text-primary" />
                                                                                                                        <span>
                                                                                                                            {
                                                                                                                                opt
                                                                                                                            }
                                                                                                                        </span>
                                                                                                                    </Badge>
                                                                                                                ),
                                                                                                            )}
                                                                                                        </div>
                                                                                                    ) : question.type ===
                                                                                                        'multiple_choice' ||
                                                                                                        question.type ===
                                                                                                        'dropdown' ? (
                                                                                                        <Badge
                                                                                                            variant="secondary"
                                                                                                            className="flex items-center gap-1.5 text-xs py-1 px-2.5 inline-flex"
                                                                                                        >
                                                                                                            <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                                                                                                            <span>
                                                                                                                {
                                                                                                                    answerItem.answer_text
                                                                                                                }
                                                                                                            </span>
                                                                                                        </Badge>
                                                                                                    ) : (
                                                                                                        <div className="rounded-md bg-muted/40 p-3 text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                                                                                                            {
                                                                                                                answerItem.answer_text
                                                                                                            }
                                                                                                        </div>
                                                                                                    )}
                                                                                                </div>
                                                                                            </div>
                                                                                        );
                                                                                    },
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                },
                                                            )}
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </TabsContent>
                    </Tabs>
                </div>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
