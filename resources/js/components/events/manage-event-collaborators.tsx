import { useForm } from '@inertiajs/react';
import { Users } from 'lucide-react';
import { useState } from 'react';

import { update } from '@/actions/App/Http/Controllers/Organization/EventCollaboratorController';
import { EventFormCollaboratorsSection } from '@/components/events/event-form-collaborators-section';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { EventFormData } from '@/lib/event-form-sections';
import type { EventResource, OrganizationSummary } from '@/types';

export function ManageEventCollaborators({
    event,
    organizations,
}: {
    event: EventResource;
    organizations: OrganizationSummary[];
}) {
    const [open, setOpen] = useState(false);
    const form = useForm({
        collaborator_ids: event.collaborators?.map((org) => org.id) ?? [],
        collaborator_duties: event.collaborator_duties ?? {},
    });
    return (
        <>
            <Button
                type="button"
                variant="outline"
                onClick={() => {
                    form.setData({
                        collaborator_ids:
                            event.collaborators?.map((org) => org.id) ?? [],
                        collaborator_duties: event.collaborator_duties ?? {},
                    });
                    form.clearErrors();
                    setOpen(true);
                }}
            >
                <Users className="size-4" />
                Manage Collaborators
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>Collaborating organizations</DialogTitle>
                        <DialogDescription>
                            Choose organizations and the duties they can perform
                            for this event. Changes apply after saving.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        className="min-h-0 space-y-4 overflow-y-auto"
                        onSubmit={(submission) => {
                            submission.preventDefault();
                            form.put(update.url(event.id), {
                                preserveScroll: true,
                                onSuccess: () => setOpen(false),
                            });
                        }}
                    >
                        <EventFormCollaboratorsSection
                            data={form.data as EventFormData}
                            setData={(key, value) => {
                                if (key === 'collaborator_ids')
                                    form.setData(
                                        'collaborator_ids',
                                        value as number[],
                                    );
                                if (key === 'collaborator_duties')
                                    form.setData(
                                        'collaborator_duties',
                                        value as Record<number, string[]>,
                                    );
                            }}
                            errors={form.errors}
                            organizations={organizations}
                            disabled={form.processing}
                        />
                        <Button type="submit" disabled={form.processing}>
                            {form.processing
                                ? 'Saving...'
                                : 'Save collaborators and duties'}
                        </Button>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
