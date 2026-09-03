import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import {
    create,
    index as sportsIndex,
    store,
} from '@/actions/App/Http/Controllers/Organization/SportController';
import AlertError from '@/components/alert-error';
import { EventFormFields } from '@/components/events/event-form-fields';
import type { EventFormData } from '@/components/events/event-form-fields';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import {
    createEmptyCulturalEntry,
    createEmptySportEntry,
    stripInactiveFormFields,
} from '@/lib/event-form-sections';
import type { BreadcrumbItem, OrganizationSummary } from '@/types';

interface CreateCompetitionProps {
    categories: string[];
    statuses: string[];
    sportTypes: string[];
    culturalTypes: string[];
    competitionKinds: string[];
    competitionKindLabels: Record<string, string>;
    bracketFormats: string[];
    bracketFormatLabels: Record<string, string>;
    departments: Array<{ code: string; label: string }>;
    venues: string[];
    organizations: OrganizationSummary[];
}

export default function CreateCompetition({
    statuses,
    sportTypes,
    culturalTypes,
    competitionKinds,
    competitionKindLabels,
    bracketFormats,
    bracketFormatLabels,
    departments,
    venues,
    organizations,
}: CreateCompetitionProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Sports and Cultural', href: sportsIndex.url() },
        { title: 'Create Competition', href: create.url() },
    ];

    const { data, setData, post, processing, errors, transform } =
        useForm<EventFormData>({
            title: '',
            description: '',
            category: 'competition',
            competition_kind: competitionKinds[0] ?? 'sports',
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
            sports: [createEmptySportEntry()],
            culturals: [createEmptyCulturalEntry(culturalTypes[0] ?? '')],
            restrict_departments: false,
            allowed_departments: [],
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
            category: 'competition',
            is_featured: stripped.is_featured ? '1' : '0',
            attendance_required: stripped.attendance_required ? '1' : '0',
            restrict_departments: stripped.restrict_departments ? '1' : '0',
            allowed_departments: stripped.restrict_departments
                ? stripped.allowed_departments
                : [],
            fee: stripped.has_fee && stripped.fee !== '' ? stripped.fee : '',
        };
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(store.url(), { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Competition" />
            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" asChild>
                        <Link href={sportsIndex.url()}>
                            <ArrowLeft className="h-5 w-5" />
                        </Link>
                    </Button>
                    <div>
                        <h2 className="text-3xl font-bold tracking-tight">
                            Create Competition
                        </h2>
                        <p className="text-muted-foreground">
                            Set up a sports, cultural, or combined competition
                            event.
                        </p>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Competition Details</CardTitle>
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
                                categories={['competition']}
                                statuses={statuses}
                                sportTypes={sportTypes}
                                culturalTypes={culturalTypes}
                                competitionKinds={competitionKinds}
                                competitionKindLabels={competitionKindLabels}
                                bracketFormats={bracketFormats}
                                bracketFormatLabels={bracketFormatLabels}
                                departments={departments}
                                venues={venues}
                                organizations={organizations}
                                lockCategory
                            />
                            <div className="flex justify-end gap-3 border-t border-border pt-6">
                                <Button type="button" variant="outline" asChild>
                                    <Link href={sportsIndex.url()}>Cancel</Link>
                                </Button>
                                <Button type="submit" disabled={processing}>
                                    {processing
                                        ? 'Creating...'
                                        : 'Create Competition'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
