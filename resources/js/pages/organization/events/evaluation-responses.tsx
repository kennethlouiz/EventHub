import { Head } from '@inertiajs/react';

import { showForEvent } from '@/actions/App/Http/Controllers/Organization/EvaluationController';
import { edit as evaluationForm } from '@/actions/App/Http/Controllers/Organization/EvaluationFormController';
import {
    index as eventsIndex,
    show as eventShow,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import { EvaluationConsole } from '@/components/events/evaluation-console';
import type { SelectedEvaluation } from '@/components/events/evaluation-console';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import type { EventResource } from '@/types';

export default function EvaluationResponses({
    event: eventProp,
    selected,
    averageRating,
}: {
    event: { data: EventResource };
    selected: SelectedEvaluation;
    averageRating: number | null;
}) {
    const event = eventProp.data;
    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Events Management', href: eventsIndex.url() },
                { title: event.title, href: eventShow.url(event.id) },
                { title: 'Evaluation', href: evaluationForm.url(event.id) },
                { title: 'Responses', href: showForEvent.url(event.id) },
            ]}
        >
            <Head title={`${event.title} - Evaluation Responses`} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    <header className="space-y-1">
                        <h3 className="text-lg font-semibold">
                            Evaluation Responses
                        </h3>
                        <p className="text-sm text-muted-foreground">
                            Review submitted feedback and manage response
                            availability for this event.
                        </p>
                    </header>
                    <EvaluationConsole
                        selected={selected}
                        averageRating={averageRating}
                        workspace
                    />
                </div>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
