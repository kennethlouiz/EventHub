import { Link } from '@inertiajs/react';
import {
    CalendarClock,
    ChevronDown,
    ChevronsUpDown,
    FileText,
    Layers,
    MapPin,
    Plus,
    Scale,
    Trash2,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { VenueSelect } from '@/components/events/venue-select';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DateTimePicker,
    resolveDateTime,
} from '@/components/ui/date-time-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { createEmptyCustomCategoryEntry } from '@/lib/event-form-sections';
import type {
    EventFormCulturalEntry,
    EventFormData,
    EventFormRubricCriterion,
} from '@/lib/event-form-sections';
import { cn } from '@/lib/utils';
import { show as legacySwissShow } from '@/routes/organization/events/swiss';

interface EventFormCustomCategoriesSectionProps {
    eventId?: number;
    data: EventFormData;
    setData: (
        key: keyof EventFormData,
        value: EventFormData[keyof EventFormData],
    ) => void;
    errors: Partial<Record<string, string>>;
    venues: string[];
}

function FieldError({ message }: { message?: string }) {
    if (!message) {
        return null;
    }

    return <p className="text-xs font-medium text-destructive">{message}</p>;
}

function formatSchedulePreview(value?: string | null): string | null {
    if (!value) return null;
    const parsed = resolveDateTime(value);
    if (!parsed) return value;
    return parsed.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
    });
}

export function EventFormCustomCategoriesSection({
    data,
    setData,
    errors,
    venues,
    eventId,
}: EventFormCustomCategoriesSectionProps) {
    const now = useMemo(() => new Date(), []);
    const minScheduleDateTime = useMemo(() => {
        if (data.start_datetime) {
            const start = resolveDateTime(data.start_datetime);
            if (start) {
                return start;
            }
        }
        return now;
    }, [data.start_datetime, now]);

    const maxScheduleDateTime = useMemo(() => {
        if (data.end_datetime) {
            return resolveDateTime(data.end_datetime);
        }
        return undefined;
    }, [data.end_datetime]);
    const [expandedIndices, setExpandedIndices] = useState<Set<number>>(() => {
        if (data.culturals.length > 3) {
            return new Set<number>([0]);
        }
        return new Set(data.culturals.map((_, i) => i));
    });

    const updateCategory = (
        index: number,
        patch: Partial<EventFormCulturalEntry>,
    ) => {
        setData(
            'culturals',
            data.culturals.map((item, i) =>
                i === index ? { ...item, ...patch } : item,
            ),
        );
    };

    const addCategory = (presetName = '') => {
        const newIndex = data.culturals.length;
        setData('culturals', [
            ...data.culturals,
            createEmptyCustomCategoryEntry(presetName),
        ]);
        setExpandedIndices((prev) => new Set([...prev, newIndex]));
    };

    const removeCategory = (index: number) => {
        if (data.culturals.length <= 1) {
            return;
        }

        setData(
            'culturals',
            data.culturals.filter((_, i) => i !== index),
        );
        setExpandedIndices((prev) => {
            const next = new Set<number>();
            Array.from(prev).forEach((i) => {
                if (i < index) next.add(i);
                else if (i > index) next.add(i - 1);
            });
            return next;
        });
    };

    const addRubricCriterion = (categoryIndex: number) => {
        const current = data.culturals[categoryIndex];
        if (!current) return;
        const rubrics = current.rubrics ?? [];
        updateCategory(categoryIndex, {
            rubrics: [...rubrics, { name: '', weight: '10' }],
        });
    };

    const updateRubricCriterion = (
        categoryIndex: number,
        rubricIndex: number,
        patch: Partial<EventFormRubricCriterion>,
    ) => {
        const current = data.culturals[categoryIndex];
        if (!current) return;
        const rubrics = (current.rubrics ?? []).map((r, idx) =>
            idx === rubricIndex ? { ...r, ...patch } : r,
        );
        updateCategory(categoryIndex, { rubrics });
    };

    const removeRubricCriterion = (
        categoryIndex: number,
        rubricIndex: number,
    ) => {
        const current = data.culturals[categoryIndex];
        if (!current) return;
        const rubrics = current.rubrics ?? [];
        if (rubrics.length <= 1) return;
        updateCategory(categoryIndex, {
            rubrics: rubrics.filter((_, idx) => idx !== rubricIndex),
        });
    };

    const toggleExpand = (index: number) => {
        setExpandedIndices((prev) => {
            const next = new Set(prev);
            if (next.has(index)) {
                next.delete(index);
            } else {
                next.add(index);
            }
            return next;
        });
    };

    const expandAll = () => {
        setExpandedIndices(new Set(data.culturals.map((_, i) => i)));
    };

    const collapseAll = () => {
        setExpandedIndices(new Set());
    };

    return (
        <div className="space-y-4 rounded-xl border border-border/80 bg-card/60 p-3.5 shadow-2xs sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <Layers className="h-5 w-5 shrink-0 text-primary" />
                        <h3 className="text-sm font-semibold sm:text-base">
                            Competition Categories ({data.culturals.length})
                        </h3>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Add free-form competition categories (e.g., Web
                        Development, Database Management, Capture the Flag
                        Challenge) and configure the allotted slots, rules &amp;
                        guidelines, and judging rubrics for each category.
                    </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {data.culturals.length > 1 && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={
                                expandedIndices.size === data.culturals.length
                                    ? collapseAll
                                    : expandAll
                            }
                            className="h-8 cursor-pointer gap-1.5 text-xs"
                        >
                            <ChevronsUpDown className="h-3.5 w-3.5" />
                            {expandedIndices.size === data.culturals.length
                                ? 'Collapse All'
                                : 'Expand All'}
                        </Button>
                    )}
                    <Button
                        type="button"
                        size="sm"
                        onClick={() => addCategory()}
                        className="h-8 cursor-pointer gap-1.5 text-xs"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Add Category
                    </Button>
                </div>
            </div>

            <FieldError message={errors.culturals} />

            <div className="space-y-3">
                {data.culturals.map((category, index) => {
                    if (category.competition_format === 'swiss') {
                        return (
                            <div
                                key={category.id ?? index}
                                className="space-y-3 rounded-xl border bg-card p-4"
                            >
                                <h3 className="font-semibold">
                                    {category.cultural_type} - Existing Campus
                                    Swiss tournament
                                </h3>
                                <p className="text-sm text-muted-foreground">
                                    This tournament was created before the
                                    competition paths were separated. Its
                                    records are preserved. New Swiss tournaments
                                    are created through Custom Competition
                                    activities.
                                </p>
                                {eventId && category.id && (
                                    <Button asChild variant="outline">
                                        <Link
                                            href={legacySwissShow([
                                                eventId,
                                                category.id,
                                            ])}
                                        >
                                            Open existing Swiss workspace
                                        </Link>
                                    </Button>
                                )}
                            </div>
                        );
                    }
                    const isExpanded =
                        expandedIndices.has(index) ||
                        Object.keys(errors).some((key) =>
                            key.startsWith('culturals.' + index + '.'),
                        );
                    const rubrics = category.rubrics ?? [];
                    const totalWeight = rubrics.reduce(
                        (sum, item) => sum + (Number(item.weight) || 0),
                        0,
                    );

                    const hasError = Object.keys(errors).some((key) =>
                        key.startsWith(`culturals.${index}.`),
                    );

                    return (
                        <div
                            key={category.id ?? `custom-cat-${index}`}
                            className={cn(
                                'overflow-hidden rounded-xl border transition-all',
                                hasError
                                    ? 'border-destructive/60 bg-destructive/5'
                                    : 'border-border/80 bg-background/80',
                            )}
                        >
                            {/* Header Bar */}
                            <div
                                onClick={() => toggleExpand(index)}
                                className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-muted/30"
                            >
                                <div className="flex min-w-0 flex-1 items-center gap-3">
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                                        {index + 1}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-semibold text-foreground">
                                            {category.cultural_type.trim() ||
                                                `Untitled Category #${index + 1}`}
                                        </p>
                                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                            <span className="inline-flex items-center gap-1">
                                                <Users className="h-3 w-3 text-primary/70" />
                                                {category.max_slots
                                                    ? `${category.max_slots} slot(s) allotted`
                                                    : 'Slots not set'}
                                            </span>
                                            <span>•</span>
                                            <span className="inline-flex items-center gap-1">
                                                <Scale className="h-3 w-3 text-primary/70" />
                                                {rubrics.length} rubric{' '}
                                                {rubrics.length === 1
                                                    ? 'criterion'
                                                    : 'criteria'}{' '}
                                                ({totalWeight} pts)
                                            </span>
                                            {category.venue && (
                                                <>
                                                    <span className="hidden sm:inline">
                                                        •
                                                    </span>
                                                    <span className="inline-flex items-center gap-1">
                                                        <MapPin className="h-3 w-3 text-primary/70" />
                                                        {category.venue}
                                                    </span>
                                                </>
                                            )}
                                            {category.schedule && (
                                                <>
                                                    <span className="hidden sm:inline">
                                                        •
                                                    </span>
                                                    <span className="inline-flex items-center gap-1">
                                                        <CalendarClock className="h-3 w-3 text-primary/70" />
                                                        {formatSchedulePreview(
                                                            category.schedule,
                                                        )}
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    {data.culturals.length > 1 && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                removeCategory(index);
                                            }}
                                            className="h-7 w-7 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                            title="Remove category"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    )}
                                    <ChevronDown
                                        className={cn(
                                            'h-4 w-4 text-muted-foreground transition-transform',
                                            isExpanded && 'rotate-180',
                                        )}
                                    />
                                </div>
                            </div>

                            {/* Expanded Form Body */}
                            {isExpanded && (
                                <div className="space-y-5 border-t border-border/60 p-3.5 sm:p-4">
                                    {/* Row 1: Category Name & Allotted Slots */}
                                    <div className="grid items-start gap-4 sm:grid-cols-12">
                                        <div className="grid gap-2 sm:col-span-8">
                                            <Label
                                                htmlFor={`custom-cat-name-${index}`}
                                            >
                                                Category Name{' '}
                                                <span className="text-destructive">
                                                    *
                                                </span>
                                            </Label>
                                            <Input
                                                id={`custom-cat-name-${index}`}
                                                name={`culturals.${index}.cultural_type`}
                                                value={category.cultural_type}
                                                onChange={(e) =>
                                                    updateCategory(index, {
                                                        cultural_type:
                                                            e.target.value,
                                                    })
                                                }
                                                placeholder="e.g. Web Development, Capture the Flag Challenge, Artificial Intelligence..."
                                                maxLength={255}
                                            />
                                            <FieldError
                                                message={
                                                    errors[
                                                        `culturals.${index}.cultural_type`
                                                    ]
                                                }
                                            />
                                        </div>

                                        <div className="grid gap-2 sm:col-span-4">
                                            <Label
                                                htmlFor={`custom-cat-slots-${index}`}
                                            >
                                                Allotted Slots{' '}
                                                <span className="text-destructive">
                                                    *
                                                </span>
                                            </Label>
                                            <Input
                                                id={`custom-cat-slots-${index}`}
                                                name={`culturals.${index}.max_slots`}
                                                type="number"
                                                min={1}
                                                max={500}
                                                value={category.max_slots ?? ''}
                                                onChange={(e) =>
                                                    updateCategory(index, {
                                                        max_slots:
                                                            e.target.value,
                                                    })
                                                }
                                                placeholder="e.g. 10"
                                            />
                                            <FieldError
                                                message={
                                                    errors[
                                                        `culturals.${index}.max_slots`
                                                    ]
                                                }
                                            />
                                        </div>
                                    </div>

                                    {/* Row 2: Venue & Schedule (Date & Time Picker aligned with Venue input) */}
                                    <div className="grid items-start gap-4 sm:grid-cols-2">
                                        <VenueSelect
                                            id={`custom-cat-venue-${index}`}
                                            label="Category Venue (Optional)"
                                            value={category.venue}
                                            onChange={(value) =>
                                                updateCategory(index, {
                                                    venue: value,
                                                })
                                            }
                                            venues={venues}
                                            placeholder="Select or type venue"
                                            error={
                                                errors[
                                                    `culturals.${index}.venue`
                                                ]
                                            }
                                        />

                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor={`custom-cat-schedule-${index}`}
                                            >
                                                Schedule / Date &amp; Time
                                                (Optional)
                                            </Label>
                                            <DateTimePicker
                                                id={`custom-cat-schedule-${index}`}
                                                value={category.schedule ?? ''}
                                                onChange={(value) =>
                                                    updateCategory(index, {
                                                        schedule: value,
                                                    })
                                                }
                                                minDateTime={
                                                    minScheduleDateTime
                                                }
                                                maxDateTime={
                                                    maxScheduleDateTime
                                                }
                                                placeholder="Select category date & time"
                                            />
                                            <p className="text-[11px] text-muted-foreground">
                                                Defaults to present date &amp;
                                                time
                                            </p>
                                            <FieldError
                                                message={
                                                    errors[
                                                        `culturals.${index}.schedule`
                                                    ]
                                                }
                                            />
                                        </div>
                                    </div>

                                    {/* Row 3: Rules & Guidelines */}
                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor={`custom-cat-rules-${index}`}
                                            className="flex items-center gap-1.5 text-xs font-semibold"
                                        >
                                            <FileText className="h-3.5 w-3.5 text-primary" />
                                            Rules &amp; Guidelines{' '}
                                            <span className="text-destructive">
                                                *
                                            </span>
                                        </Label>
                                        <Textarea
                                            id={`custom-cat-rules-${index}`}
                                            name={`culturals.${index}.rules_guidelines`}
                                            rows={4}
                                            value={
                                                category.rules_guidelines ?? ''
                                            }
                                            onChange={(e) =>
                                                updateCategory(index, {
                                                    rules_guidelines:
                                                        e.target.value,
                                                })
                                            }
                                            placeholder="Specify the mechanics, allowed tools/languages, time limits, submission instructions, and disqualifications for this category..."
                                            maxLength={10000}
                                        />
                                        <FieldError
                                            message={
                                                errors[
                                                    `culturals.${index}.rules_guidelines`
                                                ]
                                            }
                                        />
                                    </div>

                                    {/* Row 4: Rubrics / Judging Criteria */}
                                    <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-4">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <Scale className="h-4 w-4 text-primary" />
                                                <span className="text-xs font-semibold text-foreground">
                                                    Rubrics &amp; Judging
                                                    Criteria{' '}
                                                    <span className="text-destructive">
                                                        *
                                                    </span>
                                                </span>
                                                <Badge
                                                    variant={
                                                        totalWeight === 100
                                                            ? 'secondary'
                                                            : 'outline'
                                                    }
                                                    className="text-[10px]"
                                                >
                                                    Total: {totalWeight} pts
                                                </Badge>
                                            </div>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() =>
                                                    addRubricCriterion(index)
                                                }
                                                className="h-7 gap-1 text-xs"
                                            >
                                                <Plus className="h-3 w-3" />
                                                Add Criterion
                                            </Button>
                                        </div>

                                        <FieldError
                                            message={
                                                errors[
                                                    `culturals.${index}.rubrics`
                                                ]
                                            }
                                        />

                                        <div className="space-y-2">
                                            {rubrics.map((rubric, rIdx) => (
                                                <div
                                                    key={rIdx}
                                                    className="grid grid-cols-1 items-start gap-2 sm:grid-cols-12"
                                                >
                                                    <div className="sm:col-span-8">
                                                        <Input
                                                            name={`culturals.${index}.rubrics.${rIdx}.name`}
                                                            value={rubric.name}
                                                            onChange={(e) =>
                                                                updateRubricCriterion(
                                                                    index,
                                                                    rIdx,
                                                                    {
                                                                        name: e
                                                                            .target
                                                                            .value,
                                                                    },
                                                                )
                                                            }
                                                            placeholder="Criterion name (e.g. Functionality, Code Quality, Security)"
                                                            className="h-8 text-xs"
                                                            maxLength={255}
                                                        />
                                                        <FieldError
                                                            message={
                                                                errors[
                                                                    `culturals.${index}.rubrics.${rIdx}.name`
                                                                ]
                                                            }
                                                        />
                                                    </div>
                                                    <div className="flex items-center gap-2 sm:col-span-4">
                                                        <div className="relative flex-1">
                                                            <Input
                                                                type="number"
                                                                min={1}
                                                                max={100}
                                                                step="1"
                                                                value={
                                                                    rubric.weight
                                                                }
                                                                onChange={(e) =>
                                                                    updateRubricCriterion(
                                                                        index,
                                                                        rIdx,
                                                                        {
                                                                            weight: e
                                                                                .target
                                                                                .value,
                                                                        },
                                                                    )
                                                                }
                                                                placeholder="Weight"
                                                                className="h-8 pr-8 text-xs"
                                                            />
                                                            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[10px] text-muted-foreground">
                                                                pts
                                                            </span>
                                                        </div>
                                                        {rubrics.length > 1 && (
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() =>
                                                                    removeRubricCriterion(
                                                                        index,
                                                                        rIdx,
                                                                    )
                                                                }
                                                                className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                                                title="Remove criterion"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                    <div className="sm:col-span-12">
                                                        <FieldError
                                                            message={
                                                                errors[
                                                                    `culturals.${index}.rubrics.${rIdx}.weight`
                                                                ]
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {data.culturals.length > 1 && (
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => addCategory()}
                    className="w-full cursor-pointer border-dashed py-4 text-xs font-medium text-muted-foreground hover:border-primary/50 hover:text-primary"
                >
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Add another category
                </Button>
            )}
        </div>
    );
}
