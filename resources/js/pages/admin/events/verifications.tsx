import { Head, Link } from '@inertiajs/react';

import { index as verificationIndex, show } from '@/actions/App/Http/Controllers/Admin/EventVerificationController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Verification', href: verificationIndex.url() },
];

interface Props {
    events: { data: EventResource[] };
}

export default function EventVerifications({ events }: Props) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Event verification" />
            <div className="mx-auto w-full max-w-5xl space-y-4 p-4 md:p-8">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Verification queue</h1>
                    <p className="text-sm text-muted-foreground">
                        Proposals waiting for an admin decision. Verifying an event publishes it.
                    </p>
                </div>
                {events.data.length === 0 ? (
                    <Card>
                        <CardContent className="p-6 text-sm text-muted-foreground">
                            No events are waiting for verification.
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-3">
                        {events.data.map((event) => (
                            <Card key={event.id}>
                                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="space-y-1">
                                        <CardTitle className="text-base">{event.title}</CardTitle>
                                        <p className="text-xs text-muted-foreground">
                                            {event.organization?.name ?? 'Organization'} · {event.venue ?? 'Venue not set'}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Badge variant="outline" className="capitalize">Pending</Badge>
                                        <Button size="sm" asChild>
                                            <Link href={show.url(event.id)}>Review</Link>
                                        </Button>
                                    </div>
                                </CardHeader>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
