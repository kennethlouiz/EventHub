import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import { EventFormFields, type EventFormData } from '@/components/events/event-form-fields';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { index, update } from '@/actions/App/Http/Controllers/Organization/EventController';
import type { BreadcrumbItem, EventResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Events Management', href: '/organization/events' },
    { title: 'Edit Event', href: '/organization/events' },
];

interface EditEventProps {
    event: { data: EventResource };
    categories: string[];
    statuses: string[];
    sportTypes: string[];
    competitionKinds: string[];
    competitionKindLabels: Record<string, string>;
}

function toDateTimeLocal(value: string | null): string {
    if (!value) {
        return '';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return '';
    }

    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export default function EditEvent({ event, categories, statuses, sportTypes, competitionKinds, competitionKindLabels }: EditEventProps) {
    const current = event.data;

    const { data, setData, post, processing, errors, transform } = useForm<EventFormData>({
        title: current.title ?? '',
        description: current.description ?? '',
        category: current.category ?? categories[0] ?? 'academic',
        competition_kind: current.competition_kind ?? '',
        status: current.status ?? 'draft',
        venue: current.venue ?? '',
        location_url: current.location_url ?? '',
        start_datetime: toDateTimeLocal(current.start_datetime),
        end_datetime: toDateTimeLocal(current.end_datetime),
        registration_deadline: toDateTimeLocal(current.registration_deadline),
        max_participants: current.max_participants ? String(current.max_participants) : '',
        is_featured: current.is_featured,
        attendance_required: current.attendance_required ?? true,
        has_fee: current.fee != null && current.fee > 0,
        fee: current.fee != null && current.fee > 0 ? String(current.fee) : '',
        is_sport_event: current.is_sport_event ?? false,
        sport_type: current.sport_event?.sport_type ?? sportTypes[0] ?? '',
        sport_format: current.sport_event?.format ?? 'team',
        banner_image: null,
    });

    transform((data) => ({
        ...data,
        is_featured: data.is_featured ? '1' : '0',
        attendance_required: data.attendance_required ? '1' : '0',
        is_sport_event: data.is_sport_event ? '1' : '0',
        sport_type: data.is_sport_event ? data.sport_type : '',
        sport_format: data.is_sport_event ? data.sport_format : '',
        competition_kind: data.category === 'competition' ? data.competition_kind : '',
        fee: data.has_fee && data.fee !== '' ? data.fee : '',
        _method: 'put',
    }));

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(update.url(current.id), { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${current.title}`} />
            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" asChild>
                        <Link href={index.url()}>
                            <ArrowLeft className="h-5 w-5" />
                        </Link>
                    </Button>
                    <div>
                        <h2 className="text-3xl font-bold tracking-tight">Edit Event</h2>
                        <p className="text-muted-foreground">Update the details of your event.</p>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Event Details</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="grid gap-6">
                            <EventFormFields
                                data={data}
                                setData={setData}
                                errors={errors}
                                categories={categories}
                                statuses={statuses}
                                sportTypes={sportTypes}
                                competitionKinds={competitionKinds}
                                competitionKindLabels={competitionKindLabels}
                            />
                            <div className="flex justify-end gap-3 border-t border-sidebar-border pt-6">
                                <Button type="button" variant="outline" asChild>
                                    <Link href={index.url()}>Cancel</Link>
                                </Button>
                                <Button type="submit" disabled={processing}>
                                    {processing ? 'Saving...' : 'Save Changes'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
