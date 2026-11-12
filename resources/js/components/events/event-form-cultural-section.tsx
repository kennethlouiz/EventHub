import {
    ChevronDown,
    ChevronsUpDown,
    MapPin,
    Plus,
    Search,
    Sparkles,
    Trash2,
} from 'lucide-react';
import { useState, useMemo } from 'react';
import { CulturalJudgingFields } from '@/components/competition/cultural-judging-fields';

import { VenueSelect } from '@/components/events/venue-select';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { createEmptyCulturalEntry } from '@/lib/event-form-sections';
import type {
    EventFormCulturalEntry,
    EventFormData,
} from '@/lib/event-form-sections';
import { cn } from '@/lib/utils';

interface EventFormCulturalSectionProps {
    data: EventFormData;
    setData: (
        key: keyof EventFormData,
        value: EventFormData[keyof EventFormData],
    ) => void;
    errors: Partial<Record<string, string>>;
    culturalTypes: string[];
    defaults?: Record<string, Partial<EventFormCulturalEntry>>;
    venues: string[];
}

function FieldError({ message }: { message?: string }) {
    if (!message) {
        return null;
    }

    return <p className="text-sm text-destructive">{message}</p>;
}

export function EventFormCulturalSection({
    data,
    setData,
    errors,
    culturalTypes,
    venues,
    defaults = {},
}: EventFormCulturalSectionProps) {
    // Start collapsed by default if there are more than 3 entries, otherwise start expanded
    const [expandedIndices, setExpandedIndices] = useState<Set<number>>(() => {
        if (data.culturals.length > 3) {
            return new Set<number>();
        }
        return new Set(data.culturals.map((_, i) => i));
    });
    const [searchQuery, setSearchQuery] = useState('');
    const [newlyAddedIndex, setNewlyAddedIndex] = useState<number | null>(null);

    const updateCultural = (
        index: number,
        patch: Partial<EventFormCulturalEntry>,
    ) => {
        setData(
            'culturals',
            data.culturals.map((cultural, i) =>
                i === index ? { ...cultural, ...patch } : cultural,
            ),
        );
    };

    const addCultural = () => {
        const used = new Set(
            data.culturals.map((cultural) => cultural.cultural_type),
        );
        const nextType =
            culturalTypes.find((type) => !used.has(type)) ??
            culturalTypes[0] ??
            '';
        const newIndex = data.culturals.length;

        setData('culturals', [
            ...data.culturals,
            { ...createEmptyCulturalEntry(nextType), ...defaults[nextType] },
        ]);
        setExpandedIndices((prev) => new Set([...prev, newIndex]));
        setNewlyAddedIndex(newIndex);

        // Smooth scroll directly to the newly added contest card
        setTimeout(() => {
            const el = document.getElementById(`cultural-item-${newIndex}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            setTimeout(() => setNewlyAddedIndex(null), 2500);
        }, 120);
    };

    const removeCultural = (index: number) => {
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

    const allExpanded =
        data.culturals.length > 0 &&
        data.culturals.every((_, i) => expandedIndices.has(i));

    const toggleAll = () => {
        if (allExpanded) {
            setExpandedIndices(new Set());
        } else {
            setExpandedIndices(new Set(data.culturals.map((_, i) => i)));
        }
    };

    const filteredCulturals = useMemo(() => {
        if (!searchQuery.trim()) {
            return data.culturals.map((cultural, originalIndex) => ({
                cultural,
                originalIndex,
            }));
        }
        const q = searchQuery.trim().toLowerCase();
        return data.culturals
            .map((cultural, originalIndex) => ({ cultural, originalIndex }))
            .filter(({ cultural, originalIndex }) => {
                const name = cultural.cultural_type.toLowerCase();
                const venue = (cultural.venue ?? '').toLowerCase();
                const indexStr = `cultural ${originalIndex + 1}`;
                return (
                    name.includes(q) ||
                    venue.includes(q) ||
                    indexStr.includes(q)
                );
            });
    }, [data.culturals, searchQuery]);

    const hasCulturalError = (index: number) => {
        return Object.keys(errors).some((key) =>
            key.startsWith(`culturals.${index}.`),
        );
    };

    return (
        <div className="space-y-4 rounded-xl border border-border p-4 shadow-2xs">
            {/* Header Toolbar */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                        <Sparkles className="size-4 text-purple-500" />
                        <h3 className="text-base font-semibold">
                            Cultural Contests ({data.culturals.length})
                        </h3>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Add each cultural contest in this competition (e.g.
                        Dance, Vocal Solo).
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {data.culturals.length > 1 && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={toggleAll}
                            className="h-8 cursor-pointer text-xs font-medium"
                        >
                            <ChevronsUpDown className="mr-1.5 size-3.5" />
                            {allExpanded ? 'Collapse All' : 'Expand All'}
                        </Button>
                    )}

                    <Button
                        type="button"
                        size="sm"
                        onClick={addCultural}
                        className="h-8 cursor-pointer text-xs font-semibold shadow-xs"
                    >
                        <Plus className="mr-1 size-3.5" />
                        Add cultural type
                    </Button>
                </div>
            </div>

            {/* Quick Filter Bar (when > 3 contests) */}
            {data.culturals.length > 3 && (
                <div className="relative">
                    <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search cultural contests by name or venue..."
                        className="h-8 pl-8 text-xs"
                    />
                    {searchQuery && (
                        <span className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] text-muted-foreground">
                            {filteredCulturals.length} of{' '}
                            {data.culturals.length}
                        </span>
                    )}
                </div>
            )}

            <FieldError message={errors.culturals} />

            {/* Contests List */}
            <div className="space-y-2.5">
                {filteredCulturals.map(({ cultural, originalIndex }) => {
                    const hasError = hasCulturalError(originalIndex);
                    const isExpanded =
                        expandedIndices.has(originalIndex) || hasError;
                    const isNewlyAdded = newlyAddedIndex === originalIndex;

                    return (
                        <div
                            key={cultural.id ?? `new-cultural-${originalIndex}`}
                            id={`cultural-item-${originalIndex}`}
                            className={cn(
                                'overflow-hidden rounded-xl border transition-all duration-200',
                                isExpanded
                                    ? 'border-border/80 bg-muted/20 shadow-2xs'
                                    : 'border-border/50 bg-card hover:border-border/80 hover:bg-muted/10',
                                isNewlyAdded &&
                                    'animate-pulse ring-2 ring-primary ring-offset-2',
                                hasError && 'border-destructive/70',
                            )}
                        >
                            {/* Interactive Header Bar */}
                            <div
                                onClick={() => toggleExpand(originalIndex)}
                                className="flex cursor-pointer items-center justify-between gap-3 p-3 select-none"
                            >
                                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                    <Badge
                                        variant="secondary"
                                        className="shrink-0 px-1.5 py-0.5 font-mono text-[10px] uppercase"
                                    >
                                        #{originalIndex + 1}
                                    </Badge>

                                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                                        <span className="truncate text-sm font-semibold text-foreground">
                                            {cultural.cultural_type || (
                                                <span className="text-muted-foreground italic">
                                                    Unselected Contest
                                                </span>
                                            )}
                                        </span>

                                        {cultural.venue && (
                                            <Badge
                                                variant="outline"
                                                className="flex shrink-0 items-center gap-1 border-border/60 text-[11px] font-normal text-muted-foreground"
                                            >
                                                <MapPin className="size-2.5 text-purple-500" />
                                                <span className="max-w-[160px] truncate">
                                                    {cultural.venue}
                                                </span>
                                            </Badge>
                                        )}

                                        {cultural.schedule && !isExpanded && (
                                            <span className="hidden max-w-[200px] truncate text-[11px] text-muted-foreground sm:inline">
                                                • {cultural.schedule}
                                            </span>
                                        )}

                                        {hasError && (
                                            <Badge
                                                variant="destructive"
                                                className="px-1.5 py-0 text-[10px]"
                                            >
                                                Has error
                                            </Badge>
                                        )}
                                    </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="size-7 cursor-pointer text-muted-foreground hover:text-destructive"
                                        disabled={data.culturals.length <= 1}
                                        title="Delete contest"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            removeCultural(originalIndex);
                                        }}
                                    >
                                        <Trash2 className="size-3.5" />
                                    </Button>

                                    <div className="p-1 text-muted-foreground">
                                        <ChevronDown
                                            className={cn(
                                                'size-4 transition-transform duration-200',
                                                isExpanded && 'rotate-180',
                                            )}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Collapsible Content Body */}
                            {isExpanded && (
                                <div className="space-y-4 border-t border-border/50 bg-background/50 p-4 pt-3">
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor={`cultural_type_${originalIndex}`}
                                            >
                                                Cultural Type
                                            </Label>
                                            <Select
                                                value={cultural.cultural_type}
                                                onValueChange={(value) =>
                                                    updateCultural(
                                                        originalIndex,
                                                        {
                                                            ...defaults[value],
                                                            cultural_type:
                                                                value,
                                                            id: cultural.id,
                                                        },
                                                    )
                                                }
                                            >
                                                <SelectTrigger
                                                    id={`cultural_type_${originalIndex}`}
                                                    className="w-full"
                                                >
                                                    <SelectValue placeholder="Select cultural type" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {(cultural.cultural_type &&
                                                    !culturalTypes.includes(
                                                        cultural.cultural_type,
                                                    )
                                                        ? [
                                                              cultural.cultural_type,
                                                              ...culturalTypes,
                                                          ]
                                                        : culturalTypes
                                                    ).map((culturalType) => (
                                                        <SelectItem
                                                            key={culturalType}
                                                            value={culturalType}
                                                        >
                                                            {culturalType}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <FieldError
                                                message={
                                                    errors[
                                                        `culturals.${originalIndex}.cultural_type`
                                                    ]
                                                }
                                            />
                                        </div>

                                        <VenueSelect
                                            id={`cultural_venue_${originalIndex}`}
                                            label="Venue"
                                            value={cultural.venue}
                                            venues={venues}
                                            onChange={(value) =>
                                                updateCultural(originalIndex, {
                                                    venue: value,
                                                })
                                            }
                                            error={
                                                errors[
                                                    `culturals.${originalIndex}.venue`
                                                ]
                                            }
                                            placeholder="Select venue"
                                            customPlaceholder="e.g. Main Auditorium Stage"
                                        />

                                        <div className="grid gap-2 md:col-span-2">
                                            <Label
                                                htmlFor={`cultural_schedule_${originalIndex}`}
                                            >
                                                Schedule notes
                                            </Label>
                                            <Textarea
                                                id={`cultural_schedule_${originalIndex}`}
                                                value={cultural.schedule}
                                                onChange={(e) =>
                                                    updateCultural(
                                                        originalIndex,
                                                        {
                                                            schedule:
                                                                e.target.value,
                                                        },
                                                    )
                                                }
                                                rows={2}
                                                placeholder="Optional schedule details for this contest"
                                            />
                                        </div>
                                    </div>
                                    {!data.competition_ruleset && (
                                        <CulturalJudgingFields
                                            category={cultural}
                                            prefix={
                                                'culturals.' + originalIndex
                                            }
                                            update={(patch) =>
                                                updateCultural(
                                                    originalIndex,
                                                    patch,
                                                )
                                            }
                                            quiz={
                                                defaults[cultural.cultural_type]
                                                    ?.uses_quiz_rounds
                                            }
                                            errors={errors}
                                        />
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Bottom Add Button for Ergonomics */}
            {data.culturals.length > 2 && (
                <Button
                    type="button"
                    variant="outline"
                    className="w-full cursor-pointer border-dashed py-4 text-xs font-medium text-muted-foreground hover:border-purple-500/50 hover:text-purple-600 dark:hover:text-purple-400"
                    onClick={addCultural}
                >
                    <Plus className="mr-1.5 size-3.5" />
                    Add another cultural contest
                </Button>
            )}
        </div>
    );
}
