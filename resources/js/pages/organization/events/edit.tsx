import { Head, Link, useForm } from '@inertiajs/react';
import { useRef } from 'react';

import {
    edit,
    index,
    show,
    update,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import AlertError from '@/components/alert-error';
import { EventFormFields } from '@/components/events/event-form-fields';
import type { EventFormData } from '@/components/events/event-form-fields';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import { toDateTimeLocalValue } from '@/lib/event-datetime';
import { stripInactiveFormFields } from '@/lib/event-form-sections';
import { isEventCompleted } from '@/lib/event-registration';
import type {
    BreadcrumbItem,
    EventResource,
    OrganizationSummary,
} from '@/types';

interface EditEventProps {
    event: { data: EventResource };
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
 * Edit event metadata while preserving server-controlled verification history.
 *
 * Material schedule/venue changes can require renewed verification; publication
 * controls express intent, while the server derives the resulting states.
 */
export default function EditEvent({
    event,
    categories,
    statuses,
    departments,
    venues,
    organizations,
}: EditEventProps) {
    const current = event.data;
    const concluded = isEventCompleted(current);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: index.url() },
        { title: current.title, href: show.url(current.id) },
        {
            title: concluded ? 'Reschedule' : 'Edit Event',
            href: edit.url(current.id),
        },
    ];

    const { data, setData, post, processing, errors, transform } =
        useForm<EventFormData>({
            title: current.title ?? '',
            description: current.description ?? '',
            category: current.category ?? categories[0] ?? 'academic',
            competition_kind: '',
            competition_ruleset: '',
            is_published: ['published', 'ongoing', 'completed'].includes(
                current.status ?? 'draft',
            ),
            venue: current.venue ?? '',
            location_url: current.location_url ?? '',
            start_datetime: toDateTimeLocalValue(current.start_datetime),
            end_datetime: toDateTimeLocalValue(current.end_datetime),
            schedule_mode: current.schedule_mode ?? 'continuous',
            schedule_days: current.schedule_days ?? [],
            registration_deadline: toDateTimeLocalValue(
                current.registration_deadline,
            ),
            accepts_registrations: current.accepts_registrations ?? true,
            max_participants: current.max_participants
                ? String(current.max_participants)
                : '',
            is_featured: current.is_featured,
            attendance_required: current.attendance_required ?? true,
            has_fee: current.fee != null && current.fee > 0,
            fee:
                current.fee != null && current.fee > 0
                    ? String(current.fee)
                    : '',
            fee_exempted_departments: current.fee_exempted_departments ?? [],
            fee_exempted_programs: current.fee_exempted_programs ?? [],
            sports: [],
            culturals: [],
            restrict_departments: current.is_open_to_all_departments === false,
            allowed_departments: current.allowed_departments ?? [],
            allowed_programs: current.allowed_programs ?? [],
            collaborator_duties: current.collaborator_duties ?? {},
            collaborator_ids:
                current.collaborators?.map((organization) => organization.id) ??
                [],
            banner_image: null,
        });

    const submitForVerification = useRef(false);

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
            submit_for_verification: submitForVerification.current ? '1' : '0',
            is_published: current.verification_status === 'verified' && formData.is_published ? '1' : '0',
            _method: 'put',
        };
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(update.url(current.id), { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${current.title}`} />
            <EventWorkspaceLayout event={current}>
                <Card className="border-border">
                    <CardHeader>
                        <CardTitle>
                            {concluded ? 'Reschedule Event' : 'Edit Event'}
                        </CardTitle>
                        <p className="text-sm text-muted-foreground">
                            {concluded
                                ? 'Postpone, move, or extend this concluded event. Saving a future end date reopens it.'
                                : 'Update the details of your event.'}
                        </p>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="grid gap-6">
                            {Object.keys(errors).length > 0 && (
                                <AlertError
                                    title="Please fix the highlighted fields."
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
                                rescheduleOnly={concluded}
                                eventId={current.id}
                                initialBannerUrl={current.banner_image}
                                verificationStatus={current.verification_status}
                                verificationRemarks={current.verification_remarks}
                                hasProposal={current.has_proposal}
                            />
                            <div className="flex justify-end gap-3 border-t border-border pt-6">
                                <Button type="button" variant="outline" asChild>
                                    <Link href={show.url(current.id)}>
                                        Cancel
                                    </Link>
                                </Button>
                                <Button
                                    type="submit"
                                    variant="outline"
                                    disabled={processing}
                                    onClick={() => {
                                        submitForVerification.current = false;
                                    }}
                                >
                                    {processing ? 'Saving...' : concluded ? 'Save schedule' : 'Save draft'}
                                </Button>
                                {!concluded && (
                                    <Button
                                        type="submit"
                                        disabled={processing}
                                        onClick={() => {
                                            submitForVerification.current = true;
                                        }}
                                    >
                                        Submit for verification
                                    </Button>
                                )}
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
