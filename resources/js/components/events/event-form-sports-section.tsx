import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

import { VenueSelect } from '@/components/events/venue-select';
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
        setData('sports', [...data.sports, createEmptySportEntry()]);
    };

    const removeSport = (index: number) => {
        if (data.sports.length <= 1) {
            return;
        }

        setData(
            'sports',
            data.sports.filter((_, i) => i !== index),
        );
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

    return (
        <div className="space-y-4 rounded-lg border border-border p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                    <h3 className="text-sm font-semibold">Sports</h3>
                    <p className="text-xs text-muted-foreground">
                        Add each sport in this competition (e.g. Basketball,
                        Volleyball). Each sport has its own tournament
                        management.
                    </p>
                </div>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addSport}
                >
                    <Plus className="mr-1 h-4 w-4" />
                    Add sport
                </Button>
            </div>

            <FieldError message={errors.sports} />

            <div className="space-y-4">
                {data.sports.map((sport, index) => (
                    <div
                        key={sport.id ?? `new-${index}`}
                        className="space-y-4 rounded-lg border border-border/70 bg-muted/20 p-4"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium">
                                Sport {index + 1}
                            </p>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="text-destructive"
                                disabled={data.sports.length <= 1}
                                onClick={() => removeSport(index)}
                            >
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </div>

                        <div className="grid gap-4 md:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor={`sport_type_${index}`}>
                                    Sport Type
                                </Label>
                                <Select
                                    value={sport.sport_type}
                                    onValueChange={(value) =>
                                        updateSport(index, {
                                            sport_type: value,
                                        })
                                    }
                                >
                                    <SelectTrigger
                                        id={`sport_type_${index}`}
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Select sport type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(sport.sport_type && !sportTypes.includes(sport.sport_type)
                                            ? [sport.sport_type, ...sportTypes]
                                            : sportTypes
                                        ).map((sportType) => (
                                            <SelectItem
                                                key={sportType}
                                                value={sportType}
                                            >
                                                {sportType}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <FieldError
                                    message={
                                        errors[`sports.${index}.sport_type`]
                                    }
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor={`sport_format_${index}`}>
                                    Format
                                </Label>
                                <Select
                                    value={sport.format || 'team'}
                                    onValueChange={(value) =>
                                        updateSport(index, {
                                            format: value as EventFormSportEntry['format'],
                                        })
                                    }
                                >
                                    <SelectTrigger
                                        id={`sport_format_${index}`}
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
                                    message={errors[`sports.${index}.format`]}
                                />
                            </div>

                            <VenueSelect
                                id={`sport_venue_${index}`}
                                label="Sport Venue"
                                value={sport.sport_venue}
                                venues={venues}
                                onChange={(value) =>
                                    updateSport(index, { sport_venue: value })
                                }
                                error={errors[`sports.${index}.sport_venue`]}
                                placeholder="Select sport venue"
                                customPlaceholder="e.g. Court A"
                            />

                            <div className="grid gap-2">
                                <Label htmlFor={`bracket_format_${index}`}>
                                    Bracket Format
                                </Label>
                                <Select
                                    value={sport.bracket_format || 'none'}
                                    onValueChange={(value) =>
                                        updateSport(index, {
                                            bracket_format:
                                                value === 'none' ? '' : value,
                                            playoff_format:
                                                value === 'round_robin'
                                                    ? sport.playoff_format
                                                    : 'none',
                                            playoff_qualifiers:
                                                value === 'round_robin'
                                                    ? sport.playoff_qualifiers
                                                    : '',
                                        })
                                    }
                                >
                                    <SelectTrigger
                                        id={`bracket_format_${index}`}
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Select bracket format" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {bracketFormats.map((format) => (
                                            <SelectItem
                                                key={format}
                                                value={format}
                                            >
                                                {bracketFormatLabels[format] ??
                                                    format}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {sport.bracket_format === 'single_elimination' && (
                                <div className="grid gap-3 rounded-md border p-3 md:col-span-2">
                                    <div className="flex items-start gap-3">
                                        <Checkbox
                                            id={`has_third_place_match_${index}`}
                                            checked={sport.has_third_place_match}
                                            onCheckedChange={(checked) =>
                                                updateSport(index, {
                                                    has_third_place_match:
                                                        checked === true,
                                                })
                                            }
                                        />
                                        <div className="grid gap-1">
                                            <Label
                                                htmlFor={`has_third_place_match_${index}`}
                                                className="cursor-pointer font-semibold"
                                            >
                                                Include 3rd Place Match (Bronze Medal Match)
                                            </Label>
                                            <p className="text-xs text-muted-foreground">
                                                Adds a match between semi-final losers to determine 3rd place.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {sport.bracket_format === 'round_robin' && (
                                <>
                                    <div className="grid gap-2 md:col-span-2">
                                        <Label>Standings points</Label>
                                        <div className="grid grid-cols-3 gap-3">
                                            {(
                                                [
                                                    ['win_points', 'Win'],
                                                    ['draw_points', 'Draw'],
                                                    ['loss_points', 'Loss'],
                                                ] as const
                                            ).map(([field, label]) => (
                                                <div key={field} className="grid gap-1">
                                                    <Label
                                                        htmlFor={`${field}_${index}`}
                                                        className="text-xs text-muted-foreground"
                                                    >
                                                        {label}
                                                    </Label>
                                                    <Input
                                                        id={`${field}_${index}`}
                                                        type="number"
                                                        min="0"
                                                        max="100"
                                                        value={sport[field]}
                                                        onChange={(event) =>
                                                            updateSport(index, {
                                                                [field]:
                                                                    event.target.value,
                                                            })
                                                        }
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            Used for round-robin standings. Defaults to
                                            3 / 1 / 0.
                                        </p>
                                    </div>

                                    <div className="grid gap-3 rounded-md border p-3 md:col-span-2">
                                        <div>
                                            <Label>Standings tie-breakers</Label>
                                            <p className="text-xs text-muted-foreground">
                                                Select and order the rules used after
                                                total standings points. Organizer
                                                decision must remain last.
                                            </p>
                                        </div>
                                        <div className="grid gap-2 sm:grid-cols-2">
                                            {TIE_BREAKERS.map(([value, label]) => (
                                                <label
                                                    key={value}
                                                    className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
                                                >
                                                    <Checkbox
                                                        checked={sport.tie_breakers.includes(
                                                            value,
                                                        )}
                                                        onCheckedChange={(checked) =>
                                                            toggleTieBreaker(
                                                                index,
                                                                value,
                                                                checked === true,
                                                            )
                                                        }
                                                    />
                                                    {label}
                                                </label>
                                            ))}
                                        </div>
                                        {sport.tie_breakers.length > 0 && (
                                            <div className="space-y-2">
                                                {sport.tie_breakers.map(
                                                    (tieBreaker, tieBreakerIndex) => (
                                                        <div
                                                            key={tieBreaker}
                                                            className="flex items-center justify-between rounded-md bg-muted px-3 py-2 text-sm"
                                                        >
                                                            <span>
                                                                {TIE_BREAKERS.find(
                                                                    ([value]) =>
                                                                        value ===
                                                                        tieBreaker,
                                                                )?.[1] ?? tieBreaker}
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
                                                                            index,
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
                                                                            index,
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
                                                errors[`sports.${index}.tie_breakers`]
                                            }
                                        />
                                    </div>
                                </>
                            )}

                            <div className="grid gap-3 rounded-md border p-3 md:col-span-2">
                                <div>
                                    <Label>Automatic match scheduling</Label>
                                    <p className="text-xs text-muted-foreground">
                                        Fixtures are allocated within this daily
                                        window while respecting duration, rest,
                                        participants, and venues.
                                    </p>
                                </div>
                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                    <div className="grid gap-1">
                                        <Label
                                            htmlFor={`schedule_start_time_${index}`}
                                            className="text-xs"
                                        >
                                            Daily start
                                        </Label>
                                        <Input
                                            id={`schedule_start_time_${index}`}
                                            type="time"
                                            value={sport.schedule_start_time}
                                            onChange={(event) =>
                                                updateSport(index, {
                                                    schedule_start_time:
                                                        event.target.value,
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-1">
                                        <Label
                                            htmlFor={`schedule_end_time_${index}`}
                                            className="text-xs"
                                        >
                                            Daily end
                                        </Label>
                                        <Input
                                            id={`schedule_end_time_${index}`}
                                            type="time"
                                            value={sport.schedule_end_time}
                                            onChange={(event) =>
                                                updateSport(index, {
                                                    schedule_end_time:
                                                        event.target.value,
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-1">
                                        <Label
                                            htmlFor={`match_duration_${index}`}
                                            className="text-xs"
                                        >
                                            Match minutes
                                        </Label>
                                        <Input
                                            id={`match_duration_${index}`}
                                            type="number"
                                            min="15"
                                            max="480"
                                            value={sport.match_duration_minutes}
                                            onChange={(event) =>
                                                updateSport(index, {
                                                    match_duration_minutes:
                                                        event.target.value,
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-1">
                                        <Label
                                            htmlFor={`minimum_rest_${index}`}
                                            className="text-xs"
                                        >
                                            Minimum rest
                                        </Label>
                                        <Input
                                            id={`minimum_rest_${index}`}
                                            type="number"
                                            min="0"
                                            max="1440"
                                            value={sport.minimum_rest_minutes}
                                            onChange={(event) =>
                                                updateSport(index, {
                                                    minimum_rest_minutes:
                                                        event.target.value,
                                                })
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
                                                        updateSport(index, {
                                                            schedule_venues:
                                                                checked === true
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
                                                        })
                                                    }
                                                />
                                                <span className="truncate">
                                                    {venue}
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        If none are selected, the sport venue is
                                        used.
                                    </p>
                                </div>
                            </div>

                            {sport.bracket_format === 'round_robin' && (
                                <>
                                    <div className="grid gap-3 rounded-md border p-3">
                                        <div className="flex items-start gap-3">
                                            <Checkbox
                                                id={`allow_draws_${index}`}
                                                checked={sport.allow_draws}
                                                onCheckedChange={(checked) =>
                                                    updateSport(index, {
                                                        allow_draws:
                                                            checked === true,
                                                    })
                                                }
                                            />
                                            <div className="grid gap-1">
                                                <Label
                                                    htmlFor={`allow_draws_${index}`}
                                                >
                                                    Allow drawn games
                                                </Label>
                                                <p className="text-xs text-muted-foreground">
                                                    When disabled, tied scores
                                                    cannot finish a game.
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor={`playoff_format_${index}`}
                                        >
                                            Playoffs after round robin
                                        </Label>
                                        <Select
                                            value={
                                                sport.playoff_format || 'none'
                                            }
                                            onValueChange={(value) =>
                                                updateSport(index, {
                                                    playoff_format: value,
                                                    playoff_qualifiers:
                                                        value === 'none'
                                                            ? ''
                                                            : sport.playoff_qualifiers ||
                                                              '4',
                                                })
                                            }
                                        >
                                            <SelectTrigger
                                                id={`playoff_format_${index}`}
                                                className="w-full"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="none">
                                                    No playoffs
                                                </SelectItem>
                                                <SelectItem value="single_elimination">
                                                    Single Elimination
                                                </SelectItem>
                                                <SelectItem value="double_elimination">
                                                    Double Elimination
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FieldError
                                            message={
                                                errors[
                                                    `sports.${index}.playoff_format`
                                                ]
                                            }
                                        />
                                    </div>

                                    {sport.playoff_format !== 'none' && (
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor={`playoff_qualifiers_${index}`}
                                            >
                                                Qualifying participants
                                            </Label>
                                            <Select
                                                value={
                                                    sport.playoff_qualifiers ||
                                                    '4'
                                                }
                                                onValueChange={(value) =>
                                                    updateSport(index, {
                                                        playoff_qualifiers:
                                                            value,
                                                    })
                                                }
                                            >
                                                <SelectTrigger
                                                    id={`playoff_qualifiers_${index}`}
                                                    className="w-full"
                                                >
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {[2, 4, 8, 16, 32, 64].map(
                                                        (count) => (
                                                            <SelectItem
                                                                key={count}
                                                                value={String(
                                                                    count,
                                                                )}
                                                            >
                                                                Top {count}
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <FieldError
                                                message={
                                                    errors[
                                                        `sports.${index}.playoff_qualifiers`
                                                    ]
                                                }
                                            />
                                        </div>
                                    )}
                                </>
                            )}

                            <div className="grid gap-2 md:col-span-2">
                                <Label htmlFor={`sport_schedule_${index}`}>
                                    Schedule notes
                                </Label>
                                <Textarea
                                    id={`sport_schedule_${index}`}
                                    value={sport.schedule}
                                    onChange={(e) =>
                                        updateSport(index, {
                                            schedule: e.target.value,
                                        })
                                    }
                                    rows={2}
                                    placeholder="Optional schedule details for this sport"
                                />
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
