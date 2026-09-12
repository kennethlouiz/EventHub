import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { ProtestDialog } from '@/components/tournament/protest-dialog';
import type { EventResource, CulturalEventResource, CulturalEntry, CulturalCriterion } from '@/types/models';

interface CulturalScoringPageProps {
    event: { data: EventResource };
    culturalEvent: CulturalEventResource;
    spec: {
        category: string;
        participants?: { student: number; min_student?: number; student_coach: number; faculty_coach: number };
        prep_time?: string;
        delivery_time?: string;
        duration?: string;
        word_limit?: string;
        materials?: string;
        repertoire?: string;
        prohibited?: string;
        theme?: string;
        general_tier?: string;
        criteria: CulturalCriterion[];
        deductions?: {
            rule?: string;
            rate_per_30s?: number;
            word_count_penalty?: number;
            stunt_level_violation_penalty?: number;
        };
    };
    departments: Array<{ code: string; label: string }>;
}

export default function CulturalScoringPage({
    event,
    culturalEvent,
    spec,
    departments,
}: CulturalScoringPageProps) {
    const currentEvent = event.data;
    const entries = culturalEvent.entries ?? [];

    const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
    const [isScoreModalOpen, setIsScoreModalOpen] = useState(false);
    const [selectedEntry, setSelectedEntry] = useState<CulturalEntry | null>(null);

    // Entry form
    const entryForm = useForm({
        id: null as number | null,
        department: departments[0]?.code ?? 'CCS',
        contestant_name: '',
        entry_number: '' as string | number,
        materials_submitted: true,
        deductions: '0',
        notes: '',
    });

    // Judge score form
    const scoreForm = useForm({
        judge_name: 'Judge 1',
        criteria_scores: {} as Record<string, number>,
        deductions: '0',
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
        });
        setIsEntryModalOpen(true);
    };

    const handleSubmitEntry = (e: React.FormEvent) => {
        e.preventDefault();
        entryForm.post(`/organization/events/${currentEvent.id}/cultural/${culturalEvent.id}/entries`, {
            onSuccess: () => {
                setIsEntryModalOpen(false);
            },
        });
    };

    const handleOpenScoreModal = (entry: CulturalEntry) => {
        setSelectedEntry(entry);
        // Initialize scores with 80% default of criterion weight or existing
        const initialScores: Record<string, number> = {};
        spec.criteria.forEach((crit) => {
            initialScores[crit.name] = Math.round(crit.weight * 0.85);
        });
        scoreForm.setData({
            judge_name: `Judge ${ (entry.scores?.length ?? 0) + 1 }`,
            criteria_scores: initialScores,
            deductions: '0',
            remarks: '',
        });
        setIsScoreModalOpen(true);
    };

    const handleSubmitScore = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedEntry) return;

        scoreForm.post(`/organization/events/${currentEvent.id}/cultural/${culturalEvent.id}/entries/${selectedEntry.id}/scores`, {
            onSuccess: () => {
                setIsScoreModalOpen(false);
            },
        });
    };

    const handleFinalizeRankings = () => {
        if (confirm('Finalize all scores and compute final department rankings for this contest?')) {
            finalizeForm.post(`/organization/events/${currentEvent.id}/cultural/${culturalEvent.id}/finalize`);
        }
    };

    const computeCurrentJudgeTotal = () => {
        const sub = Object.values(scoreForm.data.criteria_scores).reduce((acc, v) => acc + (Number(v) || 0), 0);
        const ded = Number(scoreForm.data.deductions) || 0;
        return Math.max(0, sub - ded);
    };

    const breadcrumbs = [
        { title: 'Events', href: '/organization/events' },
        { title: currentEvent.title, href: `/organization/events/${currentEvent.id}` },
        { title: `${culturalEvent.cultural_type} Scoring`, href: '#' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${culturalEvent.cultural_type} - Judging & Scoring`} />

            <div className="space-y-6">
                {/* Top Navigation & Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 pb-2 border-b">
                    <div className="flex items-center gap-3">
                        <Link href={`/organization/events/${currentEvent.id}`}>
                            <Button variant="ghost" size="icon" className="size-8">
                                <ChevronLeft className="size-4" />
                            </Button>
                        </Link>
                        <div>
                            <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="text-xs uppercase font-bold tracking-wider text-primary">
                                    {spec.category}
                                </Badge>
                                {spec.general_tier && (
                                    <Badge variant="outline" className="text-xs">
                                        {spec.general_tier.replace('_', ' ')}
                                    </Badge>
                                )}
                            </div>
                            <h1 className="text-2xl font-bold tracking-tight mt-1">{culturalEvent.cultural_type}</h1>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                {currentEvent.title} • {culturalEvent.venue || 'CSPC Auditorium'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <ProtestDialog
                            eventId={currentEvent.id}
                            culturalEventId={culturalEvent.id}
                            gameName={culturalEvent.cultural_type}
                            existingProtests={culturalEvent.protests}
                            isOrganizer={true}
                        />
                        <Button
                            size="sm"
                            className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                            onClick={handleFinalizeRankings}
                            disabled={entries.length === 0 || finalizeForm.processing}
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
                            <CardTitle className="text-base flex items-center gap-2">
                                <Scale className="size-4 text-primary" />
                                <span>Official Judging Rubric & Specifications</span>
                            </CardTitle>
                            <span className="text-xs text-muted-foreground">Total: 100%</span>
                        </div>
                        <CardDescription className="text-xs">
                            Strict criteria and weighting approved in the 2025 CSPC Intramurals Proposal.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 pt-0 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                            {spec.criteria.map((crit) => (
                                <div key={crit.name} className="p-2.5 rounded-lg border bg-background flex flex-col justify-between">
                                    <span className="font-medium text-foreground leading-snug">{crit.name}</span>
                                    <span className="font-bold text-primary text-sm mt-1">{crit.weight}%</span>
                                </div>
                            ))}
                        </div>

                        {/* Rules row */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t text-muted-foreground">
                            {spec.delivery_time && (
                                <div>
                                    <strong className="text-foreground">Performance Time:</strong> {spec.delivery_time}
                                </div>
                            )}
                            {spec.duration && (
                                <div>
                                    <strong className="text-foreground">Duration:</strong> {spec.duration}
                                </div>
                            )}
                            {spec.repertoire && (
                                <div>
                                    <strong className="text-foreground">Repertoire:</strong> {spec.repertoire}
                                </div>
                            )}
                            {spec.deductions?.rule && (
                                <div className="sm:col-span-3 text-amber-500 font-medium">
                                    ⚠️ <strong>Deduction Rule:</strong> {spec.deductions.rule}
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Entries & Scorecards Section */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold flex items-center gap-2">
                            <UserCheck className="size-5 text-primary" />
                            <span>Participating Department Entries ({entries.length})</span>
                        </h2>
                        <Button size="sm" onClick={handleOpenAddEntry} className="gap-1.5 h-8 text-xs">
                            <Plus className="size-3.5" />
                            <span>Add Contestant Entry</span>
                        </Button>
                    </div>

                    {entries.length === 0 ? (
                        <Card className="p-8 text-center text-muted-foreground space-y-3">
                            <FileText className="size-8 mx-auto text-muted-foreground/60" />
                            <p className="text-sm">No department entries registered yet for this competition.</p>
                            <Button size="sm" onClick={handleOpenAddEntry} className="gap-1">
                                <Plus className="size-4" /> Add First Entry
                            </Button>
                        </Card>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {entries.map((entry) => {
                                const avgJudgeScore = entry.scores && entry.scores.length > 0
                                    ? (entry.scores.reduce((acc, s) => acc + s.total_score, 0) / entry.scores.length).toFixed(2)
                                    : null;

                                return (
                                    <Card key={entry.id} className="relative overflow-hidden">
                                        {entry.rank && entry.rank <= 3 && (
                                            <div className="absolute top-0 right-0 p-2">
                                                <Badge className={`text-[10px] uppercase font-bold ${
                                                    entry.rank === 1 ? 'bg-amber-500 text-white' :
                                                    entry.rank === 2 ? 'bg-slate-400 text-white' :
                                                    'bg-amber-700 text-white'
                                                }`}>
                                                    {entry.rank === 1 ? '🥇 1st Place' : entry.rank === 2 ? '🥈 2nd Place' : '🥉 3rd Place'}
                                                </Badge>
                                            </div>
                                        )}

                                        <CardHeader className="pb-2">
                                            <div className="flex items-center gap-2">
                                                <Badge variant="outline" className="font-bold text-xs">
                                                    {entry.department}
                                                </Badge>
                                                {entry.entry_number && (
                                                    <span className="text-xs text-muted-foreground">Entry #{entry.entry_number}</span>
                                                )}
                                            </div>
                                            <CardTitle className="text-base font-bold mt-1">{entry.contestant_name}</CardTitle>
                                        </CardHeader>

                                        <CardContent className="space-y-3 text-xs">
                                            {/* Judge scores list */}
                                            <div className="space-y-1">
                                                <span className="font-semibold text-muted-foreground">Judge Scorecards:</span>
                                                {entry.scores && entry.scores.length > 0 ? (
                                                    <div className="flex flex-wrap gap-2 pt-1">
                                                        {entry.scores.map((score) => (
                                                            <div key={score.id} className="px-2.5 py-1 rounded bg-muted border text-[11px]">
                                                                <span className="font-medium text-foreground">{score.judge_name}: </span>
                                                                <span className="font-bold text-primary">{score.total_score}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <p className="text-muted-foreground italic text-[11px] pt-1">No judge scores recorded yet.</p>
                                                )}
                                            </div>

                                            {/* Summary stats */}
                                            <div className="grid grid-cols-3 gap-2 p-2 rounded bg-muted/40 border text-center">
                                                <div>
                                                    <span className="text-[10px] uppercase text-muted-foreground font-semibold">Judge Avg</span>
                                                    <p className="font-bold text-foreground text-sm">{avgJudgeScore ?? '—'}</p>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] uppercase text-muted-foreground font-semibold">Deductions</span>
                                                    <p className="font-bold text-destructive text-sm">-{entry.deductions || 0}</p>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] uppercase text-muted-foreground font-semibold">Final Score</span>
                                                    <p className="font-black text-primary text-sm">{entry.final_score ?? '—'}</p>
                                                </div>
                                            </div>

                                            {/* Actions */}
                                            <div className="flex items-center justify-end gap-2 pt-1">
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="h-7 text-xs gap-1"
                                                    onClick={() => handleOpenEditEntry(entry)}
                                                >
                                                    <Pencil className="size-3" /> Edit
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-7 text-xs gap-1 border-primary/30 hover:border-primary"
                                                    onClick={() => handleOpenScoreModal(entry)}
                                                >
                                                    <Award className="size-3 text-primary" /> Record Judge Score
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
                            {entryForm.data.id ? 'Edit Department Contestant' : 'Register Department Entry'}
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Enter the participating student athlete/performer for this department.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmitEntry} className="space-y-3 pt-2 text-xs">
                        <div className="space-y-1">
                            <Label htmlFor="department">Participating Department / College</Label>
                            <select
                                id="department"
                                className="w-full h-8 text-xs rounded-md border border-input bg-background px-2"
                                value={entryForm.data.department}
                                onChange={(e) => entryForm.setData('department', e.target.value)}
                            >
                                {departments.map((dept) => (
                                    <option key={dept.code} value={dept.code}>
                                        {dept.label} ({dept.code})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="contestant_name">Contestant Name / Ensemble</Label>
                            <Input
                                id="contestant_name"
                                placeholder="e.g. Juan Dela Cruz (or CCS Dance Troupe)"
                                className="h-8 text-xs"
                                value={entryForm.data.contestant_name}
                                onChange={(e) => entryForm.setData('contestant_name', e.target.value)}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="entry_number">Entry / Order #</Label>
                                <Input
                                    id="entry_number"
                                    type="number"
                                    min="1"
                                    className="h-8 text-xs"
                                    value={entryForm.data.entry_number}
                                    onChange={(e) => entryForm.setData('entry_number', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="deductions">Entry Deductions (pts)</Label>
                                <Input
                                    id="deductions"
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    className="h-8 text-xs"
                                    value={entryForm.data.deductions}
                                    onChange={(e) => entryForm.setData('deductions', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="notes">Notes / Special Remarks</Label>
                            <Textarea
                                id="notes"
                                rows={2}
                                className="text-xs"
                                placeholder="Any submission notes or pieces selected..."
                                value={entryForm.data.notes}
                                onChange={(e) => entryForm.setData('notes', e.target.value)}
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button type="submit" size="sm" disabled={entryForm.processing}>
                                Save Contestant Entry
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Judge Scorecard Modal */}
            <Dialog open={isScoreModalOpen} onOpenChange={setIsScoreModalOpen}>
                <DialogContent className="max-w-lg max-h-[88vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold flex items-center gap-2">
                            <Award className="size-4 text-primary" />
                            <span>Judge Scorecard: {selectedEntry?.department} - {selectedEntry?.contestant_name}</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Enter points per criterion according to the official CSPC Intramurals rubric.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmitScore} className="space-y-4 pt-2 text-xs">
                        <div className="space-y-1">
                            <Label htmlFor="judge_name">Judge Name / Identifier</Label>
                            <Input
                                id="judge_name"
                                className="h-8 text-xs"
                                value={scoreForm.data.judge_name}
                                onChange={(e) => scoreForm.setData('judge_name', e.target.value)}
                                required
                            />
                        </div>

                        {/* Criteria sliders & inputs */}
                        <div className="space-y-3 border rounded-lg p-3 bg-muted/20">
                            <span className="font-semibold text-xs text-foreground uppercase tracking-wider">Criteria Breakdown</span>
                            {spec.criteria.map((crit) => {
                                const currentVal = scoreForm.data.criteria_scores[crit.name] ?? 0;
                                return (
                                    <div key={crit.name} className="space-y-1">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-xs text-foreground">{crit.name}</Label>
                                            <span className="font-bold text-primary text-xs">{currentVal} / {crit.weight} pts</span>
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
                                                className="flex-1 accent-primary h-2 bg-muted rounded-lg cursor-pointer"
                                            />
                                            <Input
                                                type="number"
                                                min="0"
                                                max={crit.weight}
                                                step="0.5"
                                                className="w-16 h-7 text-xs text-center"
                                                value={currentVal}
                                                onChange={(e) => {
                                                    const val = Math.min(crit.weight, Math.max(0, Number(e.target.value) || 0));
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

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="score_deductions">Judge Deductions (pts)</Label>
                                <Input
                                    id="score_deductions"
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    className="h-8 text-xs"
                                    value={scoreForm.data.deductions}
                                    onChange={(e) => scoreForm.setData('deductions', e.target.value)}
                                    placeholder="0"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label>Subtotal Net</Label>
                                <div className="h-9 px-3 flex items-center border rounded-md bg-muted/40 font-bold text-sm text-primary">
                                    {computeCurrentJudgeTotal().toFixed(2)} pts
                                </div>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="score_remarks">Remarks / Observations</Label>
                            <Textarea
                                id="score_remarks"
                                rows={2}
                                className="text-xs"
                                placeholder="Constructive feedback or technical observations..."
                                value={scoreForm.data.remarks}
                                onChange={(e) => scoreForm.setData('remarks', e.target.value)}
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button type="submit" size="sm" disabled={scoreForm.processing}>
                                Save Scorecard
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
