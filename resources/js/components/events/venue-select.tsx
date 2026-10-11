import { AlertTriangle } from 'lucide-react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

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
    placeholder = 'Enter or select venue',
}: VenueSelectProps) {
    const listId = `${id}-presets`;

    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Input
                id={id}
                list={listId}
                value={value ?? ''}
                maxLength={255}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className={error ? 'border-destructive' : ''}
                autoComplete="off"
            />
            <datalist id={listId}>
                {venues.map((venue) => (
                    <option key={venue} value={venue} />
                ))}
            </datalist>

            {venues.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-xs text-muted-foreground">Presets:</span>
                    {venues.map((venue) => {
                        const isSelected = value === venue;
                        return (
                            <button
                                key={venue}
                                type="button"
                                onClick={() => onChange(isSelected ? '' : venue)}
                                className={cn(
                                    'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium transition-colors cursor-pointer',
                                    isSelected
                                        ? 'bg-primary text-primary-foreground shadow-xs'
                                        : 'bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground',
                                )}
                            >
                                {venue}
                            </button>
                        );
                    })}
                </div>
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
