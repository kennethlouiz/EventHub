import { Head, Link } from '@inertiajs/react';
import { BarChart3 } from 'lucide-react';
import { index as eventsIndex, show } from '@/actions/App/Http/Controllers/Organization/EventController';
import { edit, update } from '@/actions/App/Http/Controllers/Organization/RegistrationFormController';
import { show as registrationResponses } from '@/actions/App/Http/Controllers/Organization/RegistrationResponseController';
import { FormQuestionBuilder } from '@/components/events/form-question-builder';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import { isEventCompleted } from '@/lib/event-registration';
import type { BreadcrumbItem, EventResource, RegistrationQuestionResource } from '@/types';

export default function RegistrationFormPage({
    event: eventProp,
    questions,
}: {
    event: { data: EventResource };
    questions: { data: RegistrationQuestionResource[] };
}) {
    const event = eventProp.data;
    const concluded = isEventCompleted(event);
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: show.url(event.id) },
        { title: 'Registration Form', href: edit.url(event.id) },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={event.title + ' — Registration Form'} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <h3 className="text-lg font-semibold tracking-tight">Registration Form</h3>
                            <p className="text-sm text-muted-foreground">
                                {concluded
                                    ? 'This event has concluded. The registration form remains viewable.'
                                    : 'Add questions and sections to guide students through registration.'}
                            </p>
                        </div>
                        <Button variant="outline" size="sm" asChild>
                            <Link href={registrationResponses.url(event.id)}>
                                <BarChart3 className="mr-2 h-4 w-4" />
                                View Responses
                            </Link>
                        </Button>
                    </div>
                    <FormQuestionBuilder
                        key={event.id}
                        mode="registration"
                        action={update.url(event.id)}
                        questions={questions.data}
                        sections={event.registration_sections}
                        disabled={concluded}
                    />
                </div>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
