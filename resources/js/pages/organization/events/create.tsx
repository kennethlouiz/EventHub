import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import { index, store } from '@/actions/App/Http/Controllers/Organization/EventController';
import { EventFormFields, type EventFormData } from '@/components/events/event-form-fields';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Events Management', href: '/organization/events' },
    { title: 'Create Event', href: '/organization/events/create' },
];

interface CreateEventProps {
    categories: string[];
    statuses: string[];
}

export default function CreateEvent({ categories, statuses }: CreateEventProps) {
    const { data, setData, post, processing, errors, transform } = useForm<EventFormData>({
        title: '',
        description: '',
        category: categories[0] ?? 'academic',
        status: 'draft',
        venue: '',
        location_url: '',
        start_datetime: '',
        end_datetime: '',
        registration_deadline: '',
        max_participants: '',
        is_featured: false,
        banner_image: null,
    });

    transform((data) => ({
        ...data,
        is_featured: data.is_featured ? '1' : '0',
    }));

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(store.url(), { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Event" />
            <div className="flex flex-1 flex-col gap-6 p-6 max-w-3xl mx-auto w-full">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" asChild>
                        <Link href={index.url()}>
                            <ArrowLeft className="h-5 w-5" />
                        </Link>
                    </Button>
                    <div>
                        <h2 className="text-3xl font-bold tracking-tight">Create Event</h2>
                        <p className="text-muted-foreground">Fill out the details to publish a new event.</p>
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
                                    {processing ? 'Creating...' : 'Create Event'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
