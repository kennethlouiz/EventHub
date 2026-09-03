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
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={customPlaceholder}
                />
            )}

            <FieldError message={error} />
        </div>
    );
}
