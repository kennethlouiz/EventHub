import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Globe, Sparkles } from 'lucide-react';
import { useState } from 'react';

import {
    index,
    store,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import AlertError from '@/components/alert-error';
import { EventCreationConfirmationModal } from '@/components/events/event-creation-confirmation-modal';
import { EventDraftRecovery } from '@/components/events/event-draft-recovery';
import { EventFormFields } from '@/components/events/event-form-fields';
import type { EventFormData } from '@/components/events/event-form-fields';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useEventDraft } from '@/hooks/use-event-draft';
import AppLayout from '@/layouts/app-layout';
import { stripInactiveFormFields } from '@/lib/event-form-sections';
import type { BreadcrumbItem, OrganizationSummary } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Events Management', href: '/organization/events' },
    { title: 'Create Event', href: '/organization/events/create' },
];

interface CreateEventProps {
    categories: string[];
    statuses: string[];
    departments: Array<{
        code: string;
        label: string;
        programs?: Array<{ code: string; name: string }>;
    }>;
    venues: string[];
    organizations: OrganizationSummary[];
}

/**
 * Build an organization event with scoped browser draft recovery.
 *
 * Confirmation submits server-validated fields and optional proposal; successful
 * creation ends draft recovery. Saving a draft does not grant verification.
 */
export default function CreateEvent({
    categories,
    statuses,
    departments,
    venues,
    organizations,
}: CreateEventProps) {
    const [showConfirmModal, setShowConfirmModal] = useState(false);

    const { data, setData, post, processing, errors, transform } =
        useForm<EventFormData>({
            title: '',
            description: '',
            category: categories[0] ?? 'academic',
            competition_kind: '',
            competition_ruleset: '',
            is_published: false,
            venue: '',
            start_datetime: '',
            end_datetime: '',
            schedule_mode: 'continuous',
            schedule_days: [],
            registration_deadline: '',
            accepts_registrations: true,
            max_participants: '',
            is_featured: false,
            attendance_required: false,
            has_fee: false,
            fee: '',
            fee_exempted_departments: [],
            fee_exempted_programs: [],
            sports: [],
            culturals: [],
            restrict_departments: false,
            allowed_departments: [],
            allowed_programs: [],
            collaborator_ids: [],
            collaborator_duties: {},
            banner_image: null,
        });

    const draft = useEventDraft('event', { form: data }, (saved) => setData(saved.form));

    const setDataMany = (patch: Partial<EventFormData>) => {
        Object.entries(patch).forEach(([key, value]) => {
            setData(
                key as keyof EventFormData,
                value as EventFormData[keyof EventFormData],
            );
        });
    };

    transform((formData) => {
        const stripped = stripInactiveFormFields(formData);

        return {
            ...stripped,
            accepts_registrations:
                stripped.accepts_registrations !== false ? '1' : '0',
            is_featured: stripped.is_featured ? '1' : '0',
            attendance_required: stripped.attendance_required ? '1' : '0',
            restrict_departments: stripped.restrict_departments ? '1' : '0',
            allowed_departments: stripped.restrict_departments
                ? stripped.allowed_departments
                : [],
            allowed_programs: stripped.restrict_departments
                ? (stripped.allowed_programs ?? [])
                : [],
            fee: stripped.has_fee && stripped.fee !== '' ? stripped.fee : '',
            fee_exempted_departments: stripped.has_fee
                ? (stripped.fee_exempted_departments ?? [])
                : [],
            fee_exempted_programs: stripped.has_fee
                ? (stripped.fee_exempted_programs ?? [])
                : [],
            submit_for_verification: formData.submit_for_verification ? '1' : '0',
            is_published: '0',
        };
    });

    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setShowConfirmModal(true);
    };

    const handleConfirmedSubmit = () => {
        post(store.url(), {
            forceFormData: true,
            onSuccess: () => draft.finish(),
            onError: () => setShowConfirmModal(false),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Event" />
            <div className="mx-auto w-full max-w-5xl space-y-6 p-4 pb-24 md:p-8">
                {/* Header section with status summary badges */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <Button
                            variant="ghost"
                            size="icon"
                            asChild
                            className="shrink-0"
                        >
                            <Link href={index.url()}>
                                <ArrowLeft className="h-5 w-5" />
                            </Link>
                        </Button>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
                                    Create Event
                                </h1>
                                <Badge
                                    variant="outline"
                                    className="text-xs font-medium capitalize"
                                >
                                    {data.category}
                                </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground md:text-sm">
                                Configure your event schedule, venue, audience,
                                and registration preferences.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pl-12 sm:pl-0">
                        {data.is_published ? (
                            <Badge className="gap-1 border-emerald-500/20 bg-emerald-500/10 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                <Globe className="h-3 w-3" />
                                Will Publish
                            </Badge>
                        ) : (
                            <Badge
                                variant="secondary"
                                className="text-xs font-medium"
                            >
                                Draft
                            </Badge>
                        )}

                        {data.has_fee ? (
                            <Badge className="border-primary/20 bg-primary/10 text-xs font-medium text-primary">
                                {data.fee ? `₱${data.fee}` : 'Paid Event'}
                            </Badge>
                        ) : (
                            <Badge
                                variant="outline"
                                className="text-xs font-medium text-muted-foreground"
                            >
                                Free Entry
                            </Badge>
                        )}

                        {data.restrict_departments ? (
                            <Badge className="border-amber-500/20 bg-amber-500/10 text-xs font-medium text-amber-600 dark:text-amber-400">
                                Exclusive
                            </Badge>
                        ) : (
                            <Badge
                                variant="outline"
                                className="text-xs font-medium text-muted-foreground"
                            >
                                Campus-wide
                            </Badge>
                        )}
                    </div>
                </div>

                <EventDraftRecovery draft={draft} />
                <form onSubmit={handleFormSubmit} className="space-y-6" aria-busy={!draft.ready} inert={!draft.ready || Boolean(draft.pending)}>
                    {Object.keys(errors).length > 0 && (
                        <AlertError
                            title="Please resolve the highlighted fields before submitting."
                            errors={Object.values(errors).filter(
                                (message): message is string =>
                                    typeof message === 'string',
                            )}
                        />
                    )}

                    <EventFormFields
                        data={data}
                        setData={setData}
                        setDataMany={setDataMany}
                        errors={errors}
                        categories={categories}
                        statuses={statuses}
                        sportTypes={[]}
                        culturalTypes={[]}
                        competitionKinds={[]}
                        competitionKindLabels={{}}
                        bracketFormats={[]}
                        bracketFormatLabels={{}}
                        departments={departments}
                        venues={venues}
                        organizations={organizations}
                        isCreate
                    />

                    {/* Sticky Bottom Actions Bar */}
                    <div className="sticky bottom-4 z-20 flex items-center justify-between gap-4 rounded-xl border border-border/80 bg-background/90 p-4 shadow-xl backdrop-blur-md">
                        <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
                            <Sparkles className="h-4 w-4 text-primary" />
                            <span>
                                {data.is_published
                                    ? 'Event will be published immediately to students upon creation.'
                                    : 'Event will be saved privately as a draft.'}
                            </span>
                        </div>

                        <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                            <Button type="button" variant="outline" asChild>
                                <Link href={index.url()}>Cancel</Link>
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={processing}
                                onClick={() => {
                                    setData('submit_for_verification', false);
                                    setShowConfirmModal(true);
                                }}
                            >
                                Save draft
                            </Button>
                            <Button
                                type="button"
                                disabled={processing}
                                className="min-w-[120px] cursor-pointer"
                                onClick={() => {
                                    setData('submit_for_verification', true);
                                    setData('is_published', false);
                                    setShowConfirmModal(true);
                                }}
                            >
                                {processing ? 'Submitting...' : 'Submit for verification'}
                            </Button>
                        </div>
                    </div>
                </form>

                {/* Double-check Confirmation Review Modal */}
                <EventCreationConfirmationModal
                    open={showConfirmModal}
                    onOpenChange={setShowConfirmModal}
                    onConfirm={handleConfirmedSubmit}
                    processing={processing}
                    data={data}
                    departments={departments}
                    organizations={organizations}
                />
            </div>
        </AppLayout>
    );
}
