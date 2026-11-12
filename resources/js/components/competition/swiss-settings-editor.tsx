import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toDateTimeLocalValue } from '@/lib/event-datetime';
import { moveSwissItem, swissTieLabels } from '@/lib/swiss';
import type { SwissSettings } from '@/lib/swiss';

interface Props {
    value: SwissSettings;
    onChange: (value: SwissSettings) => void;
    prefix?: string;
    errors?: Partial<Record<string, string>>;
    locked?: boolean;
}
export function SwissSettingsEditor({
    value,
    onChange,
    prefix = 'swiss',
    errors = {},
    locked = false,
}: Props) {
    const patch = (changes: Partial<SwissSettings>) =>
        onChange({
            ...value,
            ...changes,
            ...(changes.round_count && changes.round_count >= 1
                ? {
                      round_schedule: value.round_schedule.filter(
                          (schedule) => schedule.number <= changes.round_count!,
                      ),
                  }
                : {}),
        });
    const field = (
        key:
            | 'round_count'
            | 'max_players'
            | 'win_points'
            | 'draw_points'
            | 'loss_points'
            | 'bye_points',
        label: string,
        min: number,
        max: number,
        integer = false,
    ) => (
        <div className="space-y-1.5" key={key}>
            <Label htmlFor={prefix + '.' + key}>{label}</Label>
            <Input
                id={prefix + '.' + key}
                name={prefix + '.' + key}
                type="number"
                min={min}
                max={max}
                step={integer ? 1 : '0.01'}
                value={value[key]}
                onChange={(e) =>
                    patch({
                        [key]: integer
                            ? e.target.value === ''
                                ? ''
                                : Number(e.target.value)
                            : e.target.value,
                    })
                }
                aria-invalid={!!errors[prefix + '.' + key]}
            />
            {errors[prefix + '.' + key] && (
                <p className="text-sm text-destructive">
                    {errors[prefix + '.' + key]}
                </p>
            )}
        </div>
    );
    return (
        <div id={prefix} tabIndex={-1} className="space-y-5">
            <p className="text-sm text-muted-foreground">
                Campus Swiss supports individual students. Pairings require
                organizer review. Live gameplay and clocks are handled outside
                EventHub.
            </p>
            {locked && (
                <p className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
                    Round 1 has been published. The roster, initial seeds,
                    format, rounds, capacity, scoring, and tie-breaks are
                    locked.
                </p>
            )}
            <fieldset
                disabled={locked}
                className="space-y-5 disabled:opacity-70"
            >
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {field('round_count', 'Rounds', 1, 20, true)}
                    {field('max_players', 'Maximum players', 2, 128, true)}
                    {field('win_points', 'Win points', 0, 999999.99)}
                    {field('draw_points', 'Draw points', 0, 999999.99)}
                    {field('loss_points', 'Loss points', 0, 999999.99)}
                    {field('bye_points', 'Pairing-bye points', 0, 999999.99)}
                </div>
                <div
                    id={prefix + '.tie_breakers'}
                    tabIndex={-1}
                    className="space-y-2"
                >
                    <p className="font-medium">Tie-break order</p>
                    {Object.entries(swissTieLabels).map(([key, label]) => (
                        <label
                            key={key}
                            className="mr-4 inline-flex items-center gap-2 text-sm"
                        >
                            <input
                                type="checkbox"
                                checked={value.tie_breakers.includes(key)}
                                onChange={(e) =>
                                    patch({
                                        tie_breakers: e.target.checked
                                            ? [...value.tie_breakers, key]
                                            : value.tie_breakers.filter(
                                                  (k) => k !== key,
                                              ),
                                    })
                                }
                            />
                            {label}
                        </label>
                    ))}
                    {value.tie_breakers.map((key, index) => (
                        <div
                            key={key}
                            className="flex items-center gap-2 rounded-md border p-2 text-sm"
                        >
                            <span className="flex-1">
                                {index + 1}. {swissTieLabels[key]}
                            </span>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={!index}
                                aria-label={
                                    'Move ' + swissTieLabels[key] + ' up'
                                }
                                onClick={() =>
                                    patch({
                                        tie_breakers: moveSwissItem(
                                            value.tie_breakers,
                                            index,
                                            -1,
                                        ),
                                    })
                                }
                            >
                                Up
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={
                                    index === value.tie_breakers.length - 1
                                }
                                aria-label={
                                    'Move ' + swissTieLabels[key] + ' down'
                                }
                                onClick={() =>
                                    patch({
                                        tie_breakers: moveSwissItem(
                                            value.tie_breakers,
                                            index,
                                            1,
                                        ),
                                    })
                                }
                            >
                                Down
                            </Button>
                        </div>
                    ))}
                    {errors[prefix + '.tie_breakers'] && (
                        <p className="text-sm text-destructive">
                            {errors[prefix + '.tie_breakers']}
                        </p>
                    )}
                </div>
            </fieldset>
            <div className="space-y-1.5">
                <Label htmlFor={prefix + '.time_control'}>
                    Time control description (optional)
                </Label>
                <Input
                    id={prefix + '.time_control'}
                    name={prefix + '.time_control'}
                    maxLength={255}
                    value={value.time_control}
                    onChange={(e) => patch({ time_control: e.target.value })}
                    placeholder="e.g. 10 minutes + 5 seconds per move"
                />
            </div>
            <details
                className="rounded-lg border p-3"
                open={
                    Object.keys(errors).some((k) =>
                        k.startsWith(prefix + '.round_schedule'),
                    ) || undefined
                }
            >
                <summary className="cursor-pointer font-medium">
                    Round schedules (optional)
                </summary>
                <div className="mt-3 space-y-3">
                    <p className="text-xs text-muted-foreground">
                        All schedules must fall within the event dates and
                        times.
                    </p>
                    {Array.from(
                        {
                            length: Math.min(
                                20,
                                Math.max(0, Number(value.round_count) || 0),
                            ),
                        },
                        (_, i) => i + 1,
                    ).map((number) => {
                        const schedule = value.round_schedule.find(
                            (s) => s.number === number,
                        );
                        const update = (changes: {
                            scheduled_at?: string;
                            venue?: string;
                        }) => {
                            const next = {
                                number,
                                scheduled_at: '',
                                venue: '',
                                ...schedule,
                                ...changes,
                            };
                            patch({
                                round_schedule: [
                                    ...value.round_schedule.filter(
                                        (s) =>
                                            s.number !== number &&
                                            s.number <= value.round_count,
                                    ),
                                    next,
                                ].sort((a, b) => a.number - b.number),
                            });
                        };
                        const index = value.round_schedule.findIndex(
                            (s) => s.number === number,
                        );
                        return (
                            <div
                                key={number}
                                className="grid gap-2 sm:grid-cols-[5rem_1fr_1fr]"
                            >
                                <span className="self-center text-sm">
                                    Round {number}
                                </span>
                                <Input
                                    aria-label={
                                        'Round ' + number + ' date and time'
                                    }
                                    name={
                                        prefix +
                                        '.round_schedule.' +
                                        index +
                                        '.scheduled_at'
                                    }
                                    type="datetime-local"
                                    value={toDateTimeLocalValue(
                                        schedule?.scheduled_at ?? '',
                                    )}
                                    onChange={(e) =>
                                        update({ scheduled_at: e.target.value })
                                    }
                                />
                                <Input
                                    aria-label={'Round ' + number + ' venue'}
                                    name={
                                        prefix +
                                        '.round_schedule.' +
                                        index +
                                        '.venue'
                                    }
                                    placeholder="Venue (optional)"
                                    value={schedule?.venue ?? ''}
                                    maxLength={255}
                                    onChange={(e) =>
                                        update({ venue: e.target.value })
                                    }
                                />
                            </div>
                        );
                    })}
                    {Object.entries(errors)
                        .filter(([key]) =>
                            key.startsWith(prefix + '.round_schedule'),
                        )
                        .map(([key, text]) => (
                            <p key={key} className="text-sm text-destructive">
                                {text}
                            </p>
                        ))}
                </div>
            </details>
            <p className="text-xs leading-relaxed text-muted-foreground">
                Buchholz: sum of assigned opponents’ scores. Sonneborn–Berger:
                opponents’ scores multiplied by points earned against them.
                Pairing byes contribute zero to both. Match wins include
                decisive wins and forfeits, excluding byes. Win &gt; draw &gt;
                loss ≥ 0; bye points must be between loss and win points.
            </p>
        </div>
    );
}
