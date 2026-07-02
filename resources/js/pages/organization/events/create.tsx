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
    sportTypes: string[];
    competitionKinds: string[];
    competitionKindLabels: Record<string, string>;
}

export default function CreateEvent({ categories, statuses, sportTypes, competitionKinds, competitionKindLabels }: CreateEventProps) {
    const { data, setData, post, processing, errors, transform } = useForm<EventFormData>({
        title: '',
        description: '',
        category: categories[0] ?? 'academic',
        competition_kind: '',
        status: 'draft',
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
        is_sport_event: false,
        sport_type: sportTypes[0] ?? '',
        sport_format: 'team',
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
    }));

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(store.url(), { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Event" />
            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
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
                                sportTypes={sportTypes}
                                competitionKinds={competitionKinds}
                                competitionKindLabels={competitionKindLabels}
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
