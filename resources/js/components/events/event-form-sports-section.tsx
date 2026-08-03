import { Plus, Trash2 } from 'lucide-react';

import { VenueSelect } from '@/components/events/venue-select';
import { Button } from '@/components/ui/button';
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
    createEmptySportEntry,
    type EventFormData,
    type EventFormSportEntry,
} from '@/lib/event-form-sections';

interface EventFormSportsSectionProps {
    data: EventFormData;
    setData: (key: keyof EventFormData, value: EventFormData[keyof EventFormData]) => void;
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
    const updateSport = (index: number, patch: Partial<EventFormSportEntry>) => {
        setData(
            'sports',
            data.sports.map((sport, i) => (i === index ? { ...sport, ...patch } : sport)),
        );
    };

    const addSport = () => {
        const used = new Set(data.sports.map((sport) => sport.sport_type));
        const nextType = sportTypes.find((type) => !used.has(type)) ?? sportTypes[0] ?? '';
        setData('sports', [...data.sports, createEmptySportEntry(nextType)]);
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

    return (
        <div className="space-y-4 rounded-lg border border-sidebar-border p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                    <h3 className="text-sm font-semibold">Sports</h3>
                    <p className="text-xs text-muted-foreground">
                        Add each sport in this competition (e.g. Basketball, Volleyball). Each sport has its
                        own tournament management.
                    </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={addSport}>
                    <Plus className="mr-1 h-4 w-4" />
                    Add sport
                </Button>
            </div>

            <FieldError message={errors.sports} />

            <div className="space-y-4">
                {data.sports.map((sport, index) => (
                    <div
                        key={sport.id ?? `new-${index}`}
                        className="space-y-4 rounded-lg border border-sidebar-border/70 bg-muted/20 p-4"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium">Sport {index + 1}</p>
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
                                <Label htmlFor={`sport_type_${index}`}>Sport Type</Label>
                                <Select
                                    value={sport.sport_type}
                                    onValueChange={(value) => updateSport(index, { sport_type: value })}
                                >
                                    <SelectTrigger id={`sport_type_${index}`} className="w-full">
                                        <SelectValue placeholder="Select sport type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {sportTypes.map((sportType) => (
                                            <SelectItem key={sportType} value={sportType}>
                                                {sportType}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <FieldError message={errors[`sports.${index}.sport_type`]} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor={`sport_format_${index}`}>Format</Label>
                                <Select
                                    value={sport.format || 'team'}
                                    onValueChange={(value) =>
                                        updateSport(index, {
                                            format: value as EventFormSportEntry['format'],
                                        })
                                    }
                                >
                                    <SelectTrigger id={`sport_format_${index}`} className="w-full">
                                        <SelectValue placeholder="Select format" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="team">Team</SelectItem>
                                        <SelectItem value="individual">Individual</SelectItem>
                                    </SelectContent>
                                </Select>
                                <FieldError message={errors[`sports.${index}.format`]} />
                            </div>

                            <VenueSelect
                                id={`sport_venue_${index}`}
                                label="Sport Venue"
                                value={sport.sport_venue}
                                venues={venues}
                                onChange={(value) => updateSport(index, { sport_venue: value })}
                                error={errors[`sports.${index}.sport_venue`]}
                                placeholder="Select sport venue"
                                customPlaceholder="e.g. Court A"
                            />

                            <div className="grid gap-2">
                                <Label htmlFor={`bracket_format_${index}`}>Bracket Format</Label>
                                <Select
                                    value={sport.bracket_format || 'none'}
                                    onValueChange={(value) =>
                                        updateSport(index, {
                                            bracket_format: value === 'none' ? '' : value,
                                        })
                                    }
                                >
                                    <SelectTrigger id={`bracket_format_${index}`} className="w-full">
                                        <SelectValue placeholder="Select bracket format" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {bracketFormats.map((format) => (
                                            <SelectItem key={format} value={format}>
                                                {bracketFormatLabels[format] ?? format}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="grid gap-2 md:col-span-2">
                                <Label htmlFor={`sport_schedule_${index}`}>Schedule notes</Label>
                                <Textarea
                                    id={`sport_schedule_${index}`}
                                    value={sport.schedule}
                                    onChange={(e) => updateSport(index, { schedule: e.target.value })}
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
