import { Link, Head } from '@inertiajs/react';
import { index as evaluationResults } from '@/actions/App/Http/Controllers/Organization/EvaluationController';
import {
    edit,
    update,
} from '@/actions/App/Http/Controllers/Organization/EvaluationFormController';
import {
    index as eventsIndex,
    show,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import { FormQuestionBuilder } from '@/components/events/form-question-builder';
import LastActorNote from '@/components/last-actor-note';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import type {
    BreadcrumbItem,
    EvaluationFormResource,
    EventResource,
} from '@/types';

export default function EvaluationFormPage({
    event: eventProp,
    form: formProp,
}: {
    event: { data: EventResource };
    form: { data: EvaluationFormResource };
}) {
    const event = eventProp.data;
    const form = formProp.data;
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: show.url(event.id) },
        { title: 'Evaluation Form', href: edit.url(event.id) },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={event.title + ' ? Evaluation Form'} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    <div>
                        <h3 className="text-lg font-semibold tracking-tight">
                            Evaluation Form
                        </h3>
                        <p className="text-sm text-muted-foreground">
                            Draft questions and sections during the event.
                            Students can answer after the event starts, until
                            you turn accepting responses off.
                        </p>
                        <LastActorNote actor={form.last_actor} />
                    </div>
                    <Button asChild variant="outline">
                        <Link
                            href={evaluationResults.url({
                                query: { event: event.id },
                            })}
                        >
                            View evaluation results
                        </Link>
                    </Button>
                    <FormQuestionBuilder
                        key={event.id}
                        mode="evaluation"
                        action={update.url(event.id)}
                        questions={form.questions ?? []}
                        sections={form.sections}
                        evaluationForm={form}
                    />
                </div>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
