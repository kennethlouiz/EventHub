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

export default function EditEvent({ event, categories, statuses }: EditEventProps) {
    const current = event.data;

    const { data, setData, post, processing, errors, transform } = useForm<EventFormData>({
        title: current.title ?? '',
        description: current.description ?? '',
        category: current.category ?? categories[0] ?? 'academic',
        status: current.status ?? 'draft',
        venue: current.venue ?? '',
        location_url: current.location_url ?? '',
        start_datetime: toDateTimeLocal(current.start_datetime),
        end_datetime: toDateTimeLocal(current.end_datetime),
        registration_deadline: toDateTimeLocal(current.registration_deadline),
        max_participants: current.max_participants ? String(current.max_participants) : '',
        is_featured: current.is_featured,
        banner_image: null,
    });

    transform((data) => ({
        ...data,
        is_featured: data.is_featured ? '1' : '0',
        _method: 'put',
    }));

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(update.url(current.id), { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${current.title}`} />
            <div className="flex flex-1 flex-col gap-6 p-6 max-w-3xl mx-auto w-full">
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
