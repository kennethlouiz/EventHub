import { Plus, Trash2 } from 'lucide-react';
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
import type { EventFormData } from '@/lib/event-form-sections';
import { scheduleDayBounds } from '@/lib/event-schedule-form';
import type { ScheduleDayDraft } from '@/lib/event-schedule-form';

interface Props {
    data: EventFormData;
    onChange: (patch: Partial<EventFormData>) => void;
    errors: Record<string, string | undefined>;
}

export function EventScheduleFields({ data, onChange, errors }: Props) {
    const mode = data.schedule_mode ?? 'continuous';
    const days = data.schedule_days ?? [];
    const updateDays = (next: ScheduleDayDraft[]) =>
        onChange({ schedule_days: next, ...scheduleDayBounds(next) });

    const changeMode = (next: 'continuous' | 'specific_days') => {
        if (next === 'specific_days') {
            const initial = days.length
                ? days
                : [
                      {
                          date: data.start_datetime.slice(0, 10),
                          start_time:
                              data.start_datetime.slice(11, 16) || '08:00',
                          end_time: data.end_datetime.slice(11, 16) || '17:00',
                      },
                  ];
            onChange({
                schedule_mode: next,
                schedule_days: initial,
                ...scheduleDayBounds(initial),
            });
        } else {
            onChange({ schedule_mode: next });
        }
    };

    return (
        <div className="space-y-4">
            <div className="grid gap-2 sm:max-w-xs">
                <Label htmlFor="schedule-mode">Schedule</Label>
                <Select value={mode} onValueChange={changeMode}>
                    <SelectTrigger id="schedule-mode">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="continuous">Continuous</SelectItem>
                        <SelectItem value="specific_days">
                            Specific days
                        </SelectItem>
                    </SelectContent>
                </Select>
                {errors.schedule_mode && (
                    <p className="text-xs text-destructive">
                        {errors.schedule_mode}
                    </p>
                )}
            </div>
            {mode === 'specific_days' && (
                <div className="space-y-3">
                    <p className="text-xs text-muted-foreground">
                        Add each event day, including days with gaps between
                        them. All days share the event venue and one
                        registration.
                    </p>
                    {days.map((day, index) => (
                        <fieldset
                            key={index}
                            className="space-y-2 rounded-lg border p-3"
                        >
                            <legend className="px-1 text-sm font-medium">
                                Day {index + 1}
                            </legend>
                            <div className="grid items-start gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
                                {(
                                    ['date', 'start_time', 'end_time'] as const
                                ).map((field) => (
                                    <div key={field} className="grid gap-2">
                                        <Label
                                            htmlFor={`schedule-${index}-${field}`}
                                        >
                                            {field === 'date'
                                                ? 'Date'
                                                : field === 'start_time'
                                                  ? 'Starts'
                                                  : 'Ends'}
                                        </Label>
                                        <Input
                                            id={`schedule-${index}-${field}`}
                                            type={
                                                field === 'date'
                                                    ? 'date'
                                                    : 'time'
                                            }
                                            value={day[field]}
                                            onChange={(event) =>
                                                updateDays(
                                                    days.map(
                                                        (item, position) =>
                                                            position === index
                                                                ? {
                                                                      ...item,
                                                                      [field]:
                                                                          event
                                                                              .target
                                                                              .value,
                                                                  }
                                                                : item,
                                                    ),
                                                )
                                            }
                                        />
                                        {errors[
                                            `schedule_days.${index}.${field}`
                                        ] && (
                                            <p className="text-xs text-destructive">
                                                {
                                                    errors[
                                                        `schedule_days.${index}.${field}`
                                                    ]
                                                }
                                            </p>
                                        )}
                                    </div>
                                ))}
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="sm:mt-6"
                                    disabled={days.length === 1}
                                    aria-label={`Remove day ${index + 1}`}
                                    onClick={() =>
                                        updateDays(
                                            days.filter(
                                                (_, position) =>
                                                    position !== index,
                                            ),
                                        )
                                    }
                                >
                                    <Trash2 className="size-4" />
                                </Button>
                            </div>
                        </fieldset>
                    ))}
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                            updateDays([
                                ...days,
                                {
                                    date: '',
                                    start_time: '08:00',
                                    end_time: '17:00',
                                },
                            ])
                        }
                    >
                        <Plus className="size-4" />
                        Add day
                    </Button>
                    {(errors.start_datetime || errors.end_datetime) && (
                        <p className="text-xs text-destructive">
                            {errors.start_datetime || errors.end_datetime}
                        </p>
                    )}
                </div>
            )}
            {errors.schedule_days && (
                <p className="text-xs text-destructive">
                    {errors.schedule_days}
                </p>
            )}
        </div>
    );
}
