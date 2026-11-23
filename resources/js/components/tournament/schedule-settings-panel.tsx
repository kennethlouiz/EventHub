import { router, useForm } from '@inertiajs/react';
import { CalendarClock, Plus, Settings2, Wand2, X } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import {
    autoSchedule,
    updateScheduleSettings,
} from '@/actions/App/Http/Controllers/Organization/TournamentController';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatEventDate } from '@/lib/event-datetime';

interface ScheduleSettingsPanelProps {
    eventId: number;
    sportEventId: number;
    startTime?: string | null;
    endTime?: string | null;
    matchDurationMinutes: number;
    minimumRestMinutes: number;
    venues?: string[];
    defaultVenue?: string | null;
    gamesStartDate?: string | null;
    matchCount: number;
    unscheduledCount: number;
}

const DEFAULT_START = '08:00';
const DEFAULT_END = '18:00';

function toTimeInput(value: string | null | undefined, fallback: string): string {
    return value ? value.slice(0, 5) : fallback;
}

export function ScheduleSettingsPanel({
    eventId,
    sportEventId,
    startTime,
    endTime,
    matchDurationMinutes,
    minimumRestMinutes,
    venues = [],
    defaultVenue,
    gamesStartDate,
    matchCount,
    unscheduledCount,
}: ScheduleSettingsPanelProps) {
    const route = { event: eventId, sportEvent: sportEventId };
    const [open, setOpen] = useState(false);
    const [venueDraft, setVenueDraft] = useState('');
    const [confirmReset, setConfirmReset] = useState(false);
    const [scheduling, setScheduling] = useState(false);

    const form = useForm({
        schedule_start_time: toTimeInput(startTime, DEFAULT_START),
        schedule_end_time: toTimeInput(endTime, DEFAULT_END),
        match_duration_minutes: String(matchDurationMinutes),
        minimum_rest_minutes: String(minimumRestMinutes),
        schedule_venues: venues,
    });
    const scheduleError = (form.errors as Record<string, string | undefined>)
        .schedule;

    const addVenue = () => {
        const venue = venueDraft.trim();

        if (venue && !form.data.schedule_venues.includes(venue)) {
            form.setData('schedule_venues', [...form.data.schedule_venues, venue]);
        }

        setVenueDraft('');
    };

    const save = (event: FormEvent) => {
        event.preventDefault();
        form.transform((data) => ({
            ...data,
            match_duration_minutes: Number(data.match_duration_minutes),
            minimum_rest_minutes: Number(data.minimum_rest_minutes),
        }));
        form.patch(updateScheduleSettings.url(route), {
            preserveScroll: true,
            onSuccess: () => setOpen(false),
        });
    };

    const runAutoSchedule = (mode: 'fill' | 'reset') => {
        setScheduling(true);
        setConfirmReset(false);
        router.post(
            autoSchedule.url(route),
            { mode },
            {
                preserveScroll: true,
                onFinish: () => setScheduling(false),
            },
        );
    };

    const venueSummary =
        venues.length > 0
            ? venues.join(', ')
            : defaultVenue || 'event venue';

    return (
        <Card className="border-border/70">
            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                    <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                        <CalendarClock className="size-4 text-primary" />
                        Auto-scheduling
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                        {gamesStartDate && <>Games start: {formatEventDate(`${gamesStartDate}T00:00:00`)} ? </>}
                        {toTimeInput(startTime, DEFAULT_START)} to{' '}
                        {toTimeInput(endTime, DEFAULT_END)} daily ·{' '}
                        {matchDurationMinutes} min matches ·{' '}
                        {minimumRestMinutes} min rest · {venueSummary}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {unscheduledCount > 0 && (
                        <Badge variant="secondary" className="text-[10px]">
                            {unscheduledCount} unscheduled
                        </Badge>
                    )}
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setOpen((value) => !value)}
                    >
                        <Settings2 className="mr-1.5 size-3.5" />
                        Settings
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        disabled={
                            scheduling || matchCount === 0 || unscheduledCount === 0
                        }
                        onClick={() => runAutoSchedule('fill')}
                    >
                        <Wand2 className="mr-1.5 size-3.5" />
                        Auto-schedule
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={scheduling || matchCount === 0}
                        onClick={() => setConfirmReset(true)}
                    >
                        Re-schedule pending
                    </Button>
                </div>
            </CardHeader>

            {(scheduleError || open) && (
                <CardContent className="space-y-4 border-t pt-4">
                    {scheduleError && (
                        <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                            {scheduleError}
                        </p>
                    )}

                    {open && (
                        <form onSubmit={save} className="space-y-4">
                            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="schedule_start_time">Daily start</Label>
                                    <Input
                                        id="schedule_start_time"
                                        type="time"
                                        value={form.data.schedule_start_time}
                                        onChange={(event) =>
                                            form.setData('schedule_start_time', event.target.value)
                                        }
                                    />
                                    <InputError message={form.errors.schedule_start_time} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="schedule_end_time">Daily end</Label>
                                    <Input
                                        id="schedule_end_time"
                                        type="time"
                                        value={form.data.schedule_end_time}
                                        onChange={(event) =>
                                            form.setData('schedule_end_time', event.target.value)
                                        }
                                    />
                                    <InputError message={form.errors.schedule_end_time} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="match_duration_minutes">Match length (min)</Label>
                                    <Input
                                        id="match_duration_minutes"
                                        type="number"
                                        min={15}
                                        max={480}
                                        value={form.data.match_duration_minutes}
                                        onChange={(event) =>
                                            form.setData('match_duration_minutes', event.target.value)
                                        }
                                    />
                                    <InputError message={form.errors.match_duration_minutes} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="minimum_rest_minutes">Rest between (min)</Label>
                                    <Input
                                        id="minimum_rest_minutes"
                                        type="number"
                                        min={0}
                                        max={1440}
                                        value={form.data.minimum_rest_minutes}
                                        onChange={(event) =>
                                            form.setData('minimum_rest_minutes', event.target.value)
                                        }
                                    />
                                    <InputError message={form.errors.minimum_rest_minutes} />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="schedule_venue_draft">
                                    Venues (matches run in parallel across venues)
                                </Label>
                                <div className="flex gap-2">
                                    <Input
                                        id="schedule_venue_draft"
                                        value={venueDraft}
                                        placeholder={defaultVenue || 'Add a venue'}
                                        onChange={(event) => setVenueDraft(event.target.value)}
                                        onKeyDown={(event) => {
                                            if (event.key === 'Enter') {
                                                event.preventDefault();
                                                addVenue();
                                            }
                                        }}
                                    />
                                    <Button type="button" variant="outline" onClick={addVenue}>
                                        <Plus className="mr-1 size-3.5" />
                                        Add
                                    </Button>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {form.data.schedule_venues.length === 0 && (
                                        <span className="text-xs text-muted-foreground">
                                            No venues added. The sport venue is used.
                                        </span>
                                    )}
                                    {form.data.schedule_venues.map((venue) => (
                                        <Badge key={venue} variant="secondary" className="gap-1 pr-1">
                                            {venue}
                                            <button
                                                type="button"
                                                aria-label={`Remove ${venue}`}
                                                className="rounded-full p-0.5 hover:bg-background/60"
                                                onClick={() =>
                                                    form.setData(
                                                        'schedule_venues',
                                                        form.data.schedule_venues.filter(
                                                            (item) => item !== venue,
                                                        ),
                                                    )
                                                }
                                            >
                                                <X className="size-3" />
                                            </button>
                                        </Badge>
                                    ))}
                                </div>
                                <InputError message={form.errors.schedule_venues} />
                            </div>

                            <div className="flex justify-end gap-2">
                                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={form.processing}>
                                    Save settings
                                </Button>
                            </div>
                        </form>
                    )}
                </CardContent>
            )}

            <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Re-schedule pending matches?</DialogTitle>
                        <DialogDescription>
                            This clears the date, time and venue of every match that has not
                            started, including manual changes, and assigns them again using the
                            saved settings. Completed and live matches are not changed.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setConfirmReset(false)}>
                            Cancel
                        </Button>
                        <Button onClick={() => runAutoSchedule('reset')}>Re-schedule</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
