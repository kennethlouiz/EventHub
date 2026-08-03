import { Head, Link, useForm } from '@inertiajs/react';

import { edit, index, show, update } from '@/actions/App/Http/Controllers/Organization/EventController';
import AlertError from '@/components/alert-error';
import { EventFormFields } from '@/components/events/event-form-fields';
import type { EventFormData } from '@/components/events/event-form-fields';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import { toDateTimeLocalValue } from '@/lib/event-datetime';
import { stripInactiveFormFields } from '@/lib/event-form-sections';
import type { BreadcrumbItem, EventResource } from '@/types';

interface EditEventProps {
    event: { data: EventResource };
    categories: string[];
    statuses: string[];
    departments: Array<{ code: string; label: string }>;
    venues: string[];
}

export default function EditEvent({ event, categories, statuses, departments, venues }: EditEventProps) {
    const current = event.data;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: index.url() },
        { title: current.title, href: show.url(current.id) },
        { title: 'Edit Event', href: edit.url(current.id) },
    ];

    const { data, setData, post, processing, errors, transform } = useForm<EventFormData>({
        title: current.title ?? '',
        description: current.description ?? '',
        category: current.category ?? categories[0] ?? 'academic',
        competition_kind: '',
        status: current.status ?? 'draft',
        venue: current.venue ?? '',
        location_url: current.location_url ?? '',
        start_datetime: toDateTimeLocalValue(current.start_datetime),
        end_datetime: toDateTimeLocalValue(current.end_datetime),
        registration_deadline: toDateTimeLocalValue(current.registration_deadline),
        max_participants: current.max_participants ? String(current.max_participants) : '',
        is_featured: current.is_featured,
        attendance_required: current.attendance_required ?? true,
        has_fee: current.fee != null && current.fee > 0,
        fee: current.fee != null && current.fee > 0 ? String(current.fee) : '',
        sports: [],
        culturals: [],
        restrict_departments: current.is_open_to_all_departments === false,
        allowed_departments: current.allowed_departments ?? [],
        banner_image: null,
    });

    const setDataMany = (patch: Partial<EventFormData>) => {
        Object.entries(patch).forEach(([key, value]) => {
            setData(key as keyof EventFormData, value as EventFormData[keyof EventFormData]);
        });
    };

    transform((formData) => {
        const stripped = stripInactiveFormFields(formData);

        return {
            ...stripped,
            is_featured: stripped.is_featured ? '1' : '0',
            attendance_required: stripped.attendance_required ? '1' : '0',
            restrict_departments: stripped.restrict_departments ? '1' : '0',
            allowed_departments: stripped.restrict_departments ? stripped.allowed_departments : [],
            fee: stripped.has_fee && stripped.fee !== '' ? stripped.fee : '',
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
                <Card className="border-sidebar-border">
                    <CardHeader>
                        <CardTitle>Edit Event</CardTitle>
                        <p className="text-sm text-muted-foreground">Update the details of your event.</p>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="grid gap-6">
                            {Object.keys(errors).length > 0 && (
                                <AlertError
                                    title="Please fix the highlighted fields."
                                    errors={Object.values(errors).filter(
                                        (message): message is string => typeof message === 'string',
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
                            />
                            <div className="flex justify-end gap-3 border-t border-sidebar-border pt-6">
                                <Button type="button" variant="outline" asChild>
                                    <Link href={show.url(current.id)}>Cancel</Link>
                                </Button>
                                <Button type="submit" disabled={processing}>
                                    {processing ? 'Saving...' : 'Save Changes'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
