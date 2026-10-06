import { AlertTriangle } from 'lucide-react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { OTHER_VENUE_VALUE, isCustomVenue, resolveVenueSelectValue } from '@/lib/venues';

interface VenueSelectProps {
    id: string;
    label: string;
    value: string;
    venues: string[];
    onChange: (value: string) => void;
    error?: string;
    conflictWarning?: string;
    placeholder?: string;
    customPlaceholder?: string;
}

function FieldError({ message }: { message?: string }) {
    if (!message) {
        return null;
    }

    return <p className="text-sm text-destructive">{message}</p>;
}

export function VenueSelect({
    id,
    label,
    value,
    venues,
    onChange,
    error,
    conflictWarning,
    placeholder = 'Select venue',
    customPlaceholder = 'Enter venue name',
}: VenueSelectProps) {
    const selectValue = resolveVenueSelectValue(value, venues);
    const showCustomInput = selectValue === OTHER_VENUE_VALUE || isCustomVenue(value, venues);

    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Select
                value={selectValue || undefined}
                onValueChange={(next) => {
                    if (next === OTHER_VENUE_VALUE) {
                        onChange(isCustomVenue(value, venues) ? value : '');
                        return;
                    }

                    onChange(next);
                }}
            >
                <SelectTrigger id={id} className="w-full">
                    <SelectValue placeholder={placeholder} />
                </SelectTrigger>
                <SelectContent>
                    {venues.map((venue) => (
                        <SelectItem key={venue} value={venue}>
                            {venue}
                        </SelectItem>
                    ))}
                    <SelectItem value={OTHER_VENUE_VALUE}>Other</SelectItem>
                </SelectContent>
            </Select>

            {showCustomInput && (
                <Input
                    id={`${id}_custom`}
                    value={value}
                    maxLength={255}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={customPlaceholder}
                />
            )}

            <FieldError message={error} />
            {conflictWarning && !error && (
                <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{conflictWarning}</span>
                </div>
            )}
        </div>
    );
}
