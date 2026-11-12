import {
    ArrowDown,
    ArrowUp,
    ChevronDown,
    ChevronsUpDown,
    MapPin,
    Plus,
    Search,
    Trash2,
    Trophy,
} from 'lucide-react';
import { useState, useMemo } from 'react';
import { SwissSportFields } from '@/components/competition/swiss-sport-fields';

import { VenueSelect } from '@/components/events/venue-select';
import { Badge } from '@/components/ui/badge';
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
import { createEmptySportEntry } from '@/lib/event-form-sections';
import type {
    EventFormData,
    EventFormSportEntry,
} from '@/lib/event-form-sections';
import { defaultSwissSettings } from '@/lib/swiss';
import { cn } from '@/lib/utils';

const TIE_BREAKERS = [
    ['head_to_head', 'Head-to-head'],
    ['point_diff', 'Score difference'],
    ['points_for', 'Scores made'],
    ['wins', 'Wins'],
    ['organizer_decision', 'Organizer decision'],
] as const;

interface EventFormSportsSectionProps {
    data: EventFormData;
    setData: (
        key: keyof EventFormData,
        value: EventFormData[keyof EventFormData],
    ) => void;
    errors: Partial<Record<string, string>>;
    sportTypes: string[];
    bracketFormats: string[];
    bracketFormatLabels: Record<string, string>;
    venues: string[];
}

function FieldError({ message }: { message?: string }) {
    if (!message) {
        return null;
    }

    return <p className="text-sm text-destructive">{message}</p>;
}

export function EventFormSportsSection({
    data,
    setData,
    errors,
    sportTypes,
    bracketFormats,
    bracketFormatLabels,
    venues,
}: EventFormSportsSectionProps) {
    // Start collapsed by default if there are more than 3 entries, otherwise start expanded
    const [expandedIndices, setExpandedIndices] = useState<Set<number>>(() => {
        if (data.sports.length > 3) {
            return new Set<number>();
        }
        return new Set(data.sports.map((_, i) => i));
    });
    const [searchQuery, setSearchQuery] = useState('');
    const [newlyAddedIndex, setNewlyAddedIndex] = useState<number | null>(null);

    const updateSport = (
        index: number,
        patch: Partial<EventFormSportEntry>,
    ) => {
        setData(
            'sports',
            data.sports.map((sport, i) =>
                i === index ? { ...sport, ...patch } : sport,
            ),
        );
    };

    const addSport = () => {
        const newIndex = data.sports.length;
        setData('sports', [...data.sports, createEmptySportEntry()]);
        setExpandedIndices((prev) => new Set([...prev, newIndex]));
        setNewlyAddedIndex(newIndex);

        // Smooth scroll directly to newly added card
        setTimeout(() => {
            const el = document.getElementById(`sport-item-${newIndex}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            setTimeout(() => setNewlyAddedIndex(null), 2500);
        }, 120);
    };

    const removeSport = (index: number) => {
        if (data.sports.length <= 1) {
            return;
        }

        setData(
            'sports',
            data.sports.filter((_, i) => i !== index),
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
        data.sports.length > 0 &&
        data.sports.every((_, i) => expandedIndices.has(i));

    const toggleAll = () => {
        if (allExpanded) {
            setExpandedIndices(new Set());
        } else {
            setExpandedIndices(new Set(data.sports.map((_, i) => i)));
        }
    };

    const toggleTieBreaker = (
        index: number,
        tieBreaker: string,
        enabled: boolean,
    ) => {
        const current = data.sports[index].tie_breakers;

        if (!enabled) {
            updateSport(index, {
                tie_breakers: current.filter((item) => item !== tieBreaker),
            });

            return;
        }

        const organizerIndex = current.indexOf('organizer_decision');
        const next = [...current];

        if (tieBreaker === 'organizer_decision' || organizerIndex === -1) {
            next.push(tieBreaker);
        } else {
            next.splice(organizerIndex, 0, tieBreaker);
        }

        updateSport(index, { tie_breakers: next });
    };

    const moveTieBreaker = (
        index: number,
        tieBreakerIndex: number,
        direction: -1 | 1,
    ) => {
        const next = [...data.sports[index].tie_breakers];
        const destination = tieBreakerIndex + direction;

        if (
            destination < 0 ||
            destination >= next.length ||
            next[tieBreakerIndex] === 'organizer_decision' ||
            next[destination] === 'organizer_decision'
        ) {
            return;
        }

        [next[tieBreakerIndex], next[destination]] = [
            next[destination],
            next[tieBreakerIndex],
        ];
        updateSport(index, { tie_breakers: next });
    };

    const filteredSports = useMemo(() => {
        if (!searchQuery.trim()) {
            return data.sports.map((sport, originalIndex) => ({
                sport,
                originalIndex,
            }));
        }
        const q = searchQuery.trim().toLowerCase();
        return data.sports
            .map((sport, originalIndex) => ({ sport, originalIndex }))
            .filter(({ sport, originalIndex }) => {
                const name = (sport.sport_type || '').toLowerCase();
                const venue = (sport.sport_venue || '').toLowerCase();
                const format = (sport.format || '').toLowerCase();
                const bracket = (
                    bracketFormatLabels[sport.bracket_format] ||
                    sport.bracket_format ||
                    ''
                ).toLowerCase();
                const indexStr = `sport ${originalIndex + 1}`;
                return (
                    name.includes(q) ||
                    venue.includes(q) ||
                    format.includes(q) ||
                    bracket.includes(q) ||
                    indexStr.includes(q)
                );
            });
    }, [data.sports, searchQuery, bracketFormatLabels]);

    const hasSportError = (index: number) => {
        return Object.keys(errors).some((key) =>
            key.startsWith(`sports.${index}.`),
        );
    };

    return (
        <div className="space-y-4 rounded-xl border border-border p-4 shadow-2xs">
            {/* Header Toolbar */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                        <Trophy className="size-4 text-blue-500" />
                        <h3 className="text-base font-semibold">
                            Sports ({data.sports.length})
                        </h3>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Add each sport in this competition (e.g. Basketball,
                        Volleyball). Each sport has its own tournament
                        management.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {data.sports.length > 1 && (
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
                        onClick={addSport}
                        className="h-8 cursor-pointer text-xs font-semibold shadow-xs"
                    >
                        <Plus className="mr-1 size-3.5" />
                        Add sport
                    </Button>
                </div>
            </div>

            {/* Quick Filter Bar (when > 3 sports) */}
            {data.sports.length > 3 && (
                <div className="relative">
                    <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search sports by name, format, or venue..."
                        className="h-8 pl-8 text-xs"
                    />
                    {searchQuery && (
                        <span className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] text-muted-foreground">
                            {filteredSports.length} of {data.sports.length}
                        </span>
                    )}
                </div>
            )}

            <FieldError message={errors.sports} />

            {/* Sports Cards List */}
            <div className="space-y-2.5">
                {filteredSports.map(({ sport, originalIndex }) => {
                    const hasError = hasSportError(originalIndex);
                    const isExpanded =
                        expandedIndices.has(originalIndex) || hasError;
                    const isNewlyAdded = newlyAddedIndex === originalIndex;

                    return (
                        <div
                            key={sport.id ?? `new-${originalIndex}`}
                            id={`sport-item-${originalIndex}`}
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
                                            {sport.sport_type || (
                                                <span className="text-muted-foreground italic">
                                                    Unspecified Sport
                                                </span>
                                            )}
                                        </span>

                                        {sport.format && (
                                            <Badge
                                                variant="outline"
                                                className="shrink-0 border-border/60 text-[11px] font-normal text-muted-foreground capitalize"
                                            >
                                                {sport.format}
                                            </Badge>
                                        )}

                                        {sport.bracket_format &&
                                            sport.bracket_format !== 'none' && (
                                                <Badge
                                                    variant="outline"
                                                    className="shrink-0 border-blue-500/30 text-[11px] font-normal text-blue-600 dark:text-blue-400"
                                                >
                                                    {bracketFormatLabels[
                                                        sport.bracket_format
                                                    ] ?? sport.bracket_format}
                                                </Badge>
                                            )}

                                        {sport.sport_venue && (
                                            <Badge
                                                variant="outline"
                                                className="flex shrink-0 items-center gap-1 border-border/60 text-[11px] font-normal text-muted-foreground"
                                            >
                                                <MapPin className="size-2.5 text-blue-500" />
                                                <span className="max-w-[160px] truncate">
                                                    {sport.sport_venue}
                                                </span>
                                            </Badge>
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
                                        disabled={data.sports.length <= 1}
                                        title="Delete sport"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            removeSport(originalIndex);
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
                            {isExpanded &&
                                (sport.bracket_format === 'swiss' ? (
                                    <SwissSportFields
                                        sport={sport}
                                        index={originalIndex}
                                        update={(patch) =>
                                            updateSport(originalIndex, patch)
                                        }
                                        venues={venues}
                                        errors={errors}
                                    />
                                ) : (
                                    <div className="space-y-4 border-t border-border/50 bg-background/50 p-4 pt-3">
                                        <div className="grid gap-4 md:grid-cols-2">
                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor={`sport_type_${originalIndex}`}
                                                >
                                                    Sport Type
                                                </Label>
                                                <Select
                                                    value={sport.sport_type}
                                                    onValueChange={(value) =>
                                                        updateSport(
                                                            originalIndex,
                                                            {
                                                                sport_type:
                                                                    value,
                                                                ...(value ===
                                                                'Chess (Open)'
                                                                    ? {
                                                                          format: 'individual',
                                                                          bracket_format:
                                                                              'round_robin',
                                                                      }
                                                                    : {}),
                                                            },
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id={`sport_type_${originalIndex}`}
                                                        className="w-full"
                                                    >
                                                        <SelectValue placeholder="Select sport type" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {(sport.sport_type &&
                                                        !sportTypes.includes(
                                                            sport.sport_type,
                                                        )
                                                            ? [
                                                                  sport.sport_type,
                                                                  ...sportTypes,
                                                              ]
                                                            : sportTypes
                                                        ).map((sportType) => (
                                                            <SelectItem
                                                                key={sportType}
                                                                value={
                                                                    sportType
                                                                }
                                                            >
                                                                {sportType}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <FieldError
                                                    message={
                                                        errors[
                                                            `sports.${originalIndex}.sport_type`
                                                        ]
                                                    }
                                                />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor={`sport_format_${originalIndex}`}
                                                >
                                                    Format
                                                </Label>
                                                <Select
                                                    value={
                                                        sport.format || 'team'
                                                    }
                                                    onValueChange={(value) =>
                                                        updateSport(
                                                            originalIndex,
                                                            {
                                                                format: value as EventFormSportEntry['format'],
                                                            },
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id={`sport_format_${originalIndex}`}
                                                        className="w-full"
                                                    >
                                                        <SelectValue placeholder="Select format" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="team">
                                                            Team
                                                        </SelectItem>
                                                        <SelectItem value="individual">
                                                            Individual
                                                        </SelectItem>
                                                    </SelectContent>
                                                </Select>
                                                <FieldError
                                                    message={
                                                        errors[
                                                            `sports.${originalIndex}.format`
                                                        ]
                                                    }
                                                />
                                            </div>

                                            <VenueSelect
                                                id={`sport_venue_${originalIndex}`}
                                                label="Sport Venue"
                                                value={sport.sport_venue}
                                                venues={venues}
                                                onChange={(value) =>
                                                    updateSport(originalIndex, {
                                                        sport_venue: value,
                                                    })
                                                }
                                                error={
                                                    errors[
                                                        `sports.${originalIndex}.sport_venue`
                                                    ]
                                                }
                                                placeholder="Select sport venue"
                                                customPlaceholder="e.g. Court A"
                                            />

                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor={`bracket_format_${originalIndex}`}
                                                >
                                                    Bracket Format
                                                </Label>
                                                <Select
                                                    value={
                                                        sport.bracket_format ||
                                                        'none'
                                                    }
                                                    onValueChange={(value) =>
                                                        updateSport(
                                                            originalIndex,
                                                            {
                                                                ...(value ===
                                                                'swiss'
                                                                    ? {
                                                                          format: 'individual',
                                                                          swiss:
                                                                              sport.swiss ??
                                                                              defaultSwissSettings(),
                                                                      }
                                                                    : {}),
                                                                bracket_format:
                                                                    value ===
                                                                    'none'
                                                                        ? ''
                                                                        : value,
                                                                playoff_format:
                                                                    value ===
                                                                    'round_robin'
                                                                        ? sport.playoff_format
                                                                        : 'none',
                                                                playoff_qualifiers:
                                                                    value ===
                                                                    'round_robin'
                                                                        ? sport.playoff_qualifiers
                                                                        : '',
                                                            },
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id={`bracket_format_${originalIndex}`}
                                                        className="w-full"
                                                    >
                                                        <SelectValue placeholder="Select bracket format" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {[
                                                            ...bracketFormats,
                                                            ...(!data.competition_ruleset &&
                                                            sport.sport_type
                                                                .toLowerCase()
                                                                .includes(
                                                                    'chess',
                                                                )
                                                                ? ['swiss']
                                                                : []),
                                                        ].map((format) => (
                                                            <SelectItem
                                                                key={format}
                                                                value={format}
                                                            >
                                                                {bracketFormatLabels[
                                                                    format
                                                                ] ??
                                                                    (format ===
                                                                    'swiss'
                                                                        ? 'Swiss (Campus Swiss)'
                                                                        : format)}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            {sport.bracket_format ===
                                                'single_elimination' && (
                                                <div className="grid gap-3 rounded-md border p-3 md:col-span-2">
                                                    <div className="flex items-start gap-3">
                                                        <Checkbox
                                                            id={`has_third_place_match_${originalIndex}`}
                                                            checked={
                                                                sport.has_third_place_match
                                                            }
                                                            onCheckedChange={(
                                                                checked,
                                                            ) =>
                                                                updateSport(
                                                                    originalIndex,
                                                                    {
                                                                        has_third_place_match:
                                                                            checked ===
                                                                            true,
                                                                    },
                                                                )
                                                            }
                                                        />
                                                        <div className="grid gap-1">
                                                            <Label
                                                                htmlFor={`has_third_place_match_${originalIndex}`}
                                                                className="cursor-pointer font-semibold"
                                                            >
                                                                Include 3rd
                                                                Place Match
                                                                (Bronze Medal
                                                                Match)
                                                            </Label>
                                                            <p className="text-xs text-muted-foreground">
                                                                Adds a match
                                                                between
                                                                semi-final
                                                                losers to
                                                                determine 3rd
                                                                place.
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {sport.bracket_format ===
                                                'round_robin' && (
                                                <>
                                                    <div className="grid gap-2 md:col-span-2">
                                                        <Label>
                                                            Standings points
                                                        </Label>
                                                        <div className="grid grid-cols-3 gap-3">
                                                            {(
                                                                [
                                                                    [
                                                                        'win_points',
                                                                        'Win',
                                                                    ],
                                                                    [
                                                                        'draw_points',
                                                                        'Draw',
                                                                    ],
                                                                    [
                                                                        'loss_points',
                                                                        'Loss',
                                                                    ],
                                                                ] as const
                                                            ).map(
                                                                ([
                                                                    field,
                                                                    label,
                                                                ]) => (
                                                                    <div
                                                                        key={
                                                                            field
                                                                        }
                                                                        className="grid gap-1"
                                                                    >
                                                                        <Label
                                                                            htmlFor={`${field}_${originalIndex}`}
                                                                            className="text-xs text-muted-foreground"
                                                                        >
                                                                            {
                                                                                label
                                                                            }
                                                                        </Label>
                                                                        <Input
                                                                            id={`${field}_${originalIndex}`}
                                                                            type="number"
                                                                            min="0"
                                                                            max="100"
                                                                            value={
                                                                                sport[
                                                                                    field
                                                                                ]
                                                                            }
                                                                            onChange={(
                                                                                event,
                                                                            ) =>
                                                                                updateSport(
                                                                                    originalIndex,
                                                                                    {
                                                                                        [field]:
                                                                                            event
                                                                                                .target
                                                                                                .value,
                                                                                    },
                                                                                )
                                                                            }
                                                                        />
                                                                    </div>
                                                                ),
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-muted-foreground">
                                                            Used for round-robin
                                                            standings. Defaults
                                                            to 3 / 1 / 0.
                                                        </p>
                                                    </div>

                                                    <div className="grid gap-3 rounded-md border p-3 md:col-span-2">
                                                        <div>
                                                            <Label>
                                                                Standings
                                                                tie-breakers
                                                            </Label>
                                                            <p className="text-xs text-muted-foreground">
                                                                Select and order
                                                                the rules used
                                                                after total
                                                                standings
                                                                points.
                                                                Organizer
                                                                decision must
                                                                remain last.
                                                            </p>
                                                        </div>
                                                        <div className="grid gap-2 sm:grid-cols-2">
                                                            {TIE_BREAKERS.map(
                                                                ([
                                                                    value,
                                                                    label,
                                                                ]) => (
                                                                    <label
                                                                        key={
                                                                            value
                                                                        }
                                                                        className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
                                                                    >
                                                                        <Checkbox
                                                                            checked={sport.tie_breakers.includes(
                                                                                value,
                                                                            )}
                                                                            onCheckedChange={(
                                                                                checked,
                                                                            ) =>
                                                                                toggleTieBreaker(
                                                                                    originalIndex,
                                                                                    value,
                                                                                    checked ===
                                                                                        true,
                                                                                )
                                                                            }
                                                                        />
                                                                        {label}
                                                                    </label>
                                                                ),
                                                            )}
                                                        </div>
                                                        {sport.tie_breakers
                                                            .length > 0 && (
                                                            <div className="space-y-2">
                                                                {sport.tie_breakers.map(
                                                                    (
                                                                        tieBreaker,
                                                                        tieBreakerIndex,
                                                                    ) => (
                                                                        <div
                                                                            key={
                                                                                tieBreaker
                                                                            }
                                                                            className="flex items-center justify-between rounded-md bg-muted px-3 py-2 text-sm"
                                                                        >
                                                                            <span>
                                                                                {TIE_BREAKERS.find(
                                                                                    ([
                                                                                        value,
                                                                                    ]) =>
                                                                                        value ===
                                                                                        tieBreaker,
                                                                                )?.[1] ??
                                                                                    tieBreaker}
                                                                            </span>
                                                                            <div className="flex gap-1">
                                                                                <Button
                                                                                    type="button"
                                                                                    variant="ghost"
                                                                                    size="icon"
                                                                                    className="h-7 w-7"
                                                                                    disabled={
                                                                                        tieBreakerIndex ===
                                                                                            0 ||
                                                                                        tieBreaker ===
                                                                                            'organizer_decision'
                                                                                    }
                                                                                    onClick={() =>
                                                                                        moveTieBreaker(
                                                                                            originalIndex,
                                                                                            tieBreakerIndex,
                                                                                            -1,
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    <ArrowUp className="h-3.5 w-3.5" />
                                                                                </Button>
                                                                                <Button
                                                                                    type="button"
                                                                                    variant="ghost"
                                                                                    size="icon"
                                                                                    className="h-7 w-7"
                                                                                    disabled={
                                                                                        tieBreakerIndex ===
                                                                                            sport
                                                                                                .tie_breakers
                                                                                                .length -
                                                                                                1 ||
                                                                                        tieBreaker ===
                                                                                            'organizer_decision' ||
                                                                                        sport
                                                                                            .tie_breakers[
                                                                                            tieBreakerIndex +
                                                                                                1
                                                                                        ] ===
                                                                                            'organizer_decision'
                                                                                    }
                                                                                    onClick={() =>
                                                                                        moveTieBreaker(
                                                                                            originalIndex,
                                                                                            tieBreakerIndex,
                                                                                            1,
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                                                </Button>
                                                                            </div>
                                                                        </div>
                                                                    ),
                                                                )}
                                                            </div>
                                                        )}
                                                        <FieldError
                                                            message={
                                                                errors[
                                                                    `sports.${originalIndex}.tie_breakers`
                                                                ]
                                                            }
                                                        />
                                                    </div>
                                                </>
                                            )}

                                            <div className="grid gap-3 rounded-md border p-3 md:col-span-2">
                                                <div>
                                                    <Label>
                                                        Automatic match
                                                        scheduling
                                                    </Label>
                                                    <p className="text-xs text-muted-foreground">
                                                        Fixtures are allocated
                                                        within this daily window
                                                        while respecting
                                                        duration, rest,
                                                        participants, and
                                                        venues.
                                                    </p>
                                                </div>
                                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                                    <div className="grid gap-1">
                                                        <Label
                                                            htmlFor={`schedule_start_time_${originalIndex}`}
                                                            className="text-xs"
                                                        >
                                                            Daily start
                                                        </Label>
                                                        <Input
                                                            id={`schedule_start_time_${originalIndex}`}
                                                            type="time"
                                                            value={
                                                                sport.schedule_start_time
                                                            }
                                                            onChange={(event) =>
                                                                updateSport(
                                                                    originalIndex,
                                                                    {
                                                                        schedule_start_time:
                                                                            event
                                                                                .target
                                                                                .value,
                                                                    },
                                                                )
                                                            }
                                                        />
                                                    </div>
                                                    <div className="grid gap-1">
                                                        <Label
                                                            htmlFor={`schedule_end_time_${originalIndex}`}
                                                            className="text-xs"
                                                        >
                                                            Daily end
                                                        </Label>
                                                        <Input
                                                            id={`schedule_end_time_${originalIndex}`}
                                                            type="time"
                                                            value={
                                                                sport.schedule_end_time
                                                            }
                                                            onChange={(event) =>
                                                                updateSport(
                                                                    originalIndex,
                                                                    {
                                                                        schedule_end_time:
                                                                            event
                                                                                .target
                                                                                .value,
                                                                    },
                                                                )
                                                            }
                                                        />
                                                    </div>
                                                    <div className="grid gap-1">
                                                        <Label
                                                            htmlFor={`match_duration_${originalIndex}`}
                                                            className="text-xs"
                                                        >
                                                            Match minutes
                                                        </Label>
                                                        <Input
                                                            id={`match_duration_${originalIndex}`}
                                                            type="number"
                                                            min="15"
                                                            max="480"
                                                            value={
                                                                sport.match_duration_minutes
                                                            }
                                                            onChange={(event) =>
                                                                updateSport(
                                                                    originalIndex,
                                                                    {
                                                                        match_duration_minutes:
                                                                            event
                                                                                .target
                                                                                .value,
                                                                    },
                                                                )
                                                            }
                                                        />
                                                    </div>
                                                    <div className="grid gap-1">
                                                        <Label
                                                            htmlFor={`minimum_rest_${originalIndex}`}
                                                            className="text-xs"
                                                        >
                                                            Minimum rest
                                                        </Label>
                                                        <Input
                                                            id={`minimum_rest_${originalIndex}`}
                                                            type="number"
                                                            min="0"
                                                            max="1440"
                                                            value={
                                                                sport.minimum_rest_minutes
                                                            }
                                                            onChange={(event) =>
                                                                updateSport(
                                                                    originalIndex,
                                                                    {
                                                                        minimum_rest_minutes:
                                                                            event
                                                                                .target
                                                                                .value,
                                                                    },
                                                                )
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                                <div className="grid gap-2">
                                                    <Label className="text-xs">
                                                        Available venues
                                                    </Label>
                                                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                                        {venues.map((venue) => (
                                                            <label
                                                                key={venue}
                                                                className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
                                                            >
                                                                <Checkbox
                                                                    checked={sport.schedule_venues.includes(
                                                                        venue,
                                                                    )}
                                                                    onCheckedChange={(
                                                                        checked,
                                                                    ) =>
                                                                        updateSport(
                                                                            originalIndex,
                                                                            {
                                                                                schedule_venues:
                                                                                    checked ===
                                                                                    true
                                                                                        ? [
                                                                                              ...sport.schedule_venues,
                                                                                              venue,
                                                                                          ]
                                                                                        : sport.schedule_venues.filter(
                                                                                              (
                                                                                                  item,
                                                                                              ) =>
                                                                                                  item !==
                                                                                                  venue,
                                                                                          ),
                                                                            },
                                                                        )
                                                                    }
                                                                />
                                                                <span className="truncate">
                                                                    {venue}
                                                                </span>
                                                            </label>
                                                        ))}
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">
                                                        If none are selected,
                                                        the sport venue is used.
                                                    </p>
                                                </div>
                                            </div>

                                            {sport.bracket_format ===
                                                'round_robin' && (
                                                <>
                                                    <div className="grid gap-3 rounded-md border p-3">
                                                        <div className="flex items-start gap-3">
                                                            <Checkbox
                                                                id={`allow_draws_${originalIndex}`}
                                                                checked={
                                                                    sport.allow_draws
                                                                }
                                                                onCheckedChange={(
                                                                    checked,
                                                                ) =>
                                                                    updateSport(
                                                                        originalIndex,
                                                                        {
                                                                            allow_draws:
                                                                                checked ===
                                                                                true,
                                                                        },
                                                                    )
                                                                }
                                                            />
                                                            <div className="grid gap-1">
                                                                <Label
                                                                    htmlFor={`allow_draws_${originalIndex}`}
                                                                >
                                                                    Allow drawn
                                                                    games
                                                                </Label>
                                                                <p className="text-xs text-muted-foreground">
                                                                    When
                                                                    disabled,
                                                                    tied scores
                                                                    cannot
                                                                    finish a
                                                                    game.
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="grid gap-2">
                                                        <Label
                                                            htmlFor={`playoff_format_${originalIndex}`}
                                                        >
                                                            Playoffs after round
                                                            robin
                                                        </Label>
                                                        <Select
                                                            value={
                                                                sport.playoff_format ||
                                                                'none'
                                                            }
                                                            onValueChange={(
                                                                value,
                                                            ) =>
                                                                updateSport(
                                                                    originalIndex,
                                                                    {
                                                                        playoff_format:
                                                                            value,
                                                                        playoff_qualifiers:
                                                                            value ===
                                                                            'none'
                                                                                ? ''
                                                                                : sport.playoff_qualifiers ||
                                                                                  '4',
                                                                    },
                                                                )
                                                            }
                                                        >
                                                            <SelectTrigger
                                                                id={`playoff_format_${originalIndex}`}
                                                                className="w-full"
                                                            >
                                                                <SelectValue />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="none">
                                                                    No playoffs
                                                                </SelectItem>
                                                                <SelectItem value="single_elimination">
                                                                    Single
                                                                    Elimination
                                                                </SelectItem>
                                                                <SelectItem value="double_elimination">
                                                                    Double
                                                                    Elimination
                                                                </SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                        <FieldError
                                                            message={
                                                                errors[
                                                                    `sports.${originalIndex}.playoff_format`
                                                                ]
                                                            }
                                                        />
                                                    </div>

                                                    {sport.playoff_format !==
                                                        'none' && (
                                                        <div className="grid gap-2">
                                                            <Label
                                                                htmlFor={`playoff_qualifiers_${originalIndex}`}
                                                            >
                                                                Qualifying
                                                                participants
                                                            </Label>
                                                            <Select
                                                                value={
                                                                    sport.playoff_qualifiers ||
                                                                    '4'
                                                                }
                                                                onValueChange={(
                                                                    value,
                                                                ) =>
                                                                    updateSport(
                                                                        originalIndex,
                                                                        {
                                                                            playoff_qualifiers:
                                                                                value,
                                                                        },
                                                                    )
                                                                }
                                                            >
                                                                <SelectTrigger
                                                                    id={`playoff_qualifiers_${originalIndex}`}
                                                                    className="w-full"
                                                                >
                                                                    <SelectValue />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    {[
                                                                        2, 4, 8,
                                                                        16, 32,
                                                                        64,
                                                                    ].map(
                                                                        (
                                                                            count,
                                                                        ) => (
                                                                            <SelectItem
                                                                                key={
                                                                                    count
                                                                                }
                                                                                value={String(
                                                                                    count,
                                                                                )}
                                                                            >
                                                                                Top{' '}
                                                                                {
                                                                                    count
                                                                                }
                                                                            </SelectItem>
                                                                        ),
                                                                    )}
                                                                </SelectContent>
                                                            </Select>
                                                            <FieldError
                                                                message={
                                                                    errors[
                                                                        `sports.${originalIndex}.playoff_qualifiers`
                                                                    ]
                                                                }
                                                            />
                                                        </div>
                                                    )}
                                                </>
                                            )}

                                            <div className="grid gap-2 md:col-span-2">
                                                <Label
                                                    htmlFor={`sport_schedule_${originalIndex}`}
                                                >
                                                    Schedule notes
                                                </Label>
                                                <Textarea
                                                    id={`sport_schedule_${originalIndex}`}
                                                    value={sport.schedule}
                                                    onChange={(e) =>
                                                        updateSport(
                                                            originalIndex,
                                                            {
                                                                schedule:
                                                                    e.target
                                                                        .value,
                                                            },
                                                        )
                                                    }
                                                    rows={2}
                                                    placeholder="Optional schedule details for this sport"
                                                />
                                            </div>
                                        </div>
                                        {!data.competition_ruleset && (
                                            <div className="space-y-2">
                                                <Label
                                                    htmlFor={
                                                        'sports.' +
                                                        originalIndex +
                                                        '.rules_guidelines'
                                                    }
                                                >
                                                    Written rules
                                                </Label>
                                                <Textarea
                                                    id={
                                                        'sports.' +
                                                        originalIndex +
                                                        '.rules_guidelines'
                                                    }
                                                    name={
                                                        'sports.' +
                                                        originalIndex +
                                                        '.rules_guidelines'
                                                    }
                                                    value={
                                                        sport.rules_guidelines ??
                                                        ''
                                                    }
                                                    maxLength={10000}
                                                    rows={4}
                                                    onChange={(event) =>
                                                        updateSport(
                                                            originalIndex,
                                                            {
                                                                rules_guidelines:
                                                                    event.target
                                                                        .value,
                                                            },
                                                        )
                                                    }
                                                />
                                            </div>
                                        )}
                                    </div>
                                ))}
                        </div>
                    );
                })}
            </div>

            {/* Bottom Add Button for Ergonomics */}
            {data.sports.length > 2 && (
                <Button
                    type="button"
                    variant="outline"
                    className="w-full cursor-pointer border-dashed py-4 text-xs font-medium text-muted-foreground hover:border-blue-500/50 hover:text-blue-600 dark:hover:text-blue-400"
                    onClick={addSport}
                >
                    <Plus className="mr-1.5 size-3.5" />
                    Add another sport
                </Button>
            )}
        </div>
    );
}
