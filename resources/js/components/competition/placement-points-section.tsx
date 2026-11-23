import { useId } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { withOfficialCompetitionEntries } from '@/lib/event-form-sections';
import type {
    EventFormData,
    OfficialSportTemplate,
} from '@/lib/event-form-sections';
import {
    PLACEMENT_LABELS,
    ZERO_PLACEMENT_POINTS,
} from '@/lib/placement-points';
import type { PlacementKey, PlacementPoints } from '@/lib/placement-points';

interface Props {
    data: EventFormData;
    setData: (
        key: keyof EventFormData,
        value: EventFormData[keyof EventFormData],
    ) => void;
    defaults: Record<string, PlacementPoints>;
    templates: OfficialSportTemplate[];
    errors: Partial<Record<string, string>>;
    disabled?: boolean;
}

export function PlacementPointsSection({
    data,
    setData,
    defaults,
    templates,
    errors,
    disabled = false,
}: Props) {
    const id = useId();
    const entries = withOfficialCompetitionEntries(data, templates);
    const activities = [
        ...(['sports', 'sports_and_cultural'].includes(data.competition_kind)
            ? entries.sports.flatMap((entry, index) =>
                  entry.sport_type && entry.bracket_format !== 'swiss'
                      ? [
                            {
                                section: 'sports' as const,
                                index,
                                name: entry.sport_type,
                                points: entry.placement_points,
                            },
                        ]
                      : [],
              )
            : []),
        ...(['cultural', 'sports_and_cultural', 'custom'].includes(
            data.competition_kind,
        )
            ? entries.culturals.flatMap((entry, index) =>
                  entry.cultural_type && entry.competition_format !== 'swiss'
                      ? [
                            {
                                section: 'culturals' as const,
                                index,
                                name: entry.cultural_type,
                                points: entry.placement_points,
                            },
                        ]
                      : [],
              )
            : []),
    ];
    if (!activities.length) return null;

    return (
        <fieldset
            disabled={disabled}
            className="space-y-4 rounded-xl border p-4 sm:p-5"
        >
            <legend className="px-1 font-semibold">Placement points</legend>
            <p className="text-sm text-muted-foreground">
                Set the points awarded for each placement. Each contest starts
                with its default values. Saving changes also updates points for
                existing eligible results.
            </p>
            {activities.map(({ section, index, name, points }) => {
                const base = defaults[name] ?? ZERO_PLACEMENT_POINTS;
                const prefix = `${section}.${index}.placement_points`;
                const update = (next: typeof points) => {
                    if (section === 'sports') {
                        setData(
                            'sports',
                            entries.sports.map((entry, i) =>
                                i === index
                                    ? { ...entry, placement_points: next }
                                    : entry,
                            ),
                        );
                    } else {
                        setData(
                            'culturals',
                            entries.culturals.map((entry, i) =>
                                i === index
                                    ? { ...entry, placement_points: next }
                                    : entry,
                            ),
                        );
                    }
                };
                return (
                    <div
                        key={`${section}:${name}`}
                        className="space-y-3 rounded-lg border p-3"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="text-sm font-semibold">{name}</h4>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => update(null)}
                            >
                                Reset to defaults
                            </Button>
                        </div>
                        {section === 'sports' &&
                            data.competition_ruleset !==
                                'cspc_intramurals_2025' && (
                                <p className="text-xs text-muted-foreground">
                                    This competition uses match points plus the
                                    champion bonus. Only Champion affects its
                                    sports tally.
                                </p>
                            )}
                        {errors[prefix] && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {errors[prefix]}
                            </p>
                        )}
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {(
                                Object.entries(PLACEMENT_LABELS) as [
                                    PlacementKey,
                                    string,
                                ][]
                            )
                                .filter(([key]) => base[key] !== undefined)
                                .map(([key, label]) => {
                                    const fieldId = `${id}-${section}-${index}-${key}`;
                                    const error = errors[`${prefix}.${key}`];
                                    return (
                                        <div key={key} className="space-y-1.5">
                                            <Label htmlFor={fieldId}>
                                                {label}
                                            </Label>
                                            <Input
                                                id={fieldId}
                                                type="number"
                                                min="0"
                                                step="1"
                                                value={
                                                    points?.[key] ??
                                                    base[key] ??
                                                    0
                                                }
                                                onChange={(event) =>
                                                    update({
                                                        ...points,
                                                        [key]: event.target
                                                            .value,
                                                    })
                                                }
                                                aria-invalid={!!error}
                                                aria-describedby={`${fieldId}-help${error ? ` ${fieldId}-error` : ''}`}
                                            />
                                            <p
                                                id={`${fieldId}-help`}
                                                className="text-xs text-muted-foreground"
                                            >
                                                Default: {base[key]} points
                                            </p>
                                            {error && (
                                                <p
                                                    id={`${fieldId}-error`}
                                                    role="alert"
                                                    className="text-sm text-destructive"
                                                >
                                                    {error}
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                        </div>
                    </div>
                );
            })}
        </fieldset>
    );
}
