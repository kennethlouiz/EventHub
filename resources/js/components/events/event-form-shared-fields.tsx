import { useEffect, useMemo, useState } from 'react';

import { BannerImageUploader } from '@/components/events/banner-image-uploader';
import { EventFormFeeExemptionSection } from '@/components/events/event-form-fee-exemption-section';
import { VenueSelect } from '@/components/events/venue-select';
import { Checkbox } from '@/components/ui/checkbox';
import { DateTimePicker, resolveDateTime } from '@/components/ui/date-time-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { EventFormData } from '@/lib/event-form-sections';
import { fieldsToClearOnContextChange, resolveFormContext } from '@/lib/event-form-sections';

interface EventFormSharedFieldsProps {
    data: EventFormData;
    setData: (key: keyof EventFormData, value: EventFormData[keyof EventFormData]) => void;
    setDataMany: (patch: Partial<EventFormData>) => void;
    errors: Partial<Record<keyof EventFormData, string>>;
    categories: string[];
    statuses: string[];
    competitionKinds: string[];
    competitionKindLabels: Record<string, string>;
    venues: string[];
    departments?: Array<{ code: string; label: string; programs?: Array<{ code: string; name: string }> }>;
    sportTypes?: string[];
    culturalTypes?: string[];
    lockCategory?: boolean;
    rescheduleOnly?: boolean;
    isCreate?: boolean;
    hideCompetitionType?: boolean;
    eventId?: number;
    initialBannerUrl?: string | null;
}

function FieldError({ message }: { message?: string }) {
    if (!message) {
        return null;
    }

    return <p className="text-sm text-destructive">{message}</p>;
}

export function EventFormSharedFields({
    data,
    setData,
    setDataMany,
    errors,
    categories,
    competitionKinds,
    competitionKindLabels,
    venues,
    departments = [],
    sportTypes = [],
    culturalTypes = [],
    lockCategory = false,
    rescheduleOnly = false,
    isCreate = false,
    hideCompetitionType = false,
    eventId,
    initialBannerUrl,
}: EventFormSharedFieldsProps) {
    const context = resolveFormContext(data.category, data.competition_kind);

    const [venueConflictWarning, setVenueConflictWarning] = useState<string | null>(null);

    useEffect(() => {
        const venue = data.venue?.trim();
        if (!venue || !data.start_datetime || !data.end_datetime) {
            setVenueConflictWarning(null);
            return;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const params = new URLSearchParams({
                    venue,
                    start_datetime: data.start_datetime,
                    end_datetime: data.end_datetime,
                });
                if (eventId) {
                    params.append('ignore_event_id', String(eventId));
                }

                const res = await fetch(`/organization/events/check-venue?${params.toString()}`, {
                    signal: controller.signal,
                    headers: {
                        Accept: 'application/json',
                    },
                });
                if (!res.ok) {
                    return;
                }
                const result = await res.json();
                if (result.has_conflict) {
                    setVenueConflictWarning(result.message);
                } else {
                    setVenueConflictWarning(null);
                }
            } catch {
                // Ignore aborted requests or network interruptions
            }
        }, 350);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [data.venue, data.start_datetime, data.end_datetime, eventId]);

    const now = useMemo(() => new Date(), []);
    const minStart = (isCreate || rescheduleOnly) ? now : undefined;
    const minEnd = useMemo(() => {
        if (data.start_datetime) {
            const start = resolveDateTime(data.start_datetime);
            if (start) {
                return new Date(start.getTime() + 60 * 1000);
            }
        }
        return (isCreate || rescheduleOnly) ? now : undefined;
    }, [data.start_datetime, isCreate, rescheduleOnly, now]);

    const minDeadline = (isCreate || rescheduleOnly) ? now : undefined;
    const maxDeadline = data.start_datetime ? data.start_datetime : undefined;

    const handleStartChange = (value: string) => {
        const patch: Partial<EventFormData> = { start_datetime: value };
        if (value) {
            if (data.end_datetime && data.end_datetime <= value) {
                patch.end_datetime = '';
            }
            if (data.registration_deadline && data.registration_deadline > value) {
                patch.registration_deadline = '';
            }
        }
        setDataMany(patch);
    };

    const applyContextChange = (nextCategory: string, nextCompetitionKind: string) => {
        const previousContext = resolveFormContext(data.category, data.competition_kind);
        const nextContext = resolveFormContext(nextCategory, nextCompetitionKind);
        const clearedFields = fieldsToClearOnContextChange(
            previousContext,
            nextContext,
            sportTypes[0] ?? '',
            culturalTypes[0] ?? '',
        );

        setDataMany({
            category: nextCategory,
            competition_kind: nextCompetitionKind,
            ...clearedFields,
        });
    };

    return (
        <>
            <div className="grid gap-2">
                <Label htmlFor="title">Event Title</Label>
                <Input
                    id="title"
                    value={data.title}
                    maxLength={255}
                    onChange={(e) => setData('title', e.target.value)}
                    placeholder="Input Event Title Here"
                    disabled={rescheduleOnly}
                />
                <FieldError message={errors.title} />
            </div>

            <div className="grid gap-2 md:grid-cols-2 md:gap-4">
                {!lockCategory && (
                    <div className="grid gap-2">
                        <Label htmlFor="category">Category</Label>
                        <Select
                            value={data.category}
                            disabled={rescheduleOnly}
                            onValueChange={(value) => {
                                const nextKind =
                                    value === 'competition'
                                        ? data.competition_kind || competitionKinds[0] || ''
                                        : '';

                                applyContextChange(value, nextKind);
                            }}
                        >
                            <SelectTrigger id="category" className="w-full">
                                <SelectValue placeholder="Select category" />
                            </SelectTrigger>
                            <SelectContent>
                                {categories.map((category) => (
                                    <SelectItem key={category} value={category} className="capitalize">
                                        {category === 'competition' ? 'Competition' : category}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FieldError message={errors.category} />
                    </div>
                )}

                <div className="flex items-start gap-3 rounded-lg border p-3">
                    <Checkbox
                        id="is_published"
                        checked={data.is_published}
                        disabled={rescheduleOnly}
                        onCheckedChange={(checked) =>
                            setData('is_published', checked === true)
                        }
                    />
                    <div className="grid gap-1">
                        <Label htmlFor="is_published">Publish event</Label>
                        <p className="text-sm text-muted-foreground">
                            Published events are visible to students. Ongoing and completed statuses are set automatically from the schedule.
                        </p>
                        <FieldError message={errors.is_published} />
                    </div>
                </div>
            </div>

            {!hideCompetitionType && context.showCompetitionType && (
                <div className="grid gap-2">
                    <Label htmlFor="competition_kind">Competition Type</Label>
                    <Select
                        value={data.competition_kind}
                        disabled={rescheduleOnly}
                        onValueChange={(value) => applyContextChange(data.category, value)}
                    >
                        <SelectTrigger id="competition_kind" className="w-full md:max-w-md">
                            <SelectValue placeholder="Select competition type" />
                        </SelectTrigger>
                        <SelectContent>
                            {competitionKinds.map((kind) => (
                                <SelectItem key={kind} value={kind}>
                                    {competitionKindLabels[kind] ?? kind}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <FieldError message={errors.competition_kind} />
                </div>
            )}

            <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                    id="description"
                    value={data.description}
                    maxLength={5000}
                    onChange={(e) => setData('description', e.target.value)}
                    placeholder="Describe what this event is about..."
                    rows={5}
                    disabled={rescheduleOnly}
                />
                <FieldError message={errors.description} />
            </div>

            <div className="grid gap-2 md:grid-cols-2 md:gap-4">
                <VenueSelect
                    id="venue"
                    label="Venue"
                    value={data.venue}
                    venues={venues}
                    onChange={(value) => setData('venue', value)}
                    error={errors.venue}
                    conflictWarning={venueConflictWarning ?? undefined}
                    placeholder="Select venue"
                    customPlaceholder="e.g. Building A Room 101"
                />

                <div className="grid gap-2">
                    <Label htmlFor="location_url">Location URL (optional)</Label>
                    <Input
                        id="location_url"
                        value={data.location_url}
                        maxLength={2048}
                        onChange={(e) => setData('location_url', e.target.value)}
                        placeholder="https://maps.google.com/..."
                    />
                    <FieldError message={errors.location_url} />
                </div>
            </div>

            <div className={`grid gap-2 md:gap-4 ${context.showCompetitionType ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
                <div className="grid gap-2">
                    <Label htmlFor="start_datetime">Starts</Label>
                    <DateTimePicker
                        id="start_datetime"
                        value={data.start_datetime}
                        onChange={handleStartChange}
                        minDateTime={minStart}
                        placeholder="Select start date and time"
                    />
                    <FieldError message={errors.start_datetime} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="end_datetime">Ends</Label>
                    <DateTimePicker
                        id="end_datetime"
                        value={data.end_datetime}
                        onChange={(value) => setData('end_datetime', value)}
                        minDateTime={minEnd}
                        placeholder="Select end date and time"
                    />
                    <FieldError message={errors.end_datetime} />
                </div>

                {!context.showCompetitionType && (
                    <div className="grid gap-2">
                        <Label htmlFor="registration_deadline">Registration Deadline</Label>
                        <DateTimePicker
                            id="registration_deadline"
                            value={data.registration_deadline}
                            onChange={(value) => setData('registration_deadline', value)}
                            minDateTime={minDeadline}
                            maxDateTime={maxDeadline}
                            placeholder="Select registration deadline"
                            disabled={rescheduleOnly}
                        />
                        <FieldError message={errors.registration_deadline} />
                    </div>
                )}
            </div>

            <div className="grid gap-2">
                <Label htmlFor="max_participants">Max Participants (optional)</Label>
                <Input
                    id="max_participants"
                    type="number"
                    min={1}
                    value={data.max_participants}
                    onChange={(e) => setData('max_participants', e.target.value)}
                    placeholder="Leave blank for unlimited"
                    disabled={rescheduleOnly}
                />
                <FieldError message={errors.max_participants} />
            </div>

            <div className="grid gap-2">
                <div className="flex items-center justify-between">
                    <Label htmlFor="banner_image">Banner Image (optional)</Label>
                    <span className="text-xs text-muted-foreground">16:9 widescreen recommended</span>
                </div>
                <BannerImageUploader
                    value={data.banner_image}
                    onChange={(file) => setData('banner_image', file)}
                    initialUrl={initialBannerUrl}
                    disabled={rescheduleOnly}
                    error={errors.banner_image}
                />
                <FieldError message={errors.banner_image} />
            </div>

            <label className="flex items-start gap-3 rounded-lg border border-border p-4">
                <Checkbox
                    checked={data.attendance_required}
                    disabled={rescheduleOnly}
                    onCheckedChange={(checked) => setData('attendance_required', checked === true)}
                    className="mt-0.5"
                />
                <div className="space-y-1">
                    <span className="text-sm font-medium">Attendance is required</span>
                    <p className="text-xs text-muted-foreground">Enable QR attendance tracking for this event.</p>
                </div>
            </label>

            <div className="space-y-4 rounded-lg border border-border p-4">
                <label className="flex items-start gap-3">
                    <Checkbox
                        checked={data.has_fee}
                        disabled={rescheduleOnly}
                        onCheckedChange={(checked) => {
                            const enabled = checked === true;
                            setData('has_fee', enabled);
                            if (!enabled) {
                                setData('fee', '');
                                setData('fee_exempted_departments', []);
                                setData('fee_exempted_programs', []);
                            }
                        }}
                        className="mt-0.5"
                    />
                    <div className="space-y-1">
                        <span className="text-sm font-medium">This event has a fee</span>
                        <p className="text-xs text-muted-foreground">Leave off for free events.</p>
                    </div>
                </label>

                {data.has_fee && (
                    <div className="space-y-4 pl-7">
                        <div className="grid gap-2">
                            <Label htmlFor="fee">Event Fee</Label>
                            <div className="relative max-w-xs">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₱</span>
                                <Input
                                    id="fee"
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={data.fee}
                                    onChange={(e) => setData('fee', e.target.value)}
                                    placeholder="0.00"
                                    className="pl-8"
                                    disabled={rescheduleOnly}
                                />
                            </div>
                            <FieldError message={errors.fee} />
                        </div>

                        {departments.length > 0 && (
                            <EventFormFeeExemptionSection
                                data={data}
                                setData={setData}
                                errors={errors}
                                departments={departments}
                                disabled={rescheduleOnly}
                            />
                        )}
                    </div>
                )}
            </div>

            <label className="flex items-center gap-3 rounded-lg border border-border p-4">
                <Checkbox
                    checked={data.is_featured}
                    disabled={rescheduleOnly}
                    onCheckedChange={(checked) => setData('is_featured', checked === true)}
                />
                <span className="text-sm font-medium">Feature this event on the dashboard</span>
            </label>
        </>
    );
}
