import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, LockKeyhole, ShieldCheck } from 'lucide-react';
import { show } from '@/actions/App/Http/Controllers/Organization/EventController';
import { show as organizationShow } from '@/actions/App/Http/Controllers/Student/OrganizationController';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import type { EventResource } from '@/types';

export default function RestrictedEventPage({
    event: { data: event },
    duty_label,
    message,
}: {
    event: { data: EventResource };
    duty_label: string;
    message: string;
}) {
    const { auth } = usePage().props;
    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Events', href: '/organization/events' },
                { title: event.title, href: show.url(event.id) },
                { title: duty_label, href: '#' },
            ]}
        >
            <Head title={'Access restricted - ' + event.title} />
            <EventWorkspaceLayout event={event}>
                <section
                    className="flex min-h-80 flex-col items-center justify-center rounded-xl border border-border bg-card p-6 text-center sm:p-12"
                    aria-labelledby="restricted-title"
                >
                    <span className="mb-5 flex size-14 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
                        <LockKeyhole className="size-7" />
                    </span>
                    <p className="mb-2 text-xs font-semibold tracking-widest text-muted-foreground">
                        403 · {duty_label}
                    </p>
                    <h1
                        id="restricted-title"
                        className="text-2xl font-semibold"
                    >
                        Access restricted
                    </h1>
                    <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">
                        {message}
                    </p>
                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                        <Button asChild>
                            <Link href={show.url(event.id)}>
                                <ArrowLeft className="size-4" />
                                Back to Overview
                            </Link>
                        </Button>
                        {auth.workspace && (
                            <Button asChild variant="outline">
                                <Link
                                    href={organizationShow.url(
                                        auth.workspace.id,
                                    )}
                                >
                                    <ShieldCheck className="size-4" />
                                    View my duties
                                </Link>
                            </Button>
                        )}
                    </div>
                </section>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
