import { SwissSettingsEditor } from '@/components/competition/swiss-settings-editor';
import { VenueSelect } from '@/components/events/venue-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { EventFormSportEntry } from '@/lib/event-form-sections';
import { defaultSwissSettings } from '@/lib/swiss';

export function SwissSportFields({
    sport,
    index,
    update,
    venues,
    errors,
}: {
    sport: EventFormSportEntry;
    index: number;
    update: (patch: Partial<EventFormSportEntry>) => void;
    venues: string[];
    errors: Partial<Record<string, string>>;
}) {
    const prefix = 'sports.' + index;
    return (
        <div
            className="space-y-5 border-t bg-background/50 p-4"
            id={prefix}
            tabIndex={-1}
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor={prefix + '.bracket_format'}>
                        Tournament format
                    </Label>
                    <select
                        id={prefix + '.bracket_format'}
                        className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                        value="swiss"
                        disabled={sport.swiss?.locked}
                        onChange={(event) =>
                            update({ bracket_format: event.target.value })
                        }
                    >
                        <option value="swiss">Swiss (Campus Swiss)</option>
                        <option value="round_robin">Round Robin</option>
                        <option value="single_elimination">
                            Single Elimination
                        </option>
                        <option value="double_elimination">
                            Double Elimination
                        </option>
                    </select>
                </div>
                <div className="space-y-2">
                    <Label>Participation</Label>
                    <p className="rounded-md border bg-muted/20 p-2 text-sm">
                        Individual registered students
                    </p>
                </div>
            </div>
            <SwissSettingsEditor
                value={sport.swiss ?? defaultSwissSettings()}
                onChange={(swiss) => update({ swiss })}
                prefix={prefix + '.swiss'}
                locked={sport.swiss?.locked}
                errors={errors}
            />
            <VenueSelect
                id={prefix + '.sport_venue'}
                label="Venue"
                value={sport.sport_venue}
                venues={venues}
                onChange={(sport_venue) => update({ sport_venue })}
            />
            <div className="space-y-2">
                <Label htmlFor={prefix + '.schedule'}>Schedule notes</Label>
                <Input
                    id={prefix + '.schedule'}
                    name={prefix + '.schedule'}
                    value={sport.schedule}
                    onChange={(event) =>
                        update({ schedule: event.target.value })
                    }
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor={prefix + '.rules_guidelines'}>
                    Written chess rules (required)
                </Label>
                <Textarea
                    id={prefix + '.rules_guidelines'}
                    name={prefix + '.rules_guidelines'}
                    rows={5}
                    maxLength={10000}
                    value={sport.rules_guidelines ?? ''}
                    onChange={(event) =>
                        update({ rules_guidelines: event.target.value })
                    }
                />
            </div>
            {Object.entries(errors)
                .filter(
                    ([key]) =>
                        key.startsWith(prefix + '.') &&
                        !key.includes('.swiss.'),
                )
                .map(([key, message]) => (
                    <p
                        key={key}
                        role="alert"
                        className="text-sm text-destructive"
                    >
                        {message}
                    </p>
                ))}
        </div>
    );
}
