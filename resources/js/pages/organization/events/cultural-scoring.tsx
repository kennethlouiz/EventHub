import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Award,
    ChevronLeft,
    Plus,
    Scale,
    Trophy,
    UserCheck,
    CheckCircle2,
    Clock,
    AlertCircle,
    FileText,
    Pencil,
    Palette,
    Music,
    Sparkles,
    BookOpen,
    Crown,
    Users,
    Sliders,
    Search,
    Check,
    Eye,
    FileCheck2,
    AlertTriangle,
    Hash,
    HelpCircle,
    MessageSquare,
} from 'lucide-react';
import React, { useState, useMemo } from 'react';
import {
    finalize,
    storeEntry,
    storeQuizScore,
    storeScore,
    updateParticipation,
} from '@/actions/App/Http/Controllers/Organization/CulturalScoringController';
import { show as showEvent } from '@/actions/App/Http/Controllers/Organization/EventController';
import { CompetitionLiveRegion, useCompetitionEditor } from '@/components/competition/competition-live-region';
import { CompetitionResultsActions } from '@/components/competition/competition-results-actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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
import { Textarea } from '@/components/ui/textarea';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { DEPARTMENT_HEX_COLORS  } from '@/config/department-colors';
import type {DepartmentCode} from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import type {
    EventResource,
    CulturalEventResource,
    CulturalEntry,
    CulturalCriterion,
} from '@/types/models';

interface CulturalScoringPageProps {
    event: { data: EventResource };
    culturalEvent: CulturalEventResource;
    spec: {
        category: string;
        participants?: {
            student: number;
            min_student?: number;
            student_coach: number;
            faculty_coach: number;
        };
        prep_time?: string;
        delivery_time?: string;
        duration?: string;
        word_limit?: string;
        materials?: string;
        repertoire?: string;
        prohibited?: string;
        theme?: string;
        subject?: string;
        style?: string;
        instruments?: string;
        accompaniment?: string;
        staging?: string;
        copies?: string;
        attire?: string;
        props?: string;
        disciplines?: string;
        mandatory?: string;
        stunt_limits?: string;
        format?: string;
        venue_rule?: string;
        general_tier?: string;
        max_score?: number;
        rules_guidelines?: string | null;
        confirmation_required?: string;
        topics?: string;
        rounds?: Array<{
            name: string;
            points: number;
            time_seconds: number;
            questions: number;
        }>;
        criteria: CulturalCriterion[];
        deductions?: {
            rule?: string;
            rate_per_30s?: number;
            word_count_penalty?: number;
            stunt_level_violation_penalty?: number;
            undertime_penalty?: number;
            time_penalty_rate_per_30s?: number;
            min_seconds?: number;
            max_seconds?: number;
            min_words?: number;
            max_words?: number;
        };
    };
    departments: Array<{ code: string; label: string }>;
    registeredStudents: Array<{
        id: number;
        name: string;
        department: string | null;
        student_number: string | null;
    }>;
    allCulturalEvents?: Array<{
        id: number;
        cultural_type: string;
        venue?: string | null;
        schedule?: string | null;
    }>;
}

const TIER_POINTS_MAP: Record<string, string> = {
    TIER_25: '1st: 25 pts · 2nd: 20 pts · 3rd: 15 pts · Participation: 5 pts',
    TIER_20: '1st: 20 pts · 2nd: 15 pts · 3rd: 10 pts · Participation: 5 pts',
    TIER_8: '1st: 8 pts · 2nd: 6 pts · 3rd: 4 pts · Participation: 2 pts',
    TIER_5: '1st: 5 pts · 2nd: 4 pts · 3rd: 3 pts · Participation: 1 pt',
    TIER_PAGEANT: '1st: 8 pts · 2nd: 7 pts · 3rd: 6 pts · Participation: 2 pts',
};

function ParticipationSelector({
    entry,
    eventId,
    categoryId,
}: {
    entry: CulturalEntry;
    eventId: number;
    categoryId: number;
}) {
    const form = useForm({ participation_status: entry.participation_status });
    useCompetitionEditor(form.processing);

    return (
        <div className="space-y-1.5">
            <Label htmlFor={`participation-${entry.id}`}>Participation</Label>
            <Select
                value={entry.participation_status}
                disabled={form.processing}
                onValueChange={(status) => {
                    form.transform(() => ({ participation_status: status }));
                    form.patch(
                        updateParticipation.url({ event: eventId, culturalEvent: categoryId, entry: entry.id }),
                        { preserveScroll: true },
                    );
                }}
            >
                <SelectTrigger id={`participation-${entry.id}`} className="w-full">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="pending">Pending confirmation</SelectItem>
                    <SelectItem value="participated">Participated</SelectItem>
                    <SelectItem value="did_not_participate">Did not participate</SelectItem>
                </SelectContent>
            </Select>
            {form.errors.participation_status && (
                <p className="text-xs text-destructive" role="alert">{form.errors.participation_status}</p>
            )}
        </div>
    );
}

/**
 * Coordinate cultural entries, rubric/quiz scores, participation and finalization.
 *
 * Local dialogs stage edits; server rules determine eligibility, deductions and
 * rankings. Competition refresh must wait while score entry is dirty.
 */
export default function CulturalScoringPage({
    event,
    culturalEvent,
    spec,
    departments,
    registeredStudents = [],
    allCulturalEvents = [],
}: CulturalScoringPageProps) {
    const currentEvent = event.data;
    const entries = culturalEvent.entries ?? [];
    const showPlacementPoints = !!(culturalEvent.effective_placement_points || spec.general_tier);
    const pointValues = culturalEvent.effective_placement_points;
    const pointsSummary = pointValues
        ? `1st: ${pointValues.champion} pts · 2nd: ${pointValues.first_runner_up} pts · 3rd: ${pointValues.second_runner_up} pts · Participation: ${pointValues.participation} pts`
        : (TIER_POINTS_MAP[spec.general_tier ?? ''] ?? 'General Intramural Placing Points');

    const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
    const [isScoreModalOpen, setIsScoreModalOpen] = useState(false);
    const [isFinalizeModalOpen, setIsFinalizeModalOpen] = useState(false);
    const [selectedEntry, setSelectedEntry] = useState<CulturalEntry | null>(null);
    const [viewJudgeScore, setViewJudgeScore] = useState<{
        entry: CulturalEntry;
        score: NonNullable<CulturalEntry['scores']>[number];
    } | null>(null);

    const [searchEntryQuery, setSearchEntryQuery] = useState('');
    const [studentSearchQuery, setStudentSearchQuery] = useState('');

    // Entry Form
    const entryForm = useForm({
        id: null as number | null,
        department: departments[0]?.code ?? 'CCS',
        contestant_name: '',
        entry_number: '' as string | number,
        materials_submitted: true,
        deductions: '0',
        notes: '',
        student_ids: [] as number[],
    });

    // Judge score form
    const scoreForm = useForm({
        judge_name: 'Judge 1',
        criteria_scores: {} as Record<string, number>,
        deductions: '0',
        duration_seconds: '',
        word_count: '',
        stunt_violations: '',
        remarks: '',
    });

    const finalizeForm = useForm({ podium_entry_ids: [] as number[] });
    const participants = entries.filter((entry) => entry.participation_status === 'participated');
    const pendingParticipation = entries.filter((entry) => entry.participation_status === 'pending').length;
    const podiumCount = Math.min(3, participants.length);
    const podiumComplete = finalizeForm.data.podium_entry_ids.length === podiumCount
        && finalizeForm.data.podium_entry_ids.every((id) => participants.some((entry) => entry.id === id))
        && new Set(finalizeForm.data.podium_entry_ids).size === podiumCount;

    // Quiz Bowl is scored per round (correct answers x round points), not by judges.
    const quizRounds = spec.rounds ?? [];
    const isQuizBowl = quizRounds.length > 0;
    const [isQuizModalOpen, setIsQuizModalOpen] = useState(false);
    const quizForm = useForm({
        rounds: {} as Record<string, number>,
        tiebreak_points: '0',
    });

    const quizRoundsTotal = quizRounds.reduce(
        (sum, round) =>
            sum + (Number(quizForm.data.rounds[round.name]) || 0) * round.points,
        0,
    );
    const quizTotal = quizRoundsTotal + (Number(quizForm.data.tiebreak_points) || 0);

    const handleOpenQuizModal = (entry: CulturalEntry) => {
        setSelectedEntry(entry);
        quizForm.clearErrors();
        quizForm.setData({
            rounds: Object.fromEntries(
                quizRounds.map((round) => [
                    round.name,
                    entry.quiz_scores?.rounds?.[round.name] ?? 0,
                ]),
            ),
            tiebreak_points: String(entry.quiz_scores?.tiebreak_points ?? 0),
        });
        setIsQuizModalOpen(true);
    };

    const handleSubmitQuiz = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedEntry) return;

        quizForm.post(
            storeQuizScore.url({
                event: currentEvent.id,
                culturalEvent: culturalEvent.id!,
                entry: selectedEntry.id,
            }),
            { onSuccess: () => setIsQuizModalOpen(false) },
        );
    };

    // Category Visual Configuration
    const categoryConfig = useMemo(() => {
        const cat = (spec.category || '').toLowerCase();
        if (cat.includes('visual')) {
            return {
                icon: Palette,
                label: 'Visual Arts',
                badgeClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30',
                accentClass: 'text-rose-500',
                gradientBg: 'from-rose-500/10 via-amber-500/5 to-transparent',
            };
        }
        if (cat.includes('musical')) {
            return {
                icon: Music,
                label: 'Musical',
                badgeClass: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/30',
                accentClass: 'text-violet-500',
                gradientBg: 'from-violet-500/10 via-purple-500/5 to-transparent',
            };
        }
        if (cat.includes('dance')) {
            return {
                icon: Sparkles,
                label: 'Dance',
                badgeClass: 'bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400 border-fuchsia-500/30',
                accentClass: 'text-fuchsia-500',
                gradientBg: 'from-fuchsia-500/10 via-pink-500/5 to-transparent',
            };
        }
        if (cat.includes('literary')) {
            return {
                icon: BookOpen,
                label: 'Literary',
                badgeClass: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/30',
                accentClass: 'text-cyan-500',
                gradientBg: 'from-cyan-500/10 via-blue-500/5 to-transparent',
            };
        }
        return {
            icon: Crown,
            label: spec.category || 'Special Events',
            badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30',
            accentClass: 'text-amber-500',
            gradientBg: 'from-amber-500/10 via-yellow-500/5 to-transparent',
        };
    }, [spec.category]);

    const CategoryIcon = categoryConfig.icon;

    // Filtered entries
    const filteredEntries = useMemo(() => {
        if (!searchEntryQuery.trim()) return entries;
        const q = searchEntryQuery.toLowerCase().trim();
        return entries.filter(
            (e) =>
                e.department.toLowerCase().includes(q) ||
                e.contestant_name.toLowerCase().includes(q) ||
                (e.students &&
                    e.students.some((s) => s.name.toLowerCase().includes(q))),
        );
    }, [entries, searchEntryQuery]);

    const isFinalized = culturalEvent.is_finalized;

    const tbdEntriesCount = useMemo(() => {
        return entries.filter(
            (e) =>
                !e.contestant_name ||
                e.contestant_name.trim().toUpperCase() === 'TBD',
        ).length;
    }, [entries]);

    const confirmedEntriesCount = entries.length - tbdEntriesCount;

    const isEditingTbd = useMemo(() => {
        if (!entryForm.data.id) return false;
        const entry = entries.find((e) => e.id === entryForm.data.id);
        return Boolean(
            entry &&
                (!entry.contestant_name ||
                    entry.contestant_name.trim().toUpperCase() === 'TBD'),
        );
    }, [entryForm.data.id, entries]);

    const editingEntry = useMemo(
        () =>
            entryForm.data.id
                ? (entries.find((e) => e.id === entryForm.data.id) ?? null)
                : null,
        [entryForm.data.id, entries],
    );

    const editingTeamName =
        editingEntry?.competition_team_name ||
        editingEntry?.department_label ||
        editingEntry?.department ||
        '';

    const availableDepartments = useMemo(() => {
        const taken = new Set(entries.map((e) => e.department));
        return departments.filter((dept) => !taken.has(dept.code));
    }, [departments, entries]);

    const handleOpenAddEntry = () => {
        entryForm.reset();
        entryForm.setData({
            id: null,
            department: availableDepartments[0]?.code ?? departments[0]?.code ?? 'CCS',
            contestant_name: '',
            entry_number: entries.length + 1,
            materials_submitted: true,
            deductions: '0',
            notes: '',
            student_ids: [],
        });
        setStudentSearchQuery('');
        setIsEntryModalOpen(true);
    };

    const handleOpenEditEntry = (entry: CulturalEntry) => {
        const isTbd =
            !entry.contestant_name ||
            entry.contestant_name.trim().toUpperCase() === 'TBD';
        entryForm.setData({
            id: entry.id,
            department: entry.department,
            contestant_name: isTbd ? '' : entry.contestant_name,
            entry_number: entry.entry_number ?? '',
            materials_submitted: entry.materials_submitted,
            deductions: String(entry.deductions ?? 0),
            notes: entry.notes ?? '',
            student_ids: entry.student_ids ?? [],
        });
        setStudentSearchQuery('');
        setIsEntryModalOpen(true);
    };

    const handleSubmitEntry = (e: React.FormEvent) => {
        e.preventDefault();
        entryForm.post(
            storeEntry.url({
                event: currentEvent.id,
                culturalEvent: culturalEvent.id!,
            }),
            {
                onSuccess: () => {
                    setIsEntryModalOpen(false);
                },
            },
        );
    };

    // Scoring dialogs stage rubric inputs separately from entry identity/participation edits.
    const handleOpenScoreModal = (entry: CulturalEntry) => {
        setSelectedEntry(entry);
        const existingCount = entry.scores?.length ?? 0;
        const initialScores: Record<string, number> = {};
        spec.criteria.forEach((crit) => {
            initialScores[crit.name] = Math.round(crit.weight * 0.85);
        });
        scoreForm.setData({
            judge_name: `Judge ${existingCount + 1}`,
            criteria_scores: initialScores,
            deductions: '0',
            duration_seconds: '',
            word_count: '',
            stunt_violations: '',
            remarks: '',
        });
        setIsScoreModalOpen(true);
    };

    // Calculate automatic deductions preview based on official proposal rules
    const computedAutomaticDeductions = useMemo(() => {
        let penalty = 0;
        const deductionsSpec = spec.deductions;
        if (!deductionsSpec) return penalty;

        // Duration deductions
        if (scoreForm.data.duration_seconds) {
            const sec = Number(scoreForm.data.duration_seconds);
            if (!Number.isNaN(sec)) {
                if (
                    deductionsSpec.min_seconds != null &&
                    sec < deductionsSpec.min_seconds
                ) {
                    const diff = deductionsSpec.min_seconds - sec;
                    const increments = Math.ceil(diff / 30);
                    const rate =
                        deductionsSpec.time_penalty_rate_per_30s ??
                        deductionsSpec.rate_per_30s ??
                        1.0;
                    penalty +=
                        increments * rate +
                        (deductionsSpec.undertime_penalty ?? 0);
                } else if (
                    deductionsSpec.max_seconds != null &&
                    sec > deductionsSpec.max_seconds
                ) {
                    const diff = sec - deductionsSpec.max_seconds;
                    const increments = Math.ceil(diff / 30);
                    const rate =
                        deductionsSpec.time_penalty_rate_per_30s ??
                        deductionsSpec.rate_per_30s ??
                        1.0;
                    penalty += increments * rate;
                }
            }
        }

        // Word count penalty
        if (scoreForm.data.word_count) {
            const words = Number(scoreForm.data.word_count);
            if (!Number.isNaN(words)) {
                if (
                    (deductionsSpec.min_words != null &&
                        words < deductionsSpec.min_words) ||
                    (deductionsSpec.max_words != null &&
                        words > deductionsSpec.max_words)
                ) {
                    penalty += deductionsSpec.word_count_penalty ?? 2.0;
                }
            }
        }

        // Stunt violations
        if (scoreForm.data.stunt_violations) {
            const count = Number(scoreForm.data.stunt_violations);
            if (!Number.isNaN(count) && count > 0) {
                penalty +=
                    count *
                    (deductionsSpec.stunt_level_violation_penalty ?? 5.0);
            }
        }

        return penalty;
    }, [scoreForm.data, spec.deductions]);

    const computeCurrentJudgeTotal = () => {
        const sub = Object.values(scoreForm.data.criteria_scores).reduce(
            (acc, v) => acc + (Number(v) || 0),
            0,
        );
        const manualDed = Number(scoreForm.data.deductions) || 0;
        const totalDed = manualDed + computedAutomaticDeductions;
        return Math.max(0, sub - totalDed);
    };

    const handleSubmitScore = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedEntry) return;

        scoreForm.post(
            storeScore.url({
                event: currentEvent.id,
                culturalEvent: culturalEvent.id!,
                entry: selectedEntry.id,
            }),
            {
                onSuccess: () => {
                    setIsScoreModalOpen(false);
                },
            },
        );
    };

    // Finalization selects an explicit podium after participation is confirmed on the server.
    const handleOpenFinalize = () => {
        finalizeForm.clearErrors();
        finalizeForm.setData('podium_entry_ids', Array.from({ length: podiumCount }, (_, index) =>
            participants.find((entry) => entry.rank === index + 1)?.id ?? 0,
        ));
        setIsFinalizeModalOpen(true);
    };

    const handleConfirmFinalize = () => {
        if (pendingParticipation > 0 || !podiumComplete) return;
        finalizeForm.post(
            finalize.url({
                event: currentEvent.id,
                culturalEvent: culturalEvent.id!,
            }),
            {
                onSuccess: () => {
                    setIsFinalizeModalOpen(false);
                },
            },
        );
    };

    const breadcrumbs = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Competition', href: '/organization/sports' },
        { title: currentEvent.title, href: showEvent.url(currentEvent.id) },
        { title: `${culturalEvent.cultural_type} Workspace`, href: '#' },
    ];

    const eligibleStudents = useMemo(() => {
        const dept = entryForm.data.department;
        const matchingDept = registeredStudents.filter(
            (s) => s.department === dept,
        );
        const list =
            matchingDept.length > 0 ||
            registeredStudents.some((s) => s.department === dept)
                ? matchingDept
                : registeredStudents;
        if (!studentSearchQuery.trim()) return list;
        const q = studentSearchQuery.toLowerCase().trim();
        return list.filter(
            (s) =>
                s.name.toLowerCase().includes(q) ||
                (s.student_number && s.student_number.toLowerCase().includes(q)),
        );
    }, [registeredStudents, entryForm.data.department, studentSearchQuery]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <CompetitionLiveRegion eventIds={[currentEvent.id]} only={['event', 'culturalEvent', 'spec', 'allCulturalEvents', 'registeredStudents']} blocked={isEntryModalOpen || isScoreModalOpen || isQuizModalOpen || isFinalizeModalOpen || entryForm.processing || scoreForm.processing || quizForm.processing || finalizeForm.processing}>
            <Head
                title={`${culturalEvent.cultural_type} - Official Judging & Scoring`}
            />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 sm:p-6 lg:p-8">
                {/* Top Header Card */}
                <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-card p-6 shadow-xs sm:p-8">
                    <div
                        className={cn(
                            'pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gradient-to-br opacity-40 blur-3xl',
                            categoryConfig.gradientBg,
                        )}
                    />

                    <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                        <div className="flex items-start gap-4">
                            <Link href={showEvent.url(currentEvent.id)}>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="mt-0.5 size-10 shrink-0 rounded-xl transition-transform hover:-translate-x-0.5"
                                    title="Back to Event Workspace"
                                >
                                    <ChevronLeft className="size-5" />
                                </Button>
                            </Link>

                            <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Badge
                                        variant="outline"
                                        className={cn(
                                            'gap-1.5 px-3 py-1 text-xs font-bold uppercase tracking-wider',
                                            categoryConfig.badgeClass,
                                        )}
                                    >
                                        <CategoryIcon className="size-3.5" />
                                        <span>{spec.category}</span>
                                    </Badge>

                                    {showPlacementPoints && (
                                        <TooltipProvider>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Badge
                                                        variant="secondary"
                                                        className="cursor-help gap-1.5 px-2.5 py-1 text-xs font-semibold"
                                                    >
                                                        <Trophy className="size-3.5 text-amber-500" />
                                                        Placement points
                                                    </Badge>
                                                </TooltipTrigger>
                                                <TooltipContent className="text-xs">
                                                    {pointsSummary}
                                                </TooltipContent>
                                            </Tooltip>
                                        </TooltipProvider>
                                    )}

                                    {isFinalized && (
                                        <Badge className="bg-emerald-600/90 text-white gap-1.5 px-2.5 py-1 text-xs font-semibold">
                                            <CheckCircle2 className="size-3.5" />
                                            Rankings Finalized
                                        </Badge>
                                    )}
                                </div>

                                <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl lg:text-4xl">
                                    {culturalEvent.cultural_type}
                                </h1>

                                <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm text-muted-foreground">
                                    <span className="font-semibold text-foreground/90">
                                        {currentEvent.title}
                                    </span>
                                    <span>•</span>
                                    <span className="flex items-center gap-1.5">
                                        <Clock className="size-3.5 text-primary/70" />
                                        {culturalEvent.venue || 'CSPC Auditorium'}
                                    </span>
                                    {culturalEvent.schedule && (
                                        <>
                                            <span>•</span>
                                            <span>{culturalEvent.schedule}</span>
                                        </>
                                    )}
                                </p>
                            </div>
                        </div>

                        {/* Top Action Buttons & Category Switcher */}
                        <div className="flex w-full flex-wrap items-center gap-3 pt-2 lg:w-auto lg:pt-0">
                            <CompetitionResultsActions url={currentEvent.public_results_url} />
                            {allCulturalEvents.length > 1 && (
                                <Select
                                    value={String(culturalEvent.id)}
                                    onValueChange={(val) => {
                                        router.visit(`/organization/events/${currentEvent.id}/cultural/${val}`);
                                    }}
                                >
                                    <SelectTrigger className="w-full sm:w-64 h-10 rounded-xl border-purple-500/30 bg-background/90 hover:border-purple-500/60 font-medium text-xs sm:text-sm shadow-xs">
                                        <div className="flex items-center gap-2 truncate">
                                            <Sparkles className="size-3.5 text-purple-500 shrink-0" />
                                            <SelectValue placeholder="Switch category..." />
                                        </div>
                                    </SelectTrigger>
                                    <SelectContent className="max-h-80">
                                        {allCulturalEvents.map((ce) => (
                                            <SelectItem
                                                key={ce.id}
                                                value={String(ce.id)}
                                                className="cursor-pointer text-xs sm:text-sm py-2"
                                            >
                                                <div className="flex items-center justify-between w-full gap-2">
                                                    <span className="font-semibold">{ce.cultural_type}</span>
                                                    {ce.venue && (
                                                        <span className="text-[10px] text-muted-foreground truncate max-w-[120px]">
                                                            {ce.venue}
                                                        </span>
                                                    )}
                                                </div>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}

                            <Button
                                size="sm"
                                variant="outline"
                                className={cn(
                                    'h-10 w-full justify-center gap-2 rounded-xl px-4 font-semibold border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-700 sm:w-auto dark:text-emerald-400 dark:hover:bg-emerald-500/20',
                                    isFinalized && 'bg-emerald-500/10 border-emerald-500/60',
                                )}
                                onClick={handleOpenFinalize}
                                disabled={entries.length === 0 || finalizeForm.processing}
                            >
                                <Trophy className="size-4 text-emerald-500" />
                                <span>{isFinalized ? 'Review Rankings' : 'Finalize Rankings'}</span>
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Rubric & Official Specifications Card */}
                <Card className="border-border/80 shadow-xs overflow-hidden">
                    <CardHeader className="p-5 sm:p-6 border-b border-border/60 bg-muted/20">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="space-y-1">
                                <CardTitle className="flex items-center gap-2 text-base sm:text-lg font-bold">
                                    <Scale className="size-5 text-primary" />
                                    <span>
                                        {isQuizBowl
                                            ? 'Official Rules & Round Scoring'
                                            : 'Official Judging Rubric & Specifications'}
                                    </span>
                                </CardTitle>
                                <CardDescription className="text-xs sm:text-sm">
                                    {spec.rules_guidelines
                                        ? 'Custom competition rules, guidelines, and judging rubrics configured by the organizer.'
                                        : 'Transcribed directly from the approved CSPC Intramurals Proposal (SIKLAB).'}
                                </CardDescription>
                            </div>
                            {!isQuizBowl && (
                                <Badge
                                    variant="outline"
                                    className="w-fit self-start sm:self-auto font-mono text-xs font-bold border-primary/30 text-primary bg-primary/5 px-3 py-1"
                                >
                                    Total Weight: {spec.max_score ?? 100}%
                                </Badge>
                            )}
                        </div>
                    </CardHeader>

                    <CardContent className="space-y-6 p-5 sm:p-6">
                        {/* Quiz Bowl rounds */}
                        {isQuizBowl && (
                            <div className="space-y-3">
                                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                                    Rounds &amp; Points
                                </span>
                                <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                                    {quizRounds.map((round) => (
                                        <div
                                            key={round.name}
                                            className="flex flex-col gap-2 rounded-xl border border-border/80 bg-card p-4 shadow-2xs"
                                        >
                                            <span className="text-sm font-semibold text-foreground">
                                                {round.name}
                                            </span>
                                            <span className="text-2xl font-black tracking-tight text-primary">
                                                {round.points} pt{round.points === 1 ? '' : 's'}
                                            </span>
                                            <span className="text-[11px] text-muted-foreground">
                                                {round.questions} questions · {round.time_seconds} seconds each
                                            </span>
                                        </div>
                                    ))}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Highest possible round score:{' '}
                                    {quizRounds.reduce((sum, r) => sum + r.points * r.questions, 0)} pts. Tie-breaking
                                    questions are given when teams are tied.
                                </p>
                            </div>
                        )}

                        {/* Criteria Grid */}
                        {!isQuizBowl && (
                        <div className="space-y-3">
                            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                                Scoring Criteria Breakdown
                            </span>
                            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                                {spec.criteria.map((crit) => (
                                    <div
                                        key={crit.name}
                                        className="group relative flex flex-col justify-between rounded-xl border border-border/80 bg-card p-4 sm:p-5 shadow-2xs transition-all hover:border-primary/40 hover:shadow-xs"
                                    >
                                        <div className="space-y-2">
                                            <span className="text-xs sm:text-sm font-semibold leading-snug text-foreground block min-h-[2.5rem]">
                                                {crit.name}
                                            </span>
                                        </div>

                                        {/* Spacious Points & Progress Section */}
                                        <div className="mt-4 space-y-2 pt-1">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                    Weight
                                                </span>
                                                <span className="text-base font-black text-primary tracking-tight">
                                                    {crit.weight}%
                                                </span>
                                            </div>

                                            {/* Progress bar with comfortable spacing */}
                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/80">
                                                <div
                                                    className="h-full rounded-full bg-primary transition-all duration-300"
                                                    style={{ width: `${Math.min(100, crit.weight * 2)}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                        )}

                        {/* Official Guidelines Specifications Grid */}
                        <div className="rounded-2xl border border-border/70 bg-muted/30 p-4 sm:p-6 space-y-4">
                            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                                <FileCheck2 className="size-4 text-primary" />
                                Official Competition Specifications
                            </span>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                                {/* Duration / Time */}
                                {(spec.duration || spec.delivery_time || spec.prep_time) && (
                                    <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/90 p-4 shadow-2xs">
                                        <Clock className="size-4.5 shrink-0 text-amber-500 mt-0.5" />
                                        <div className="space-y-1 min-w-0">
                                            <span className="font-bold text-foreground block text-xs">
                                                Performance / Time
                                            </span>
                                            <span className="text-muted-foreground leading-relaxed block">
                                                {spec.duration || spec.delivery_time}
                                                {spec.prep_time ? ` (${spec.prep_time} prep)` : ''}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Participants Quota */}
                                {spec.participants && (
                                    <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/90 p-4 shadow-2xs">
                                        <Users className="size-4.5 shrink-0 text-blue-500 mt-0.5" />
                                        <div className="space-y-1 min-w-0">
                                            <span className="font-bold text-foreground block text-xs">
                                                Allowed Participants
                                            </span>
                                            <span className="text-muted-foreground leading-relaxed block">
                                                {spec.participants.min_student
                                                    ? `${spec.participants.min_student}–${spec.participants.student} students`
                                                    : `${spec.participants.student} student(s)`}
                                                {spec.participants.student_coach > 0 &&
                                                    `, ${spec.participants.student_coach} student coach`}
                                                {spec.participants.faculty_coach > 0 &&
                                                    `, ${spec.participants.faculty_coach} faculty coach`}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Materials & Supplies */}
                                {spec.materials && (
                                    <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/90 p-4 shadow-2xs">
                                        <Palette className="size-4.5 shrink-0 text-rose-500 mt-0.5" />
                                        <div className="space-y-1 min-w-0">
                                            <span className="font-bold text-foreground block text-xs">
                                                Materials / Equipment
                                            </span>
                                            <span className="text-muted-foreground leading-relaxed block">
                                                {spec.materials}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Repertoire or Subject */}
                                {(spec.subject || spec.repertoire || spec.theme || spec.style) && (
                                    <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/90 p-4 shadow-2xs">
                                        <BookOpen className="size-4.5 shrink-0 text-cyan-500 mt-0.5" />
                                        <div className="space-y-1 min-w-0">
                                            <span className="font-bold text-foreground block text-xs">
                                                Subject / Theme / Style
                                            </span>
                                            <span className="text-muted-foreground leading-relaxed block">
                                                {[
                                                    spec.subject,
                                                    spec.theme ? `Theme: ${spec.theme}` : null,
                                                    spec.repertoire,
                                                    spec.style,
                                                ]
                                                    .filter(Boolean)
                                                    .join(' · ')}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Instruments & Accompaniment */}
                                {(spec.instruments || spec.accompaniment) && (
                                    <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/90 p-4 shadow-2xs">
                                        <Music className="size-4.5 shrink-0 text-violet-500 mt-0.5" />
                                        <div className="space-y-1 min-w-0">
                                            <span className="font-bold text-foreground block text-xs">
                                                Instruments / Accompaniment
                                            </span>
                                            <span className="text-muted-foreground leading-relaxed block">
                                                {[spec.instruments, spec.accompaniment]
                                                    .filter(Boolean)
                                                    .join(' · ')}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Prohibited Equipment */}
                                {spec.prohibited && (
                                    <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-red-700 dark:text-red-400 shadow-2xs">
                                        <AlertTriangle className="size-4.5 shrink-0 mt-0.5" />
                                        <div className="space-y-1 min-w-0">
                                            <span className="font-bold block text-xs">
                                                Prohibitions &amp; Restrictions
                                            </span>
                                            <span className="opacity-95 leading-relaxed block">
                                                {spec.prohibited}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Word Limit & Formatting */}
                                {(spec.word_limit || spec.format) && (
                                    <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/90 p-4 shadow-2xs">
                                        <FileText className="size-4.5 shrink-0 text-blue-500 mt-0.5" />
                                        <div className="space-y-1 min-w-0">
                                            <span className="font-bold text-foreground block text-xs">
                                                Word Limit &amp; Layout
                                            </span>
                                            <span className="text-muted-foreground leading-relaxed block">
                                                {[spec.word_limit, spec.format].filter(Boolean).join(' · ')}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Quiz Bowl topics */}
                                {spec.topics && (
                                    <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/90 p-4 shadow-2xs">
                                        <HelpCircle className="size-4.5 shrink-0 text-cyan-500 mt-0.5" />
                                        <div className="space-y-1 min-w-0">
                                            <span className="font-bold text-foreground block text-xs">
                                                Question Categories
                                            </span>
                                            <span className="text-muted-foreground leading-relaxed block">
                                                {spec.topics}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Custom Rules & Guidelines */}
                                {spec.rules_guidelines && (
                                    <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/90 p-4 shadow-2xs sm:col-span-2 lg:col-span-3">
                                        <FileText className="size-4.5 shrink-0 text-primary mt-0.5" />
                                        <div className="space-y-1 min-w-0">
                                            <span className="font-bold text-foreground block text-xs">
                                                Rules &amp; Guidelines
                                            </span>
                                            <span className="text-muted-foreground leading-relaxed whitespace-pre-wrap block">
                                                {spec.rules_guidelines}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Points Tier */}
                                {showPlacementPoints && (
                                    <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-amber-700 dark:text-amber-400 shadow-2xs sm:col-span-2 lg:col-span-3">
                                        <Trophy className="size-4.5 shrink-0 mt-0.5" />
                                        <div className="space-y-1 min-w-0">
                                            <span className="font-bold block text-xs">
                                                Placement points
                                            </span>
                                            <span className="opacity-95 leading-relaxed block">
                                                {pointsSummary}
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Deduction rule banner */}
                            {spec.deductions?.rule && (
                                <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300">
                                    <AlertCircle className="size-4.5 shrink-0 mt-0.5 text-amber-500" />
                                    <div className="space-y-0.5 leading-relaxed">
                                        <strong className="font-bold">Official Deduction Rule:</strong>{' '}
                                        <span>{spec.deductions.rule}</span>
                                    </div>
                                </div>
                            )}

                            {/* Organizer Confirmation Alert */}
                            {spec.confirmation_required && (
                                <div className="flex items-start gap-3 rounded-xl border border-yellow-500/40 bg-yellow-500/10 p-4 text-xs text-yellow-800 dark:text-yellow-300">
                                    <AlertTriangle className="size-4.5 shrink-0 mt-0.5 text-yellow-500" />
                                    <div className="space-y-0.5 leading-relaxed">
                                        <strong className="font-bold">Proposal Clarification Note:</strong>{' '}
                                        <span>{spec.confirmation_required}</span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </CardContent>
                                </Card>

                {/* Participating Department Entries Section */}
                <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <div className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                <UserCheck className="size-4" />
                            </div>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="text-lg font-bold tracking-tight text-foreground">
                                        Department Entries ({entries.length})
                                    </h2>
                                    {entries.length > 0 && (
                                        <div className="flex items-center gap-1.5">
                                            {confirmedEntriesCount > 0 && (
                                                <Badge
                                                    variant="secondary"
                                                    className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-semibold"
                                                >
                                                    {confirmedEntriesCount} Confirmed
                                                </Badge>
                                            )}
                                            {tbdEntriesCount > 0 && (
                                                <Badge
                                                    variant="outline"
                                                    className="border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10 text-[11px] font-semibold"
                                                >
                                                    {tbdEntriesCount} TBD
                                                </Badge>
                                            )}
                                        </div>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {isQuizBowl
                                        ? 'Official department teams, registered contestants, and round scores.'
                                        : 'Official department contestants, registered performers, and judge scorecards.'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                            {entries.length > 0 && (
                                <div className="relative w-48 sm:w-60">
                                    <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        placeholder="Filter contestants..."
                                        value={searchEntryQuery}
                                        onChange={(e) => setSearchEntryQuery(e.target.value)}
                                        className="h-8 pl-8 text-xs rounded-xl"
                                    />
                                </div>
                            )}

                            {availableDepartments.length > 0 && (
                                <Button
                                    size="sm"
                                    onClick={handleOpenAddEntry}
                                    className="h-8 gap-1.5 text-xs font-semibold rounded-xl shrink-0"
                                >
                                    <Plus className="size-3.5" />
                                    <span>Add Entry</span>
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* Empty State */}
                    {entries.length === 0 ? (
                        <Card className="border-dashed border-border/80 bg-card/60 p-10 text-center">
                            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 via-purple-500/10 to-primary/5 text-primary ring-1 ring-primary/20 shadow-xs">
                                <CategoryIcon className="size-7" />
                            </div>

                            <h3 className="mt-4 text-base font-bold text-foreground">
                                No Department Entries Registered Yet
                            </h3>
                            <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                                Register contestants and performer ensembles representing CSPC departments to begin scoring and recording judging criteria.
                            </p>

                            <div className="mt-5 flex justify-center">
                                <Button
                                    size="sm"
                                    onClick={handleOpenAddEntry}
                                    className="gap-2 rounded-xl px-5 font-semibold shadow-xs"
                                >
                                    <Plus className="size-4" />
                                    <span>Register First Contestant</span>
                                </Button>
                            </div>
                        </Card>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {filteredEntries.map((entry) => {
                                const deptHex =
                                    DEPARTMENT_HEX_COLORS[entry.department as DepartmentCode] ?? '#3b82f6';
                                const isTbd =
                                    !entry.contestant_name ||
                                    entry.contestant_name.trim().toUpperCase() === 'TBD';
                                const avgJudgeScore =
                                    entry.scores && entry.scores.length > 0
                                        ? (
                                              entry.scores.reduce(
                                                  (acc, s) => acc + s.total_score,
                                                  0,
                                              ) / entry.scores.length
                                          ).toFixed(2)
                                        : null;

                                const isPodium = isFinalized && entry.rank && entry.rank <= 3;

                                return (
                                    <Card
                                        key={entry.id}
                                        className={cn(
                                            'relative overflow-hidden border-border/80 shadow-xs transition-all hover:border-primary/40 hover:shadow-md flex flex-col justify-between',
                                            isPodium && entry.rank === 1 && 'border-amber-500/40 bg-gradient-to-b from-amber-500/5 to-transparent',
                                            isPodium && entry.rank === 2 && 'border-slate-400/40 bg-gradient-to-b from-slate-400/5 to-transparent',
                                            isPodium && entry.rank === 3 && 'border-amber-700/40 bg-gradient-to-b from-amber-700/5 to-transparent',
                                            isTbd && 'border-dashed border-amber-500/40 bg-card/60',
                                        )}
                                    >
                                        <CardHeader className="p-5 sm:p-6 pb-3 space-y-3">
                                            {/* Department + Entry Number + Rank Badge */}
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border bg-background shadow-2xs"
                                                        style={{ borderColor: `${deptHex}60` }}
                                                    >
                                                        <span
                                                            className="size-2 rounded-full shrink-0"
                                                            style={{ backgroundColor: deptHex }}
                                                        />
                                                        <span>{entry.competition_team_name || entry.department_label || entry.department}</span>
                                                    </span>

                                                    {entry.competition_team_id && (
                                                        <Badge variant="outline" className="text-[10px] uppercase font-bold tracking-wider text-blue-600 dark:text-blue-400 border-blue-500/30 bg-blue-500/10 px-2 py-0.5">
                                                            Declared
                                                        </Badge>
                                                    )}

                                                    {isTbd ? (
                                                        <Badge variant="outline" className="text-[10px] uppercase font-bold tracking-wider text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/10 px-2 py-0.5">
                                                            Roster TBD
                                                        </Badge>
                                                    ) : entry.materials_submitted ? (
                                                        <Badge variant="secondary" className="text-[11px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 px-2 py-0.5">
                                                            <Check className="size-3 mr-0.5" />
                                                            Submitted
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="outline" className="text-[11px] text-amber-500 border-amber-500/30 px-2 py-0.5">
                                                            Requirements Pending
                                                        </Badge>
                                                    )}

                                                    {entry.entry_number && (
                                                        <Badge variant="outline" className="text-[11px] text-muted-foreground px-2 py-0.5">
                                                            <Hash className="size-3 mr-0.5" />
                                                            Order #{entry.entry_number}
                                                        </Badge>
                                                    )}
                                                </div>

                                                {/* Podium Badges */}
                                                {isPodium && (
                                                    <Badge
                                                        className={cn(
                                                            'text-[10px] font-black uppercase tracking-wider px-2.5 py-1 shadow-xs',
                                                            entry.rank === 1 &&
                                                                'bg-amber-500 text-white',
                                                            entry.rank === 2 &&
                                                                'bg-slate-400 text-white',
                                                            entry.rank === 3 &&
                                                                'bg-amber-700 text-white',
                                                        )}
                                                    >
                                                        {entry.rank === 1 && '🥇 1st Place'}
                                                        {entry.rank === 2 && '🥈 2nd Place'}
                                                        {entry.rank === 3 && '🥉 3rd Place'}
                                                    </Badge>
                                                )}
                                            </div>

                                            {/* Contestant Name / TBD Slot */}
                                            {isTbd ? (
                                                <div className="flex items-center justify-between rounded-xl border border-dashed border-amber-500/30 bg-amber-500/5 p-3">
                                                    <div className="flex items-center gap-3">
                                                        <span className="flex size-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold text-xs ring-1 ring-amber-500/30">
                                                            ?
                                                        </span>
                                                        <div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-base font-bold text-foreground">
                                                                    TBD
                                                                </span>
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="text-[10px] uppercase font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/15"
                                                                >
                                                                    Pending Contestant
                                                                </Badge>
                                                            </div>
                                                            <p className="text-[11px] text-muted-foreground">
                                                                Declared team slot · Click Assign to confirm the contestant
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-8 gap-1.5 text-xs font-semibold rounded-xl text-primary border-primary/30 hover:bg-primary/10 shrink-0"
                                                        onClick={() => handleOpenEditEntry(entry)}
                                                    >
                                                        <UserCheck className="size-3.5" />
                                                        <span>Assign</span>
                                                    </Button>
                                                </div>
                                            ) : (
                                                <div className="space-y-1">
                                                    <CardTitle className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
                                                        {entry.contestant_name}
                                                    </CardTitle>
                                                    {entry.notes && (
                                                        <p className="line-clamp-2 text-xs text-muted-foreground italic leading-relaxed">
                                                            &ldquo;{entry.notes}&rdquo;
                                                        </p>
                                                    )}
                                                </div>
                                            )}

                                            {/* Tagged Student Performers */}
                                            {entry.students && entry.students.length > 0 && (
                                                <div className="flex flex-wrap gap-1.5 pt-1">
                                                    {entry.students.map((student) => (
                                                        <span
                                                            key={student.id}
                                                            className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-xs font-medium text-foreground"
                                                        >
                                                            <UserCheck className="size-3.5 text-muted-foreground" />
                                                            <span>{student.name}</span>
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </CardHeader>

                                        <CardContent className="p-5 sm:p-6 pt-0 space-y-4 text-xs">
                                            <ParticipationSelector entry={entry} eventId={currentEvent.id} categoryId={culturalEvent.id!} />
                                            {isFinalized && (
                                                <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 p-3 text-sm">
                                                    <span>{entry.result_label}</span>
                                                    <span className="font-semibold">{entry.points ?? 0} points</span>
                                                </div>
                                            )}
                                            {isQuizBowl ? (
                                                <div className="space-y-3">
                                                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-border/70 bg-muted/30 p-3 text-center sm:grid-cols-4">
                                                        {quizRounds.map((round) => (
                                                            <div key={round.name}>
                                                                <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                                                    {round.name}
                                                                </span>
                                                                <p className="text-base font-black text-foreground">
                                                                    {entry.quiz_scores
                                                                        ? entry.quiz_scores.points?.[round.name] ?? 0
                                                                        : '—'}
                                                                </p>
                                                                <span className="text-[10px] text-muted-foreground">
                                                                    {entry.quiz_scores
                                                                        ? `${entry.quiz_scores.rounds?.[round.name] ?? 0}/${round.questions} correct`
                                                                        : `${round.questions} questions`}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                    <div className="grid grid-cols-3 gap-3 rounded-xl border border-border/70 bg-muted/20 p-3.5 text-center shadow-2xs">
                                                        <div className="border-r border-border/60 pr-2">
                                                            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                                                Tie-break
                                                            </span>
                                                            <p className="text-sm font-bold text-foreground sm:text-base">
                                                                {entry.quiz_scores
                                                                    ? entry.quiz_scores.tiebreak_points
                                                                    : '—'}
                                                            </p>
                                                        </div>
                                                        <div className="border-r border-border/60 px-2">
                                                            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                                                Deductions
                                                            </span>
                                                            <p className="text-sm font-bold text-destructive sm:text-base">
                                                                {Number(entry.deductions) > 0
                                                                    ? `-${entry.deductions}`
                                                                    : '0.00'}
                                                            </p>
                                                        </div>
                                                        <div className="pl-2">
                                                            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                                                Total Score
                                                            </span>
                                                            <p className="text-base font-black text-primary sm:text-lg">
                                                                {entry.final_score !== null &&
                                                                entry.final_score !== undefined
                                                                    ? Number(entry.final_score).toFixed(2)
                                                                    : '—'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : (
                                            <>
                                            {/* Judge Scorecards list */}
                                            <div className="space-y-2 rounded-xl border border-border/70 bg-muted/30 p-3.5">
                                                <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                                                    <span className="flex items-center gap-1.5">
                                                        <Award className="size-3.5 text-primary" />
                                                        Judge Scorecards ({entry.scores?.length ?? 0})
                                                    </span>
                                                    <span className="text-[11px] text-muted-foreground/80">
                                                        Click card to inspect
                                                    </span>
                                                </div>

                                                {entry.scores && entry.scores.length > 0 ? (
                                                    <div className="flex flex-wrap gap-2 pt-1">
                                                        {entry.scores.map((score) => (
                                                            <button
                                                                key={score.id}
                                                                type="button"
                                                                onClick={() =>
                                                                    setViewJudgeScore({
                                                                        entry,
                                                                        score,
                                                                    })
                                                                }
                                                                className="group/score inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 py-1.5 text-xs font-medium transition-all hover:border-primary/50 hover:bg-primary/5 cursor-pointer shadow-2xs"
                                                            >
                                                                <span className="text-muted-foreground group-hover/score:text-foreground">
                                                                    {score.judge_name}:
                                                                </span>
                                                                <span className="font-bold text-primary">
                                                                    {score.total_score} pts
                                                                </span>
                                                                <Eye className="size-3 opacity-0 group-hover/score:opacity-100 text-muted-foreground ml-0.5" />
                                                            </button>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <p className="text-xs text-muted-foreground italic py-1">
                                                        No judges have submitted scorecards for this entry yet.
                                                    </p>
                                                )}
                                            </div>

                                            {/* Summary stats breakdown */}
                                            <div className="grid grid-cols-3 gap-3 rounded-xl border border-border/70 bg-muted/20 p-3.5 text-center shadow-2xs">
                                                <div className="border-r border-border/60 pr-2">
                                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                                                        Judge Avg
                                                    </span>
                                                    <p className="text-sm sm:text-base font-bold text-foreground">
                                                        {avgJudgeScore ?? '—'}
                                                    </p>
                                                </div>

                                                <div className="border-r border-border/60 px-2">
                                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                                                        Deductions
                                                    </span>
                                                    <p className="text-sm sm:text-base font-bold text-destructive">
                                                        {Number(entry.deductions) > 0
                                                            ? `-${entry.deductions}`
                                                            : '0.00'}
                                                    </p>
                                                </div>

                                                <div className="pl-2">
                                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                                                        Final Score
                                                    </span>
                                                    <p className="text-base sm:text-lg font-black text-primary">
                                                        {entry.final_score !== null &&
                                                        entry.final_score !== undefined
                                                            ? Number(entry.final_score).toFixed(2)
                                                            : '—'}
                                                    </p>
                                                </div>
                                            </div>

                                            </>
                                            )}

                                            {/* Action Buttons */}
                                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3.5">
                                                {isTbd ? (
                                                    <span />
                                                ) : (
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-9 gap-1.5 text-xs rounded-xl text-muted-foreground hover:text-foreground"
                                                        onClick={() => handleOpenEditEntry(entry)}
                                                    >
                                                        <Pencil className="size-3.5" />
                                                        <span>Edit Contestant</span>
                                                    </Button>
                                                )}

                                                <Button
                                                    size="sm"
                                                    className="h-9 gap-1.5 text-xs font-semibold rounded-xl px-3.5 shadow-xs"
                                                    onClick={() =>
                                                        isQuizBowl
                                                            ? handleOpenQuizModal(entry)
                                                            : handleOpenScoreModal(entry)
                                                    }
                                                    disabled={!isQuizBowl && spec.criteria.length === 0}
                                                >
                                                    <Award className="size-3.5 text-primary-foreground" />
                                                    <span>
                                                        {isQuizBowl
                                                            ? entry.quiz_scores
                                                                ? 'Edit Quiz Score'
                                                                : 'Record Quiz Score'
                                                            : 'Record Judge Score'}
                                                    </span>
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* Modal 1: Register / Edit Department Contestant Entry */}
            <Dialog open={isEntryModalOpen} onOpenChange={setIsEntryModalOpen}>
                <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-base font-bold">
                            <UserCheck className="size-4 text-primary" />
                            <span>
                                {entryForm.data.id
                                    ? isEditingTbd
                                        ? `Assign contestant to ${editingTeamName}`
                                        : `Edit entry for ${editingTeamName}`
                                    : 'Register Department Entry'}
                            </span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            {editingEntry
                                ? isEditingTbd
                                    ? 'Assign official student performers or a contestant name to replace this TBD slot.'
                                    : 'Update the contestant, roster, and entry details for this team.'
                                : 'Select the competing CSPC department and performer name.'}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmitEntry} className="space-y-3.5 pt-2 text-xs">
                        {/* Team header (existing slot) or department selector (new entry) */}
                        {editingEntry ? (
                            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-muted/30 p-3">
                                <span
                                    className="size-2.5 shrink-0 rounded-full"
                                    style={{
                                        backgroundColor:
                                            DEPARTMENT_HEX_COLORS[editingEntry.department as DepartmentCode] ??
                                            '#3b82f6',
                                    }}
                                />
                                <span className="text-sm font-bold text-foreground">
                                    {editingTeamName}
                                </span>
                                {editingEntry.competition_team_code && (
                                    <Badge variant="outline" className="text-[10px] font-mono">
                                        {editingEntry.competition_team_code}
                                    </Badge>
                                )}
                                {editingEntry.competition_team_id && (
                                    <Badge
                                        variant="outline"
                                        className="border-blue-500/30 bg-blue-500/10 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400"
                                    >
                                        Declared
                                    </Badge>
                                )}
                            </div>
                        ) : (
                        <div className="space-y-1.5">
                            <Label htmlFor="entry_department" className="font-semibold">
                                Competing Department / College
                            </Label>
                            <select
                                id="entry_department"
                                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                value={entryForm.data.department}
                                onChange={(e) => {
                                    const department = e.target.value;
                                    entryForm.setData({
                                        ...entryForm.data,
                                        department,
                                        student_ids: entryForm.data.student_ids.filter((id) =>
                                            registeredStudents.some(
                                                (student) =>
                                                    student.id === id &&
                                                    student.department === department,
                                            ),
                                        ),
                                    });
                                }}
                            >
                                {(availableDepartments.length > 0 ? availableDepartments : departments).map((dept) => (
                                    <option key={dept.code} value={dept.code}>
                                        {dept.label} ({dept.code})
                                    </option>
                                ))}
                            </select>
                            {entryForm.errors.department && (
                                <p className="text-xs text-destructive">
                                    {entryForm.errors.department}
                                </p>
                            )}
                        </div>
                        )}

                        {/* Contestant Name / Ensemble */}
                        <div className="space-y-1.5">
                            <Label htmlFor="contestant_name" className="font-semibold">
                                Contestant Name / Ensemble Title
                            </Label>
                            <Input
                                id="contestant_name"
                                placeholder={
                                    isEditingTbd
                                        ? 'e.g. Juan Dela Cruz (replaces TBD)'
                                        : 'e.g. Juan Dela Cruz (or CCS Dance Ensemble)'
                                }
                                className="h-9 text-xs rounded-xl"
                                value={entryForm.data.contestant_name}
                                maxLength={255}
                                onChange={(e) =>
                                    entryForm.setData('contestant_name', e.target.value)
                                }
                            />
                            {entryForm.errors.contestant_name && (
                                <p className="text-xs text-destructive">
                                    {entryForm.errors.contestant_name}
                                </p>
                            )}
                        </div>

                        {/* Student Roster Selection */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label className="font-semibold">
                                    Registered Students from {entryForm.data.department}
                                </Label>
                                {entryForm.data.student_ids.length > 0 && (
                                    <Badge variant="secondary" className="text-[10px]">
                                        {entryForm.data.student_ids.length} selected
                                    </Badge>
                                )}
                            </div>

                            {eligibleStudents.length > 5 && (
                                <div className="relative">
                                    <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        placeholder="Search department students..."
                                        value={studentSearchQuery}
                                        onChange={(e) => setStudentSearchQuery(e.target.value)}
                                        className="h-7 pl-8 text-[11px] rounded-lg"
                                    />
                                </div>
                            )}

                            <div className="max-h-36 space-y-1 overflow-y-auto rounded-xl border border-input p-2.5 bg-muted/20">
                                {eligibleStudents.length === 0 ? (
                                    <p className="text-[11px] text-muted-foreground italic py-1">
                                        No registered students found for {entryForm.data.department}. The entry can still be registered by contestant name.
                                    </p>
                                ) : (
                                    eligibleStudents.map((student) => {
                                        const selected = entryForm.data.student_ids.includes(student.id);

                                        return (
                                            <label
                                                key={student.id}
                                                className={cn(
                                                    'flex items-center gap-2 p-1.5 rounded-lg transition-colors cursor-pointer text-xs',
                                                    selected
                                                        ? 'bg-primary/10 text-foreground font-medium'
                                                        : 'hover:bg-muted text-muted-foreground',
                                                )}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={selected}
                                                    onChange={() => {
                                                        entryForm.setData(
                                                            'student_ids',
                                                            selected
                                                                ? entryForm.data.student_ids.filter(
                                                                      (id) => id !== student.id,
                                                                  )
                                                                : [...entryForm.data.student_ids, student.id],
                                                        );
                                                    }}
                                                    className="size-3.5 rounded border-input accent-primary"
                                                />
                                                <span className="truncate">
                                                    {student.name}
                                                    {student.student_number ? (
                                                        <span className="text-[10px] text-muted-foreground font-mono ml-1">
                                                            ({student.student_number})
                                                        </span>
                                                    ) : null}
                                                </span>
                                            </label>
                                        );
                                    })
                                )}
                            </div>
                            {entryForm.errors.student_ids && (
                                <p className="text-xs text-destructive">
                                    {entryForm.errors.student_ids}
                                </p>
                            )}
                        </div>

                        {/* Order Number & Entry Deductions */}
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="entry_number" className="font-semibold">
                                    Performance / Order #
                                </Label>
                                <Input
                                    id="entry_number"
                                    type="number"
                                    min="1"
                                    className="h-8 text-xs rounded-xl"
                                    value={entryForm.data.entry_number}
                                    placeholder="e.g. 1"
                                    onChange={(e) =>
                                        entryForm.setData('entry_number', e.target.value)
                                    }
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="deductions" className="font-semibold">
                                    Entry Deductions (pts)
                                </Label>
                                <Input
                                    id="deductions"
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    className="h-8 text-xs rounded-xl"
                                    value={entryForm.data.deductions}
                                    onChange={(e) =>
                                        entryForm.setData('deductions', e.target.value)
                                    }
                                />
                            </div>
                        </div>

                        {/* Materials Submitted Checkbox */}
                        <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/20 p-2.5">
                            <input
                                id="materials_submitted"
                                type="checkbox"
                                checked={entryForm.data.materials_submitted}
                                onChange={(e) =>
                                    entryForm.setData('materials_submitted', e.target.checked)
                                }
                                className="size-4 rounded border-input accent-primary cursor-pointer"
                            />
                            <Label
                                htmlFor="materials_submitted"
                                className="text-xs font-medium cursor-pointer"
                            >
                                Official materials, copies, or requirements verified and submitted
                            </Label>
                        </div>

                        {/* Notes */}
                        <div className="space-y-1.5">
                            <Label htmlFor="notes" className="font-semibold">
                                Submission Notes / Piece Selected
                            </Label>
                            <Textarea
                                id="notes"
                                rows={2}
                                className="text-xs rounded-xl"
                                placeholder="Any submission notes, piece titles, or instrument selection..."
                                value={entryForm.data.notes}
                                maxLength={1000}
                                onChange={(e) => entryForm.setData('notes', e.target.value)}
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsEntryModalOpen(false)}
                                className="rounded-xl text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={entryForm.processing}
                                className="rounded-xl text-xs font-semibold px-4"
                            >
                                {isEditingTbd
                                    ? 'Confirm Contestant'
                                    : entryForm.data.id
                                      ? 'Save Entry'
                                      : 'Register Entry'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal 2: Record Judge Scorecard */}
            <Dialog open={isScoreModalOpen} onOpenChange={setIsScoreModalOpen}>
                <DialogContent className="w-[95vw] sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-base font-bold">
                            <Award className="size-5 text-primary" />
                            <span>
                                Judge Scorecard: {selectedEntry?.department} ·{' '}
                                {selectedEntry?.contestant_name}
                            </span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Score according to the official CSPC Intramurals rubric criteria and guidelines.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmitScore} className="space-y-4 pt-2 text-xs">
                        {/* Judge Name with Presets */}
                        <div className="space-y-1.5">
                            <Label htmlFor="judge_name" className="font-semibold">
                                Judge Name / Identifier
                            </Label>
                            <div className="flex gap-2">
                                <Input
                                    id="judge_name"
                                    className="h-8 text-xs rounded-xl flex-1"
                                    value={scoreForm.data.judge_name}
                                    maxLength={255}
                                    onChange={(e) =>
                                        scoreForm.setData('judge_name', e.target.value)
                                    }
                                    required
                                />
                                <div className="flex gap-1 shrink-0">
                                    {['Judge 1', 'Judge 2', 'Judge 3'].map((preset) => (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => scoreForm.setData('judge_name', preset)}
                                            className="px-2 py-1 rounded-lg border border-border text-[10px] font-medium hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                                        >
                                            {preset}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Rubric Criteria Sliders & Inputs */}
                        <div className="space-y-3.5 rounded-xl border border-border/80 bg-muted/20 p-3.5">
                            <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase flex items-center gap-1.5">
                                <Sliders className="size-3.5 text-primary" />
                                Official Criteria Scoring
                            </span>

                            {spec.criteria.map((crit) => {
                                const currentVal =
                                    scoreForm.data.criteria_scores[crit.name] ?? 0;

                                return (
                                    <div key={crit.name} className="space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-xs font-semibold text-foreground">
                                                {crit.name}
                                            </Label>
                                            <span className="text-xs font-bold text-primary">
                                                {currentVal} / {crit.weight} pts
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <input
                                                type="range"
                                                min="0"
                                                max={crit.weight}
                                                step="0.5"
                                                value={currentVal}
                                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                                    const val = Number(e.target.value) || 0;
                                                    scoreForm.setData('criteria_scores', {
                                                        ...scoreForm.data.criteria_scores,
                                                        [crit.name]: val,
                                                    });
                                                }}
                                                className="h-2 flex-1 cursor-pointer rounded-lg bg-muted accent-primary"
                                            />
                                            <Input
                                                type="number"
                                                min="0"
                                                max={crit.weight}
                                                step="0.5"
                                                className="h-7 w-16 text-center text-xs rounded-lg font-bold"
                                                value={currentVal}
                                                onChange={(e) => {
                                                    const val = Math.min(
                                                        crit.weight,
                                                        Math.max(0, Number(e.target.value) || 0),
                                                    );
                                                    scoreForm.setData('criteria_scores', {
                                                        ...scoreForm.data.criteria_scores,
                                                        [crit.name]: val,
                                                    });
                                                }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Specification Deductions Inputs (if applicable) */}
                        {(spec.deductions?.min_seconds != null ||
                            spec.deductions?.min_words != null ||
                            spec.deductions?.stunt_level_violation_penalty != null) && (
                            <div className="space-y-2.5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
                                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase flex items-center gap-1.5">
                                    <AlertCircle className="size-3.5" />
                                    Rule Specification Violations & Calculations
                                </span>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {spec.deductions?.min_seconds != null && (
                                        <div className="space-y-1">
                                            <Label htmlFor="score_duration_seconds" className="text-[11px]">
                                                Performance Duration (seconds)
                                            </Label>
                                            <Input
                                                id="score_duration_seconds"
                                                type="number"
                                                min="0"
                                                placeholder={`e.g. ${spec.deductions.min_seconds}`}
                                                className="h-7 text-xs rounded-lg"
                                                value={scoreForm.data.duration_seconds}
                                                onChange={(e) =>
                                                    scoreForm.setData('duration_seconds', e.target.value)
                                                }
                                            />
                                        </div>
                                    )}

                                    {spec.deductions?.min_words != null && (
                                        <div className="space-y-1">
                                            <Label htmlFor="score_word_count" className="text-[11px]">
                                                Submitted Word Count
                                            </Label>
                                            <Input
                                                id="score_word_count"
                                                type="number"
                                                min="0"
                                                placeholder="e.g. 750"
                                                className="h-7 text-xs rounded-lg"
                                                value={scoreForm.data.word_count}
                                                onChange={(e) =>
                                                    scoreForm.setData('word_count', e.target.value)
                                                }
                                            />
                                        </div>
                                    )}

                                    {spec.deductions?.stunt_level_violation_penalty != null && (
                                        <div className="space-y-1">
                                            <Label htmlFor="score_stunt_violations" className="text-[11px]">
                                                Stunt-Level Violations
                                            </Label>
                                            <Input
                                                id="score_stunt_violations"
                                                type="number"
                                                min="0"
                                                placeholder="0"
                                                className="h-7 text-xs rounded-lg"
                                                value={scoreForm.data.stunt_violations}
                                                onChange={(e) =>
                                                    scoreForm.setData('stunt_violations', e.target.value)
                                                }
                                            />
                                        </div>
                                    )}
                                </div>

                                {computedAutomaticDeductions > 0 && (
                                    <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                        Automatic rule penalty computed: -{computedAutomaticDeductions.toFixed(2)} pts
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Deductions & Subtotal Preview */}
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="score_deductions" className="font-semibold">
                                    Judge Discretionary Deductions (pts)
                                </Label>
                                <Input
                                    id="score_deductions"
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    className="h-8 text-xs rounded-xl"
                                    value={scoreForm.data.deductions}
                                    onChange={(e) =>
                                        scoreForm.setData('deductions', e.target.value)
                                    }
                                    placeholder="0"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label className="font-semibold">Net Judge Total</Label>
                                <div className="flex h-8 items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3 text-xs font-black text-primary">
                                    <span>Calculated:</span>
                                    <span className="text-sm">
                                        {computeCurrentJudgeTotal().toFixed(2)} pts
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Judge Remarks */}
                        <div className="space-y-1.5">
                            <Label htmlFor="score_remarks" className="font-semibold">
                                Judge Remarks & Technical Observations
                            </Label>
                            <Textarea
                                id="score_remarks"
                                rows={2}
                                className="text-xs rounded-xl"
                                placeholder="Constructive comments, technique highlights, or feedback..."
                                value={scoreForm.data.remarks}
                                maxLength={1000}
                                onChange={(e) =>
                                    scoreForm.setData('remarks', e.target.value)
                                }
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsScoreModalOpen(false)}
                                className="rounded-xl text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={scoreForm.processing}
                                className="rounded-xl text-xs font-semibold"
                            >
                                Save Scorecard
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal: Record Quiz Bowl round scores */}
            <Dialog open={isQuizModalOpen} onOpenChange={setIsQuizModalOpen}>
                <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-base font-bold">
                            <Award className="size-5 text-primary" />
                            <span>
                                Quiz Score:{' '}
                                {selectedEntry?.competition_team_name ||
                                    selectedEntry?.department_label ||
                                    selectedEntry?.department}
                            </span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Enter how many questions the team answered correctly in each round. Points are computed
                            automatically.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmitQuiz} className="space-y-4 pt-2 text-xs">
                        <div className="space-y-2.5 rounded-xl border border-border/80 bg-muted/20 p-3.5">
                            {quizRounds.map((round) => {
                                const correct = Number(quizForm.data.rounds[round.name]) || 0;

                                return (
                                    <div key={round.name} className="flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <Label
                                                htmlFor={`quiz_round_${round.name}`}
                                                className="text-xs font-semibold text-foreground"
                                            >
                                                {round.name}
                                            </Label>
                                            <p className="text-[11px] text-muted-foreground">
                                                {round.points} pt each · {round.questions} questions
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Input
                                                id={`quiz_round_${round.name}`}
                                                type="number"
                                                min="0"
                                                max={round.questions}
                                                step="1"
                                                className="h-8 w-16 rounded-lg text-center text-xs font-bold"
                                                value={correct}
                                                onChange={(e) =>
                                                    quizForm.setData('rounds', {
                                                        ...quizForm.data.rounds,
                                                        [round.name]: Math.min(
                                                            round.questions,
                                                            Math.max(0, Math.floor(Number(e.target.value) || 0)),
                                                        ),
                                                    })
                                                }
                                            />
                                            <span className="w-14 text-right text-xs font-bold text-primary">
                                                {correct * round.points} pts
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                            {quizForm.errors.rounds && (
                                <p className="text-xs text-destructive">{quizForm.errors.rounds}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="quiz_tiebreak" className="font-semibold">
                                    Tie-break points
                                </Label>
                                <Input
                                    id="quiz_tiebreak"
                                    type="number"
                                    min="0"
                                    step="1"
                                    className="h-8 rounded-xl text-xs"
                                    value={quizForm.data.tiebreak_points}
                                    onChange={(e) => quizForm.setData('tiebreak_points', e.target.value)}
                                />
                                {quizForm.errors.tiebreak_points && (
                                    <p className="text-xs text-destructive">{quizForm.errors.tiebreak_points}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label className="font-semibold">Total</Label>
                                <div className="flex h-8 items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3 text-xs font-black text-primary">
                                    <span>Rounds + tie-break</span>
                                    <span className="text-sm">{quizTotal}</span>
                                </div>
                            </div>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsQuizModalOpen(false)}
                                className="rounded-xl text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={quizForm.processing}
                                className="rounded-xl text-xs font-semibold"
                            >
                                Save Quiz Score
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal 3: View Judge Scorecard Detail */}
            <Dialog
                open={Boolean(viewJudgeScore)}
                onOpenChange={(open) => !open && setViewJudgeScore(null)}
            >
                <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-base font-bold">
                            <Award className="size-4 text-primary" />
                            <span>
                                {viewJudgeScore?.score.judge_name} Scorecard
                            </span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            {viewJudgeScore?.entry.department} · {viewJudgeScore?.entry.contestant_name}
                        </DialogDescription>
                    </DialogHeader>

                    {viewJudgeScore && (
                        <div className="space-y-3.5 pt-2 text-xs">
                            <div className="space-y-2 rounded-xl border border-border/80 bg-muted/20 p-3">
                                <span className="text-[11px] font-bold uppercase text-muted-foreground block">
                                    Criterion Breakdown
                                </span>
                                {Object.entries(viewJudgeScore.score.criteria_scores).map(
                                    ([criterion, points]) => (
                                        <div
                                            key={criterion}
                                            className="flex items-center justify-between border-b border-border/40 py-1.5 last:border-0"
                                        >
                                            <span className="text-foreground">{criterion}</span>
                                            <span className="font-bold text-primary">
                                                {points} pts
                                            </span>
                                        </div>
                                    ),
                                )}
                            </div>

                            <div className="grid grid-cols-3 gap-2 rounded-xl border border-border/60 bg-card p-2.5 text-center">
                                <div>
                                    <span className="text-[10px] uppercase text-muted-foreground font-medium">Subtotal</span>
                                    <p className="font-bold text-foreground">
                                        {viewJudgeScore.score.subtotal.toFixed(2)}
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] uppercase text-muted-foreground font-medium">Deductions</span>
                                    <p className="font-bold text-destructive">
                                        -{viewJudgeScore.score.deductions.toFixed(2)}
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] uppercase text-muted-foreground font-medium">Net Score</span>
                                    <p className="font-black text-primary text-sm">
                                        {viewJudgeScore.score.total_score.toFixed(2)}
                                    </p>
                                </div>
                            </div>

                            {viewJudgeScore.score.remarks && (
                                <div className="space-y-1 rounded-xl border border-border/60 bg-muted/30 p-2.5">
                                    <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                                        <MessageSquare className="size-3" /> Remarks
                                    </span>
                                    <p className="text-xs italic text-foreground">
                                        &ldquo;{viewJudgeScore.score.remarks}&rdquo;
                                    </p>
                                </div>
                            )}

                            <DialogFooter className="pt-2">
                                <Button
                                    size="sm"
                                    onClick={() => setViewJudgeScore(null)}
                                    className="rounded-xl text-xs w-full"
                                >
                                    Close Scorecard
                                </Button>
                            </DialogFooter>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Modal 4: Finalize Rankings Confirmation */}
            <Dialog open={isFinalizeModalOpen} onOpenChange={setIsFinalizeModalOpen}>
                <DialogContent className="w-[95vw] sm:max-w-md rounded-2xl p-5 sm:p-6">
                    <DialogHeader>
                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <Trophy className="size-6" />
                        </div>
                        <DialogTitle className="text-center text-lg font-bold">
                            Finalize Cultural Contest Rankings
                        </DialogTitle>
                        <DialogDescription className="text-center text-xs pt-1">
                            Choose the top three from confirmed participants. Other participants receive participation points. Judge and quiz scores are optional.
                        </DialogDescription>
                    </DialogHeader>

                    {pendingParticipation > 0 && (
                        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm" role="alert">
                            Confirm participation for {pendingParticipation} {pendingParticipation === 1 ? 'entry' : 'entries'} before finalizing.
                        </p>
                    )}
                    <div className="space-y-4">
                        {Array.from({ length: podiumCount }, (_, index) => (
                            <div key={index} className="space-y-1.5">
                                <Label htmlFor={`podium-place-${index}`}>{['First place', 'Second place', 'Third place'][index]}</Label>
                                <Select
                                    value={String(finalizeForm.data.podium_entry_ids[index] ?? 0)}
                                    disabled={finalizeForm.processing}
                                    onValueChange={(value) => {
                                        const selected = [...finalizeForm.data.podium_entry_ids];
                                        selected[index] = Number(value);
                                        finalizeForm.setData('podium_entry_ids', selected);
                                        finalizeForm.clearErrors();
                                    }}
                                >
                                    <SelectTrigger id={`podium-place-${index}`} className="w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="0">Choose participant</SelectItem>
                                        {participants.map((entry) => (
                                            <SelectItem
                                                key={entry.id}
                                                value={String(entry.id)}
                                                disabled={finalizeForm.data.podium_entry_ids.some((id, place) => place !== index && id === entry.id)}
                                            >
                                                {entry.competition_team_name || entry.department_label || entry.department} · {entry.contestant_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        ))}
                        {pendingParticipation === 0 && participants.length === 0 && (
                            <p className="text-sm text-muted-foreground">Every entry is marked Did not participate. This category will finalize with zero points.</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                            {participants.length} participated · {entries.filter((entry) => entry.participation_status === 'did_not_participate').length} did not participate
                        </p>
                        {Object.entries(finalizeForm.errors).map(([field, message]) => (
                            <p key={field} className="text-sm text-destructive" role="alert">{message}</p>
                        ))}
                    </div>

                    <DialogFooter className="mt-2 sm:justify-between gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsFinalizeModalOpen(false)}
                            className="rounded-xl text-xs flex-1"
                        >
                            Cancel
                        </Button>
                        <Button
                            size="sm"
                            onClick={handleConfirmFinalize}
                            disabled={finalizeForm.processing || pendingParticipation > 0 || !podiumComplete}
                            className="rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 flex-1"
                        >
                            {finalizeForm.processing ? 'Saving...' : 'Confirm & Finalize'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            </CompetitionLiveRegion>
        </AppLayout>
    );
}
