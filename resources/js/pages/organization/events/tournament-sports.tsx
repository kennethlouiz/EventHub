import { Head, Link } from '@inertiajs/react';
import { ChevronRight, Trophy } from 'lucide-react';

import {
    index as eventsIndex,
    show,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import {
    index as tournamentIndex,
    show as tournamentShow,
} from '@/actions/App/Http/Controllers/Organization/TournamentController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import type {
    BreadcrumbItem,
    EventResource,
    SportEventResource,
} from '@/types';

interface TournamentSportsPageProps {
    event: { data: EventResource };
    sports: { data: SportEventResource[] };
}

export default function TournamentSportsPage({
    event: eventProp,
    sports,
}: TournamentSportsPageProps) {
    const event = eventProp.data;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: show.url(event.id) },
        { title: 'Tournament', href: tournamentIndex.url(event.id) },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.title} · Sports`} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    <div>
                        <h3 className="text-lg font-semibold tracking-tight">
                            Choose a sport
                        </h3>
                        <p className="text-sm text-muted-foreground">
                            This competition includes multiple sports. Manage
                            teams, schedules, and scores for each one
                            separately.
                        </p>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                        {sports.data.map((sport) => (
                            <Card
                                key={sport.id}
                                className="border-border/70"
                            >
                                <CardHeader>
                                    <div className="mb-2 flex items-center gap-2">
                                        <Trophy className="h-4 w-4 text-primary" />
                                        <Badge variant="outline">
                                            {sport.format}
                                        </Badge>
                                    </div>
                                    <CardTitle>{sport.sport_type}</CardTitle>
                                    <CardDescription>
                                        {sport.teams_count ?? 0} teams ·{' '}
                                        {sport.matches_count ?? 0} matches ·{' '}
                                        {(
                                            sport.bracket_format || 'none'
                                        ).replaceAll('_', ' ')}
                                        {sport.playoff_format !== 'none'
                                            ? ` + ${sport.playoff_format.replaceAll('_', ' ')} playoffs`
                                            : ''}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Button asChild className="w-full">
                                        <Link
                                            href={tournamentShow.url({
                                                event: event.id,
                                                sportEvent: sport.id!,
                                            })}
                                        >
                                            Manage tournament{' '}
                                            <ChevronRight className="ml-1 h-4 w-4" />
                                        </Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
