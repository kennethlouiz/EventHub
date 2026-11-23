import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { EventFormData } from '@/lib/event-form-sections';

interface Props {
    data: EventFormData;
    setData: (
        key: keyof EventFormData,
        value: EventFormData[keyof EventFormData],
    ) => void;
    errors: Partial<Record<string, string>>;
    disabled?: boolean;
}

export function GamesStartDateField({
    data,
    setData,
    errors,
    disabled = false,
}: Props) {
    if (!['sports', 'sports_and_cultural'].includes(data.competition_kind))
        return null;

    return (
        <div className="space-y-2 rounded-xl border p-4 sm:p-5">
            <Label htmlFor="games_start_date">
                Games start date (optional)
            </Label>
            <Input
                id="games_start_date"
                type="date"
                className="sm:max-w-xs"
                value={data.games_start_date ?? ''}
                min={data.start_datetime?.slice(0, 10) || undefined}
                max={data.end_datetime?.slice(0, 10) || undefined}
                disabled={disabled}
                onChange={(event) =>
                    setData('games_start_date', event.target.value)
                }
                aria-invalid={!!errors.games_start_date}
                aria-describedby="games-start-help"
            />
            <p id="games-start-help" className="text-sm text-muted-foreground">
                Sports schedules begin on this date. Leave blank to use the
                event start date. Attendance and cultural activities follow the
                overall event schedule. You can prepare teams and record scores
                before games begin.
            </p>
            <InputError message={errors.games_start_date} />
        </div>
    );
}
