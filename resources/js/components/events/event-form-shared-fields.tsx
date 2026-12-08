import {
    CalendarDays,
    CreditCard,
    FileText,
    Globe,
    Info,
    QrCode,
    Settings2,
    Sparkles,
    Star,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { BannerImageUploader } from '@/components/events/banner-image-uploader';
import { EventFormCollaboratorsSection } from '@/components/events/event-form-collaborators-section';
import { EventFormDepartmentSection } from '@/components/events/event-form-department-section';
import { EventFormFeeExemptionSection } from '@/components/events/event-form-fee-exemption-section';
import { EventScheduleFields } from '@/components/events/event-schedule-fields';
import { VenueSelect } from '@/components/events/venue-select';
import { Badge } from '@/components/ui/badge';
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
import { checkVenue } from '@/routes/organization/events';
import type { OrganizationSummary } from '@/types';

interface EventFormSharedFieldsProps {
    data: EventFormData;
    setData: (key: keyof EventFormData, value: EventFormData[keyof EventFormData]) => void;
    setDataMany: (patch: Partial<EventFormData>) => void;
    errors: Partial<Record<keyof EventFormData, string>>;
    categories: string[];
    statuses?: string[];
    competitionKinds: string[];
    competitionKindLabels: Record<string, string>;
    venues: string[];
    departments?: Array<{ code: string; label: string; programs?: Array<{ code: string; name: string }> }>;
    organizations?: OrganizationSummary[];
    sportTypes?: string[];
    culturalTypes?: string[];
    lockCategory?: boolean;
    rescheduleOnly?: boolean;
    isCreate?: boolean;
    hideCompetitionType?: boolean;
    eventId?: number;
    initialBannerUrl?: string | null;
    verificationStatus?: 'not_submitted' | 'pending' | 'for_revision' | 'verified' | 'rejected';
    verificationRemarks?: string | null;
    hasProposal?: boolean;
}

function FieldError({ message }: { message?: string }) {
    if (!message) {
        return null;
    }

    return <p className="text-xs font-medium text-destructive">{message}</p>;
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
    organizations = [],
    sportTypes = [],
    culturalTypes = [],
    lockCategory = false,
    rescheduleOnly = false,
    isCreate = false,
    hideCompetitionType = false,
    eventId,
    initialBannerUrl,
    verificationStatus = 'not_submitted',
    verificationRemarks = null,
    hasProposal = false,
}: EventFormSharedFieldsProps) {
    const context = resolveFormContext(data.category, data.competition_kind);

    const [venueConflictWarning, setVenueConflictWarning] = useState<string | null>(null);
    const [hasSelectedFee, setHasSelectedFee] = useState(
        () => !isCreate || data.has_fee,
    );
    const isFreeSelected = hasSelectedFee && !data.has_fee;
    const isPaidSelected = hasSelectedFee && data.has_fee;

    useEffect(() => {
        const venue = data.venue?.trim();
        if (!venue || !data.start_datetime || !data.end_datetime) {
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
                params.append('schedule_mode', data.schedule_mode ?? 'continuous');
                if (data.schedule_mode === 'specific_days') {
                    (data.schedule_days ?? []).forEach((day, index) => {
                        Object.entries(day).forEach(([key, value]) => params.append(`schedule_days[${index}][${key}]`, value));
                    });
                }
                if (eventId) {
                    params.append('ignore_event_id', String(eventId));
                }

                const res = await fetch(`${checkVenue.url()}?${params.toString()}`, {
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
    }, [data.venue, data.start_datetime, data.end_datetime, data.schedule_mode, data.schedule_days, eventId]);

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
        <div className="space-y-6">
            {/* Section 1: Basic Information */}
            <div className="rounded-xl border border-border/80 bg-card p-5 md:p-6 shadow-xs space-y-5">
                <div className="flex items-start gap-3 border-b border-border/60 pb-4">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <FileText className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-base font-semibold text-foreground">Basic Information</h3>
                        <p className="text-xs text-muted-foreground">
                            Define the title, category, and overview for your event.
                        </p>
                    </div>
                </div>

                <div className="grid gap-4">
                    <div className="grid gap-2">
                        <div className="flex items-center gap-1.5">
                            <Label htmlFor="title" className="text-sm font-medium">Event Title</Label>
                            <span className="text-xs text-destructive">*</span>
                        </div>
                        <Input
                            id="title"
                            value={data.title}
                            maxLength={255}
                            onChange={(e) => setData('title', e.target.value)}
                            placeholder="e.g. CSPC Annual Tech Summit 2026"
                            disabled={rescheduleOnly}
                            className="h-10 text-base md:text-sm"
                        />
                        <FieldError message={errors.title} />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        {!lockCategory && (
                            <div className="grid gap-2">
                                <div className="flex items-center gap-1.5">
                                    <Label htmlFor="category" className="text-sm font-medium">Event Category</Label>
                                    <span className="text-xs text-destructive">*</span>
                                </div>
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
                                    <SelectTrigger id="category" className="h-10 w-full capitalize">
                                        <SelectValue placeholder="Select category" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {categories.map((category) => (
                                            <SelectItem key={category} value={category} className="capitalize">
                                                {category === 'competition' ? 'Competition (Sports / Cultural)' : category}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <FieldError message={errors.category} />
                            </div>
                        )}

                        {!hideCompetitionType && context.showCompetitionType && (
                            <div className="grid gap-2">
                                <div className="flex items-center gap-1.5">
                                    <Label htmlFor="competition_kind" className="text-sm font-medium">Competition Format</Label>
                                    <span className="text-xs text-destructive">*</span>
                                </div>
                                <Select
                                    value={data.competition_kind}
                                    disabled={rescheduleOnly}
                                    onValueChange={(value) => applyContextChange(data.category, value)}
                                >
                                    <SelectTrigger id="competition_kind" className="h-10 w-full">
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
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="description" className="text-sm font-medium">Description</Label>
                        <Textarea
                            id="description"
                            value={data.description}
                            maxLength={5000}
                            onChange={(e) => setData('description', e.target.value)}
                            placeholder="Tell students about the event objectives, agenda, speakers, and activities..."
                            rows={4}
                            disabled={rescheduleOnly}
                            className="resize-y"
                        />
                        <FieldError message={errors.description} />
                    </div>

                    <div className="grid gap-2 pt-1">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="banner_image" className="text-sm font-medium">Cover Banner (Optional)</Label>
                            <span className="text-[11px] text-muted-foreground">Recommended 16:9 widescreen ratio</span>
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
                </div>
            </div>

            {/* Section 2: Collaborating Organizations */}
            {!rescheduleOnly && organizations && organizations.length > 0 && (
                <EventFormCollaboratorsSection
                    data={data}
                    setData={setData}
                    errors={errors}
                    organizations={organizations}
                    disabled={rescheduleOnly}
                />
            )}

            {/* Section 3: Schedule & Venue */}
            <div className="rounded-xl border border-border/80 bg-card p-5 md:p-6 shadow-xs space-y-5">
                <div className="flex items-start gap-3 border-b border-border/60 pb-4">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <CalendarDays className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-base font-semibold text-foreground">Schedule & Venue</h3>
                        <p className="text-xs text-muted-foreground">
                            Specify where and when the event will take place.
                        </p>
                    </div>
                </div>

                <div className="space-y-4">
                    <VenueSelect
                        id="venue"
                        label="Event Venue"
                        value={data.venue}
                        venues={venues}
                        onChange={(value) => setData('venue', value)}
                        error={errors.venue}
                        conflictWarning={data.venue && data.start_datetime && data.end_datetime ? venueConflictWarning ?? undefined : undefined}
                        placeholder="Type specific venue or choose a campus preset below"
                        customPlaceholder="e.g. Building A Room 101"
                    />

                    <EventScheduleFields data={data} onChange={setDataMany} errors={errors} />

                    <div className={`grid gap-4 ${context.showCompetitionType ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
                        {data.schedule_mode !== 'specific_days' && <>
                        <div className="grid gap-2">
                            <div className="flex items-center gap-1.5">
                                <Label htmlFor="start_datetime" className="text-sm font-medium">Starts</Label>
                                <span className="text-xs text-destructive">*</span>
                            </div>
                            <DateTimePicker
                                id="start_datetime"
                                value={data.start_datetime}
                                onChange={handleStartChange}
                                minDateTime={minStart}
                                placeholder="Select start date & time"
                            />
                            <FieldError message={errors.start_datetime} />
                        </div>

                        <div className="grid gap-2">
                            <div className="flex items-center gap-1.5">
                                <Label htmlFor="end_datetime" className="text-sm font-medium">Ends</Label>
                                <span className="text-xs text-destructive">*</span>
                            </div>
                            <DateTimePicker
                                id="end_datetime"
                                value={data.end_datetime}
                                onChange={(value) => setData('end_datetime', value)}
                                minDateTime={minEnd}
                                placeholder="Select end date & time"
                            />
                            <FieldError message={errors.end_datetime} />
                        </div>

                        </>}

                        {!context.showCompetitionType && (
                            <div className="grid gap-2 sm:col-span-2 lg:col-span-1">
                                <Label htmlFor="registration_deadline" className="text-sm font-medium">Registration Deadline</Label>
                                <DateTimePicker
                                    id="registration_deadline"
                                    value={data.registration_deadline}
                                    onChange={(value) => setData('registration_deadline', value)}
                                    minDateTime={minDeadline}
                                    maxDateTime={maxDeadline}
                                    placeholder="Select deadline (optional)"
                                    disabled={rescheduleOnly}
                                />
                                <p className="text-[11px] text-muted-foreground">Must be before or when event starts</p>
                                <FieldError message={errors.registration_deadline} />
                            </div>
                        )}
                    </div>

                    <div className="grid gap-2 sm:max-w-xs pt-1">
                        <Label htmlFor="max_participants" className="text-sm font-medium">Participant Capacity</Label>
                        <Input
                            id="max_participants"
                            type="number"
                            min={1}
                            value={data.max_participants}
                            onChange={(e) => setData('max_participants', e.target.value)}
                            placeholder="Unlimited"
                            disabled={rescheduleOnly}
                            className="h-10"
                        />
                        <p className="text-[11px] text-muted-foreground">Leave empty to allow unlimited student registrations</p>
                        <FieldError message={errors.max_participants} />
                    </div>

                    {!context.showCompetitionType && (
                        <div className="rounded-lg border border-border/80 bg-muted/20 p-4">
                            <div className="flex items-center justify-between gap-4">
                                <div className="space-y-0.5">
                                    <div className="flex items-center gap-2">
                                        <Label htmlFor="accepts_registrations" className="text-sm font-semibold cursor-pointer">
                                            Accept Registrations
                                        </Label>
                                        <Badge
                                            variant={data.accepts_registrations !== false ? 'default' : 'secondary'}
                                            className="text-[10px] h-5"
                                        >
                                            {data.accepts_registrations !== false ? 'Open' : 'Paused'}
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        Allow students to register for this event. Turn off to pause new registrations.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    id="accepts_registrations"
                                    role="switch"
                                    aria-checked={data.accepts_registrations !== false}
                                    disabled={rescheduleOnly}
                                    onClick={() => setData('accepts_registrations', data.accepts_registrations === false)}
                                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${
                                        data.accepts_registrations !== false ? 'bg-primary' : 'bg-muted'
                                    }`}
                                >
                                    <span
                                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                                            data.accepts_registrations !== false ? 'translate-x-5' : 'translate-x-0'
                                        }`}
                                    />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Section 3: Target Audience & Exclusivity */}
            {!rescheduleOnly && departments && departments.length > 0 && (
                <EventFormDepartmentSection
                    data={data}
                    setData={setData}
                    setDataMany={setDataMany}
                    errors={errors}
                    departments={departments}
                    isCreate={isCreate}
                />
            )}

            {/* Section 4: Registration Fee & Exemptions */}
            <div className="rounded-xl border border-border/80 bg-card p-5 md:p-6 shadow-xs space-y-5">
                <div className="flex items-start gap-3 border-b border-border/60 pb-4">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <CreditCard className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-base font-semibold text-foreground">Registration Fee & Exemptions</h3>
                        <p className="text-xs text-muted-foreground">
                            Configure admission pricing and departmental fee waivers.
                        </p>
                    </div>
                </div>

                <div className="space-y-4">
                    {/* Free vs Paid Option Selector */}
                    <div className="grid gap-3 sm:grid-cols-2">
                        <button
                            type="button"
                            disabled={rescheduleOnly}
                            onClick={() => {
                                if (!rescheduleOnly) {
                                    setHasSelectedFee(true);
                                    setData('has_fee', false);
                                    setData('fee', '');
                                    setData('fee_exempted_departments', []);
                                    setData('fee_exempted_programs', []);
                                }
                            }}
                            className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-all cursor-pointer ${
                                isFreeSelected
                                    ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                    : 'border-border bg-muted/20 hover:border-border/80 hover:bg-muted/40'
                            }`}
                        >
                            <div
                                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                                    isFreeSelected
                                        ? 'bg-primary text-primary-foreground'
                                        : 'bg-muted text-muted-foreground'
                                }`}
                            >
                                <Sparkles className="h-4 w-4" />
                            </div>
                            <div className="space-y-0.5">
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-semibold text-foreground">Free Event</span>
                                    {isFreeSelected && (
                                        <Badge variant="secondary" className="h-5 text-[10px] font-semibold">
                                            Selected
                                        </Badge>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    No registration fee. All eligible students register for free.
                                </p>
                            </div>
                        </button>

                        <button
                            type="button"
                            disabled={rescheduleOnly}
                            onClick={() => {
                                if (!rescheduleOnly) {
                                    setHasSelectedFee(true);
                                    setData('has_fee', true);
                                }
                            }}
                            className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-all cursor-pointer ${
                                isPaidSelected
                                    ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                    : 'border-border bg-muted/20 hover:border-border/80 hover:bg-muted/40'
                            }`}
                        >
                            <div
                                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                                    isPaidSelected
                                        ? 'bg-primary text-primary-foreground'
                                        : 'bg-muted text-muted-foreground'
                                }`}
                            >
                                <CreditCard className="h-4 w-4" />
                            </div>
                            <div className="space-y-0.5">
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-semibold text-foreground">Paid Event</span>
                                    {isPaidSelected && (
                                        <Badge variant="secondary" className="h-5 text-[10px] font-semibold">
                                            Selected
                                        </Badge>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Registration fee required, with optional department fee waivers.
                                </p>
                            </div>
                        </button>
                    </div>

                    {data.has_fee && (
                        <div className="space-y-4 rounded-lg border border-border/80 bg-muted/15 p-4 md:p-5">
                            <div className="grid gap-2 max-w-xs">
                                <Label htmlFor="fee" className="text-sm font-medium">Event Fee Amount</Label>
                                <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                                        ₱
                                    </span>
                                    <Input
                                        id="fee"
                                        type="number"
                                        min={0}
                                        step="0.01"
                                        value={data.fee}
                                        onChange={(e) => setData('fee', e.target.value)}
                                        placeholder="0.00"
                                        className="h-10 pl-8 text-base md:text-sm font-medium"
                                        disabled={rescheduleOnly}
                                    />
                                </div>
                                <FieldError message={errors.fee} />
                            </div>

                            {/* Fee Exemptions: Displayed ONLY when open to all students */}
                            {departments.length > 0 && !data.restrict_departments && (
                                <div className="pt-2">
                                    <EventFormFeeExemptionSection
                                        data={data}
                                        setData={setData}
                                        errors={errors}
                                        departments={departments}
                                        disabled={rescheduleOnly}
                                    />
                                </div>
                            )}

                            {/* Informative notice when event is exclusive */}
                            {data.restrict_departments && (
                                <div className="flex items-start gap-2.5 rounded-md border border-border/80 bg-background/50 p-3 text-xs text-muted-foreground">
                                    <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                                    <span>
                                        Fee exemptions are not applicable for exclusive events since registration is already restricted to selected departments in the section above.
                                    </span>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Section 5: Event Settings & Visibility */}
            <div className="rounded-xl border border-border/80 bg-card p-5 md:p-6 shadow-xs space-y-5">
                <div className="flex items-start gap-3 border-b border-border/60 pb-4">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Settings2 className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-base font-semibold text-foreground">Event Settings & Visibility</h3>
                        <p className="text-xs text-muted-foreground">
                            Configure attendance verification and visibility on the platform.
                        </p>
                    </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {/* Attendance Tracking Card */}
                    <button
                        type="button"
                        disabled={rescheduleOnly}
                        onClick={() => {
                            if (!rescheduleOnly) {
                                setData(
                                    'attendance_required',
                                    !data.attendance_required,
                                );
                            }
                        }}
                        className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-all cursor-pointer ${
                            data.attendance_required
                                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                : 'border-border bg-muted/20 hover:border-border/80 hover:bg-muted/40'
                        }`}
                    >
                        <div
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                                data.attendance_required
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-muted text-muted-foreground'
                            }`}
                        >
                            <QrCode className="h-4 w-4" />
                        </div>
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-foreground">
                                    QR Attendance
                                </span>
                                {data.attendance_required && (
                                    <Badge
                                        variant="secondary"
                                        className="h-5 text-[10px] font-semibold"
                                    >
                                        Selected
                                    </Badge>
                                )}
                            </div>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                                Students receive a QR ticket to scan at the
                                venue for attendance tracking.
                            </p>
                        </div>
                    </button>

                    <div className="rounded-lg border border-border bg-muted/20 p-4 sm:col-span-2 lg:col-span-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" />
                            <span className="text-sm font-semibold text-foreground">
                                SASO proposal
                            </span>
                            <Badge variant="outline" className="capitalize">
                                {verificationStatus.replaceAll('_', ' ')}
                            </Badge>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            Save a draft without a file. Submitting for verification
                            requires the SASO-approved proposal PDF. The event is
                            published automatically once an admin verifies it.
                        </p>
                        {verificationRemarks && (
                            <p className="mt-2 text-xs text-foreground">
                                Latest remarks: {verificationRemarks}
                            </p>
                        )}
                        {hasProposal && (
                            <p className="mt-2 text-xs text-muted-foreground">
                                A proposal PDF is already on file. Upload a new one only to replace it.
                            </p>
                        )}
                        <Label htmlFor="proposal" className="mt-3 block text-xs">
                            Proposal PDF (PDF only, up to 20 MB)
                        </Label>
                        <Input
                            id="proposal"
                            type="file"
                            accept="application/pdf"
                            className="mt-1"
                            disabled={rescheduleOnly}
                            onChange={(event) => {
                                setData('proposal', event.target.files?.[0] ?? null);
                            }}
                        />
                        <FieldError message={errors.proposal} />
                        <label className="mt-3 flex items-start gap-2 text-sm">
                            <input
                                type="checkbox"
                                className="mt-1"
                                checked={Boolean(data.submit_for_verification)}
                                disabled={rescheduleOnly}
                                onChange={(event) => {
                                    setData('submit_for_verification', event.target.checked);
                                    if (event.target.checked) {
                                        setData('is_published', false);
                                    }
                                }}
                            />
                            <span>Submit for verification with this save</span>
                        </label>
                    </div>

                    {verificationStatus === 'verified' && (
                    <button
                        type="button"
                        disabled={rescheduleOnly}
                        onClick={() => {
                            if (!rescheduleOnly) {
                                setData('is_published', !data.is_published);
                            }
                        }}
                        className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-all cursor-pointer ${
                            data.is_published
                                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                : 'border-border bg-muted/20 hover:border-border/80 hover:bg-muted/40'
                        }`}
                    >
                        <div
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                                data.is_published
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-muted text-muted-foreground'
                            }`}
                        >
                            <Globe className="h-4 w-4" />
                        </div>
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-foreground">
                                    Publish Immediately
                                </span>
                                {data.is_published && (
                                    <Badge
                                        variant="secondary"
                                        className="h-5 text-[10px] font-semibold"
                                    >
                                        Selected
                                    </Badge>
                                )}
                            </div>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                                Make event visible to students now. Leave
                                unselected to keep as an unlisted draft.
                            </p>
                            <FieldError message={errors.is_published} />
                        </div>
                    </button>
                    )}

                    {/* Feature Event Card */}
                    <button
                        type="button"
                        disabled={rescheduleOnly}
                        onClick={() => {
                            if (!rescheduleOnly) {
                                setData('is_featured', !data.is_featured);
                            }
                        }}
                        className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-all cursor-pointer sm:col-span-2 lg:col-span-1 ${
                            data.is_featured
                                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                : 'border-border bg-muted/20 hover:border-border/80 hover:bg-muted/40'
                        }`}
                    >
                        <div
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                                data.is_featured
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-muted text-muted-foreground'
                            }`}
                        >
                            <Star className="h-4 w-4" />
                        </div>
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-foreground">
                                    Feature on Dashboard
                                </span>
                                {data.is_featured && (
                                    <Badge
                                        variant="secondary"
                                        className="h-5 text-[10px] font-semibold"
                                    >
                                        Selected
                                    </Badge>
                                )}
                            </div>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                                Spotlights this event on the student home feed
                                for maximum engagement.
                            </p>
                        </div>
                    </button>
                </div>
            </div>
        </div>
    );
}
