import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import {
    index,
    store,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import AlertError from '@/components/alert-error';
import { EventFormFields } from '@/components/events/event-form-fields';
import type { EventFormData } from '@/components/events/event-form-fields';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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

export default function CreateEvent({
    categories,
    statuses,
    departments,
    venues,
    organizations,
}: CreateEventProps) {
    const { data, setData, post, processing, errors, transform } =
        useForm<EventFormData>({
            title: '',
            description: '',
            category: categories[0] ?? 'academic',
            competition_kind: '',
            competition_ruleset: '',
            is_published: false,
            venue: '',
            location_url: '',
            start_datetime: '',
            end_datetime: '',
            registration_deadline: '',
            max_participants: '',
            is_featured: false,
            attendance_required: true,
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
            banner_image: null,
        });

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
        };
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(store.url(), { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Event" />
            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" asChild>
                        <Link href={index.url()}>
                            <ArrowLeft className="h-5 w-5" />
                        </Link>
                    </Button>
                    <div>
                        <h2 className="text-3xl font-bold tracking-tight">
                            Create Event
                        </h2>
                        <p className="text-muted-foreground">
                            Fill out the details to publish a new academic,
                            seminar, or workshop event.
                        </p>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Event Details</CardTitle>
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
                                isCreate
                            />
                            <div className="flex justify-end gap-3 border-t border-border pt-6">
                                <Button type="button" variant="outline" asChild>
                                    <Link href={index.url()}>Cancel</Link>
                                </Button>
                                <Button type="submit" disabled={processing}>
                                    {processing
                                        ? 'Creating...'
                                        : 'Create Event'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
