import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import {
    finalize,
    storeEntry,
    storeScore,
} from '@/actions/App/Http/Controllers/Organization/CulturalScoringController';
import { show as showEvent } from '@/actions/App/Http/Controllers/Organization/EventController';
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
    ShieldAlert,
} from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
import { Textarea } from '@/components/ui/textarea';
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
        general_tier?: string;
        max_score?: number;
        confirmation_required?: string;
        criteria: CulturalCriterion[];
        deductions?: {
            rule?: string;
            rate_per_30s?: number;
            word_count_penalty?: number;
            stunt_level_violation_penalty?: number;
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
}

export default function CulturalScoringPage({
    event,
    culturalEvent,
    spec,
    departments,
    registeredStudents = [],
}: CulturalScoringPageProps) {
    const currentEvent = event.data;
    const entries = culturalEvent.entries ?? [];

    const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
    const [isScoreModalOpen, setIsScoreModalOpen] = useState(false);
    const [selectedEntry, setSelectedEntry] = useState<CulturalEntry | null>(
        null,
    );

    // Entry form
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

    const finalizeForm = useForm({});

    const handleOpenAddEntry = () => {
        entryForm.reset();
        entryForm.setData({
            id: null,
            department: departments[0]?.code ?? 'CCS',
            contestant_name: '',
            entry_number: entries.length + 1,
            materials_submitted: true,
            deductions: '0',
            notes: '',
            student_ids: [],
        });
        setIsEntryModalOpen(true);
    };

    const handleOpenEditEntry = (entry: CulturalEntry) => {
        entryForm.setData({
            id: entry.id,
            department: entry.department,
            contestant_name: entry.contestant_name,
            entry_number: entry.entry_number ?? '',
            materials_submitted: entry.materials_submitted,
            deductions: String(entry.deductions ?? 0),
            notes: entry.notes ?? '',
            student_ids: entry.student_ids ?? [],
        });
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

    const handleOpenScoreModal = (entry: CulturalEntry) => {
        setSelectedEntry(entry);
        // Initialize scores with 80% default of criterion weight or existing
        const initialScores: Record<string, number> = {};
        spec.criteria.forEach((crit) => {
            initialScores[crit.name] = Math.round(crit.weight * 0.85);
        });
        scoreForm.setData({
            judge_name: `Judge ${(entry.scores?.length ?? 0) + 1}`,
            criteria_scores: initialScores,
            deductions: '0',
            duration_seconds: '',
            word_count: '',
            stunt_violations: '',
            remarks: '',
        });
        setIsScoreModalOpen(true);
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

    const handleFinalizeRankings = () => {
        if (
            confirm(
                'Finalize all scores and compute final department rankings for this contest?',
            )
        ) {
            finalizeForm.post(
                finalize.url({
                    event: currentEvent.id,
                    culturalEvent: culturalEvent.id!,
                }),
            );
        }
    };

    const computeCurrentJudgeTotal = () => {
        const sub = Object.values(scoreForm.data.criteria_scores).reduce(
            (acc, v) => acc + (Number(v) || 0),
            0,
        );
        const ded = Number(scoreForm.data.deductions) || 0;
        return Math.max(0, sub - ded);
    };

    const breadcrumbs = [
        { title: 'Events', href: '/organization/events' },
        { title: currentEvent.title, href: showEvent.url(currentEvent.id) },
        { title: `${culturalEvent.cultural_type} Scoring`, href: '#' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head
                title={`${culturalEvent.cultural_type} - Judging & Scoring`}
            />

            <div className="space-y-6">
                {/* Top Navigation & Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-2">
                    <div className="flex items-center gap-3">
                        <Link href={showEvent.url(currentEvent.id)}>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="size-8"
                            >
                                <ChevronLeft className="size-4" />
                            </Button>
                        </Link>
                        <div>
                            <div className="flex items-center gap-2">
                                <Badge
                                    variant="secondary"
                                    className="text-xs font-bold tracking-wider text-primary uppercase"
                                >
                                    {spec.category}
                                </Badge>
                                {spec.general_tier && (
                                    <Badge
                                        variant="outline"
                                        className="text-xs"
                                    >
                                        {spec.general_tier.replace('_', ' ')}
                                    </Badge>
                                )}
                            </div>
                            <h1 className="mt-1 text-2xl font-bold tracking-tight">
                                {culturalEvent.cultural_type}
                            </h1>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                {currentEvent.title} •{' '}
                                {culturalEvent.venue || 'CSPC Auditorium'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button
                            size="sm"
                            className="gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                            onClick={handleFinalizeRankings}
                            disabled={
                                entries.length === 0 || finalizeForm.processing
                            }
                        >
                            <Trophy className="size-4" />
                            <span>Finalize Rankings</span>
                        </Button>
                    </div>
                </div>

                {/* Rubric & Official Guidelines Card */}
                <Card className="border-primary/20 bg-muted/20">
                    <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Scale className="size-4 text-primary" />
                                <span>
                                    Official Judging Rubric & Specifications
                                </span>
                            </CardTitle>
                            <span className="text-xs text-muted-foreground">
                                Total: {spec.max_score ?? 0}%
                            </span>
                        </div>
                        <CardDescription className="text-xs">
                            Criteria transcribed from the approved 2025 CSPC
                            Intramurals proposal.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 pt-0 text-xs">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4">
                            {spec.criteria.map((crit) => (
                                <div
                                    key={crit.name}
                                    className="flex flex-col justify-between rounded-lg border bg-background p-2.5"
                                >
                                    <span className="leading-snug font-medium text-foreground">
                                        {crit.name}
                                    </span>
                                    <span className="mt-1 text-sm font-bold text-primary">
                                        {crit.weight}%
                                    </span>
                                </div>
                            ))}
                        </div>

                        {spec.confirmation_required && (
                            <div className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-amber-700 dark:text-amber-300">
                                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                                <span>
                                    <strong>
                                        Organizer confirmation required:
                                    </strong>{' '}
                                    {spec.confirmation_required}
                                </span>
                            </div>
                        )}

                        {/* Rules row */}
                        <div className="grid grid-cols-1 gap-3 border-t pt-1 text-muted-foreground sm:grid-cols-3">
                            {spec.delivery_time && (
                                <div>
                                    <strong className="text-foreground">
                                        Performance Time:
                                    </strong>{' '}
                                    {spec.delivery_time}
                                </div>
                            )}
                            {spec.duration && (
                                <div>
                                    <strong className="text-foreground">
                                        Duration:
                                    </strong>{' '}
                                    {spec.duration}
                                </div>
                            )}
                            {spec.repertoire && (
                                <div>
                                    <strong className="text-foreground">
                                        Repertoire:
                                    </strong>{' '}
                                    {spec.repertoire}
                                </div>
                            )}
                            {spec.deductions?.rule && (
                                <div className="font-medium text-amber-500 sm:col-span-3">
                                    <strong>Deduction Rule:</strong>{' '}
                                    {spec.deductions.rule}
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Entries & Scorecards Section */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="flex items-center gap-2 text-lg font-bold">
                            <UserCheck className="size-5 text-primary" />
                            <span>
                                Participating Department Entries (
                                {entries.length})
                            </span>
                        </h2>
                        <Button
                            size="sm"
                            onClick={handleOpenAddEntry}
                            className="h-8 gap-1.5 text-xs"
                        >
                            <Plus className="size-3.5" />
                            <span>Add Contestant Entry</span>
                        </Button>
                    </div>

                    {entries.length === 0 ? (
                        <Card className="space-y-3 p-8 text-center text-muted-foreground">
                            <FileText className="mx-auto size-8 text-muted-foreground/60" />
                            <p className="text-sm">
                                No department entries registered yet for this
                                competition.
                            </p>
                            <Button
                                size="sm"
                                onClick={handleOpenAddEntry}
                                className="gap-1"
                            >
                                <Plus className="size-4" /> Add First Entry
                            </Button>
                        </Card>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {entries.map((entry) => {
                                const avgJudgeScore =
                                    entry.scores && entry.scores.length > 0
                                        ? (
                                              entry.scores.reduce(
                                                  (acc, s) =>
                                                      acc + s.total_score,
                                                  0,
                                              ) / entry.scores.length
                                          ).toFixed(2)
                                        : null;

                                return (
                                    <Card
                                        key={entry.id}
                                        className="relative overflow-hidden"
                                    >
                                        {entry.rank && entry.rank <= 3 && (
                                            <div className="absolute top-0 right-0 p-2">
                                                <Badge
                                                    className={`text-[10px] font-bold uppercase ${
                                                        entry.rank === 1
                                                            ? 'bg-amber-500 text-white'
                                                            : entry.rank === 2
                                                              ? 'bg-slate-400 text-white'
                                                              : 'bg-amber-700 text-white'
                                                    }`}
                                                >
                                                    {entry.rank === 1
                                                        ? '🥇 1st Place'
                                                        : entry.rank === 2
                                                          ? '🥈 2nd Place'
                                                          : '🥉 3rd Place'}
                                                </Badge>
                                            </div>
                                        )}

                                        <CardHeader className="pb-2">
                                            <div className="flex items-center gap-2">
                                                <Badge
                                                    variant="outline"
                                                    className="text-xs font-bold"
                                                >
                                                    {entry.department}
                                                </Badge>
                                                {entry.entry_number && (
                                                    <span className="text-xs text-muted-foreground">
                                                        Entry #
                                                        {entry.entry_number}
                                                    </span>
                                                )}
                                            </div>
                                            <CardTitle className="mt-1 text-base font-bold">
                                                {entry.contestant_name}
                                            </CardTitle>
                                            {entry.students && entry.students.length > 0 && (
                                                <p className="text-xs text-muted-foreground">
                                                    {entry.students
                                                        .map((student) => student.name)
                                                        .join(', ')}
                                                </p>
                                            )}
                                        </CardHeader>

                                        <CardContent className="space-y-3 text-xs">
                                            {/* Judge scores list */}
                                            <div className="space-y-1">
                                                <span className="font-semibold text-muted-foreground">
                                                    Judge Scorecards:
                                                </span>
                                                {entry.scores &&
                                                entry.scores.length > 0 ? (
                                                    <div className="flex flex-wrap gap-2 pt-1">
                                                        {entry.scores.map(
                                                            (score) => (
                                                                <div
                                                                    key={
                                                                        score.id
                                                                    }
                                                                    className="rounded border bg-muted px-2.5 py-1 text-[11px]"
                                                                >
                                                                    <span className="font-medium text-foreground">
                                                                        {
                                                                            score.judge_name
                                                                        }
                                                                        :{' '}
                                                                    </span>
                                                                    <span className="font-bold text-primary">
                                                                        {
                                                                            score.total_score
                                                                        }
                                                                    </span>
                                                                </div>
                                                            ),
                                                        )}
                                                    </div>
                                                ) : (
                                                    <p className="pt-1 text-[11px] text-muted-foreground italic">
                                                        No judge scores recorded
                                                        yet.
                                                    </p>
                                                )}
                                            </div>

                                            {/* Summary stats */}
                                            <div className="grid grid-cols-3 gap-2 rounded border bg-muted/40 p-2 text-center">
                                                <div>
                                                    <span className="text-[10px] font-semibold text-muted-foreground uppercase">
                                                        Judge Avg
                                                    </span>
                                                    <p className="text-sm font-bold text-foreground">
                                                        {avgJudgeScore ?? '—'}
                                                    </p>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] font-semibold text-muted-foreground uppercase">
                                                        Deductions
                                                    </span>
                                                    <p className="text-sm font-bold text-destructive">
                                                        -{entry.deductions || 0}
                                                    </p>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] font-semibold text-muted-foreground uppercase">
                                                        Final Score
                                                    </span>
                                                    <p className="text-sm font-black text-primary">
                                                        {entry.final_score ??
                                                            '—'}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Actions */}
                                            <div className="flex items-center justify-end gap-2 pt-1">
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="h-7 gap-1 text-xs"
                                                    onClick={() =>
                                                        handleOpenEditEntry(
                                                            entry,
                                                        )
                                                    }
                                                >
                                                    <Pencil className="size-3" />{' '}
                                                    Edit
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-7 gap-1 border-primary/30 text-xs hover:border-primary"
                                                    onClick={() =>
                                                        handleOpenScoreModal(
                                                            entry,
                                                        )
                                                    }
                                                    disabled={
                                                        spec.criteria.length ===
                                                        0
                                                    }
                                                >
                                                    <Award className="size-3 text-primary" />{' '}
                                                    Record Judge Score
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

            {/* Add/Edit Entry Modal */}
            <Dialog open={isEntryModalOpen} onOpenChange={setIsEntryModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold">
                            {entryForm.data.id
                                ? 'Edit Department Contestant'
                                : 'Register Department Entry'}
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Enter the participating student athlete/performer
                            for this department.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleSubmitEntry}
                        className="space-y-3 pt-2 text-xs"
                    >
                        <div className="space-y-1">
                            <Label htmlFor="department">
                                Participating Department / College
                            </Label>
                            <select
                                id="department"
                                className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                                value={entryForm.data.department}
                                onChange={(e) => {
                                    const department = e.target.value;
                                    entryForm.setData({
                                        ...entryForm.data,
                                        department,
                                        student_ids:
                                            entryForm.data.student_ids.filter(
                                                (id) =>
                                                    registeredStudents.some(
                                                        (student) =>
                                                            student.id === id &&
                                                            student.department ===
                                                                department,
                                                    ),
                                            ),
                                    });
                                }}
                            >
                                {departments.map((dept) => (
                                    <option key={dept.code} value={dept.code}>
                                        {dept.label} ({dept.code})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="contestant_name">
                                Contestant Name / Ensemble
                            </Label>
                            <Input
                                id="contestant_name"
                                placeholder="e.g. Juan Dela Cruz (or CCS Dance Troupe)"
                                className="h-8 text-xs"
                                value={entryForm.data.contestant_name}
                                maxLength={255}
                                onChange={(e) =>
                                    entryForm.setData(
                                        'contestant_name',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                        </div>

                        <div className="space-y-1">
                            <Label>Registered students in this event</Label>
                            <div className="max-h-36 space-y-1 overflow-y-auto rounded-md border border-input p-2">
                                {registeredStudents.filter(
                                    (student) =>
                                        student.department ===
                                        entryForm.data.department,
                                ).length === 0 ? (
                                    <p className="text-muted-foreground">
                                        No registered students in this department.
                                        The entry can still be saved by contestant name.
                                    </p>
                                ) : (
                                    registeredStudents
                                        .filter(
                                            (student) =>
                                                student.department ===
                                                entryForm.data.department,
                                        )
                                        .map((student) => {
                                            const selected =
                                                entryForm.data.student_ids.includes(
                                                    student.id,
                                                );

                                            return (
                                                <label
                                                    key={student.id}
                                                    className="flex items-center gap-2"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={selected}
                                                        onChange={() => {
                                                            entryForm.setData(
                                                                'student_ids',
                                                                selected
                                                                    ? entryForm.data.student_ids.filter(
                                                                          (id) =>
                                                                              id !==
                                                                              student.id,
                                                                      )
                                                                    : [
                                                                          ...entryForm.data
                                                                              .student_ids,
                                                                          student.id,
                                                                      ],
                                                            );
                                                        }}
                                                    />
                                                    <span>
                                                        {student.name}
                                                        {student.student_number
                                                            ? ` (${student.student_number})`
                                                            : ''}
                                                    </span>
                                                </label>
                                            );
                                        })
                                )}
                            </div>
                            {entryForm.errors.student_ids && (
                                <p className="text-destructive">
                                    {entryForm.errors.student_ids}
                                </p>
                            )}
                        </div>

                        {(spec.deductions?.min_seconds != null ||
                            spec.deductions?.min_words != null ||
                            spec.deductions?.stunt_level_violation_penalty !=
                                null) && (
                            <div className="grid gap-3 sm:grid-cols-3">
                                {spec.deductions?.min_seconds != null && (
                                    <div className="space-y-1">
                                        <Label htmlFor="duration_seconds">
                                            Actual duration (seconds)
                                        </Label>
                                        <Input
                                            id="duration_seconds"
                                            type="number"
                                            min="0"
                                            value={
                                                scoreForm.data.duration_seconds
                                            }
                                            onChange={(event) =>
                                                scoreForm.setData(
                                                    'duration_seconds',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </div>
                                )}
                                {spec.deductions?.min_words != null && (
                                    <div className="space-y-1">
                                        <Label htmlFor="word_count">
                                            Word count
                                        </Label>
                                        <Input
                                            id="word_count"
                                            type="number"
                                            min="0"
                                            value={scoreForm.data.word_count}
                                            onChange={(event) =>
                                                scoreForm.setData(
                                                    'word_count',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </div>
                                )}
                                {spec.deductions
                                    ?.stunt_level_violation_penalty != null && (
                                    <div className="space-y-1">
                                        <Label htmlFor="stunt_violations">
                                            Stunt-level violations
                                        </Label>
                                        <Input
                                            id="stunt_violations"
                                            type="number"
                                            min="0"
                                            value={
                                                scoreForm.data.stunt_violations
                                            }
                                            onChange={(event) =>
                                                scoreForm.setData(
                                                    'stunt_violations',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="entry_number">
                                    Entry / Order #
                                </Label>
                                <Input
                                    id="entry_number"
                                    type="number"
                                    min="1"
                                    className="h-8 text-xs"
                                    value={entryForm.data.entry_number}
                                    onChange={(e) =>
                                        entryForm.setData(
                                            'entry_number',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="deductions">
                                    Entry Deductions (pts)
                                </Label>
                                <Input
                                    id="deductions"
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    className="h-8 text-xs"
                                    value={entryForm.data.deductions}
                                    onChange={(e) =>
                                        entryForm.setData(
                                            'deductions',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="notes">
                                Notes / Special Remarks
                            </Label>
                            <Textarea
                                id="notes"
                                rows={2}
                                className="text-xs"
                                placeholder="Any submission notes or pieces selected..."
                                value={entryForm.data.notes}
                                maxLength={1000}
                                onChange={(e) =>
                                    entryForm.setData('notes', e.target.value)
                                }
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="submit"
                                size="sm"
                                disabled={entryForm.processing}
                            >
                                Save Contestant Entry
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Judge Scorecard Modal */}
            <Dialog open={isScoreModalOpen} onOpenChange={setIsScoreModalOpen}>
                <DialogContent className="max-h-[88vh] max-w-lg overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-base font-bold">
                            <Award className="size-4 text-primary" />
                            <span>
                                Judge Scorecard: {selectedEntry?.department} -{' '}
                                {selectedEntry?.contestant_name}
                            </span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Enter points per criterion according to the official
                            CSPC Intramurals rubric.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleSubmitScore}
                        className="space-y-4 pt-2 text-xs"
                    >
                        <div className="space-y-1">
                            <Label htmlFor="judge_name">
                                Judge Name / Identifier
                            </Label>
                            <Input
                                id="judge_name"
                                className="h-8 text-xs"
                                value={scoreForm.data.judge_name}
                                maxLength={255}
                                onChange={(e) =>
                                    scoreForm.setData(
                                        'judge_name',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                        </div>

                        {/* Criteria sliders & inputs */}
                        <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
                            <span className="text-xs font-semibold tracking-wider text-foreground uppercase">
                                Criteria Breakdown
                            </span>
                            {spec.criteria.map((crit) => {
                                const currentVal =
                                    scoreForm.data.criteria_scores[crit.name] ??
                                    0;
                                return (
                                    <div key={crit.name} className="space-y-1">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-xs text-foreground">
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
                                                onChange={(
                                                    e: React.ChangeEvent<HTMLInputElement>,
                                                ) => {
                                                    const val =
                                                        Number(
                                                            e.target.value,
                                                        ) || 0;
                                                    scoreForm.setData(
                                                        'criteria_scores',
                                                        {
                                                            ...scoreForm.data
                                                                .criteria_scores,
                                                            [crit.name]: val,
                                                        },
                                                    );
                                                }}
                                                className="h-2 flex-1 cursor-pointer rounded-lg bg-muted accent-primary"
                                            />
                                            <Input
                                                type="number"
                                                min="0"
                                                max={crit.weight}
                                                step="0.5"
                                                className="h-7 w-16 text-center text-xs"
                                                value={currentVal}
                                                onChange={(e) => {
                                                    const val = Math.min(
                                                        crit.weight,
                                                        Math.max(
                                                            0,
                                                            Number(
                                                                e.target.value,
                                                            ) || 0,
                                                        ),
                                                    );
                                                    scoreForm.setData(
                                                        'criteria_scores',
                                                        {
                                                            ...scoreForm.data
                                                                .criteria_scores,
                                                            [crit.name]: val,
                                                        },
                                                    );
                                                }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="score_deductions">
                                    Judge Deductions (pts)
                                </Label>
                                <Input
                                    id="score_deductions"
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    className="h-8 text-xs"
                                    value={scoreForm.data.deductions}
                                    onChange={(e) =>
                                        scoreForm.setData(
                                            'deductions',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="0"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label>Subtotal Net</Label>
                                <div className="flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm font-bold text-primary">
                                    {computeCurrentJudgeTotal().toFixed(2)} pts
                                </div>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="score_remarks">
                                Remarks / Observations
                            </Label>
                            <Textarea
                                id="score_remarks"
                                rows={2}
                                className="text-xs"
                                placeholder="Constructive feedback or technical observations..."
                                value={scoreForm.data.remarks}
                                maxLength={1000}
                                onChange={(e) =>
                                    scoreForm.setData('remarks', e.target.value)
                                }
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="submit"
                                size="sm"
                                disabled={scoreForm.processing}
                            >
                                Save Scorecard
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
