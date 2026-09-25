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
    createEmptyCulturalEntry
    
    
} from '@/lib/event-form-sections';
import type {EventFormCulturalEntry, EventFormData} from '@/lib/event-form-sections';

interface EventFormCulturalSectionProps {
    data: EventFormData;
    setData: (key: keyof EventFormData, value: EventFormData[keyof EventFormData]) => void;
    errors: Partial<Record<string, string>>;
    culturalTypes: string[];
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
}: EventFormCulturalSectionProps) {
    const updateCultural = (index: number, patch: Partial<EventFormCulturalEntry>) => {
        setData(
            'culturals',
            data.culturals.map((cultural, i) => (i === index ? { ...cultural, ...patch } : cultural)),
        );
    };

    const addCultural = () => {
        const used = new Set(data.culturals.map((cultural) => cultural.cultural_type));
        const nextType = culturalTypes.find((type) => !used.has(type)) ?? culturalTypes[0] ?? '';
        setData('culturals', [...data.culturals, createEmptyCulturalEntry(nextType)]);
    };

    const removeCultural = (index: number) => {
        if (data.culturals.length <= 1) {
            return;
        }

        setData(
            'culturals',
            data.culturals.filter((_, i) => i !== index),
        );
    };

    return (
        <div className="space-y-4 rounded-lg border border-border p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                    <h3 className="text-sm font-semibold">Cultural Contests</h3>
                    <p className="text-xs text-muted-foreground">
                        Add each cultural contest in this competition (e.g. Dance, Vocal Solo).
                    </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={addCultural}>
                    <Plus className="mr-1 h-4 w-4" />
                    Add cultural type
                </Button>
            </div>

            <FieldError message={errors.culturals} />

            <div className="space-y-4">
                {data.culturals.map((cultural, index) => (
                    <div
                        key={cultural.id ?? `new-cultural-${index}`}
                        className="space-y-4 rounded-lg border border-border/70 bg-muted/20 p-4"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium">Cultural {index + 1}</p>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="text-destructive"
                                disabled={data.culturals.length <= 1}
                                onClick={() => removeCultural(index)}
                            >
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </div>

                        <div className="grid gap-4 md:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor={`cultural_type_${index}`}>Cultural Type</Label>
                                <Select
                                    value={cultural.cultural_type}
                                    onValueChange={(value) =>
                                        updateCultural(index, { cultural_type: value })
                                    }
                                >
                                    <SelectTrigger id={`cultural_type_${index}`} className="w-full">
                                        <SelectValue placeholder="Select cultural type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(cultural.cultural_type && !culturalTypes.includes(cultural.cultural_type)
                                            ? [cultural.cultural_type, ...culturalTypes]
                                            : culturalTypes
                                        ).map((culturalType) => (
                                            <SelectItem key={culturalType} value={culturalType}>
                                                {culturalType}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <FieldError message={errors[`culturals.${index}.cultural_type`]} />
                            </div>

                            <VenueSelect
                                id={`cultural_venue_${index}`}
                                label="Venue"
                                value={cultural.venue}
                                venues={venues}
                                onChange={(value) => updateCultural(index, { venue: value })}
                                error={errors[`culturals.${index}.venue`]}
                                placeholder="Select venue"
                                customPlaceholder="e.g. Main Auditorium Stage"
                            />

                            <div className="grid gap-2 md:col-span-2">
                                <Label htmlFor={`cultural_schedule_${index}`}>Schedule notes</Label>
                                <Textarea
                                    id={`cultural_schedule_${index}`}
                                    value={cultural.schedule}
                                    onChange={(e) => updateCultural(index, { schedule: e.target.value })}
                                    rows={2}
                                    placeholder="Optional schedule details for this contest"
                                />
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
